import {
  ALLY_SUPPLY_DROP_GOLD_COST,
  REPAIR_BLOCK_GOLD_COST,
  getFortificationSpec,
} from './fortifications';
import {
  blockWorldCenter,
  canPlaceFortification,
  worldToBlockGrid,
} from './fortress';
import { DeterministicRandom, roundFixed } from './prng';
import {
  BASTION_GRAVITY_PX_S2,
  BASTION_WIND_ACCEL_SCALE,
  type BastionSimulation,
  computeLaunchVelocity,
  normalizeAngleDeg,
  normalizePowerRatio,
} from './simulation';
import type {
  BotDifficulty,
  BuildCommitCommand,
  BuildPlacementAction,
  CastleBlock,
  FortificationId,
  FortressState,
  PlayerSlotState,
  ShotCommand,
  SupportDroneCommand,
  TurretMount,
  WeaponId,
  WeaponSpec,
} from './types';
import { getWeaponSpec } from './weapons';

interface DifficultyCalibration {
  angleSpreadDeg: number;
  powerSpread: number;
  targetPointSpreadPx: number;
  tacticalSkill: number;
  decoyBaitChance: number;
}

interface BallisticProbeResult {
  impactX: number;
  impactY: number;
  flightSec: number;
  hitOwnFortress: boolean;
  hitTargetFortress: boolean;
  hitBonus: boolean;
  hitEnemyBarrel: boolean;
  minDistToTarget: number;
}

const DIFFICULTY_CALIBRATION: Record<BotDifficulty, DifficultyCalibration> = {
  squire: {
    angleSpreadDeg: 7.5,
    powerSpread: 0.11,
    targetPointSpreadPx: 76,
    tacticalSkill: 0.35,
    decoyBaitChance: 0.75,
  },
  cannoneer: {
    angleSpreadDeg: 4,
    powerSpread: 0.06,
    targetPointSpreadPx: 42,
    tacticalSkill: 0.65,
    decoyBaitChance: 0.35,
  },
  engineer: {
    angleSpreadDeg: 1.8,
    powerSpread: 0.028,
    targetPointSpreadPx: 20,
    tacticalSkill: 0.88,
    decoyBaitChance: 0.08,
  },
  king: {
    angleSpreadDeg: 0.6,
    powerSpread: 0.01,
    targetPointSpreadPx: 8,
    tacticalSkill: 1,
    decoyBaitChance: 0,
  },
};

function clampNumber(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, value));
}

function createAiRng(sim: BastionSimulation, slotIndex: number, salt = 0): DeterministicRandom {
  const seed = ((sim.config.seed ^ (sim.roundNumber * 7919 + slotIndex * 3571)) + salt) >>> 0;
  return new DeterministicRandom(seed);
}

function selectSupportDroneCommand(
  sim: BastionSimulation,
  player: PlayerSlotState,
): SupportDroneCommand {
  const aliveAllies = sim.fortresses.filter(
    (fortress) => fortress.team === player.team && fortress.king.isAlive,
  );
  const aliveEnemies = sim.fortresses.filter(
    (fortress) => fortress.team !== player.team && fortress.king.isAlive,
  );

  const woundedAlly = [...aliveAllies].sort(
    (a, b) => a.king.hp / Math.max(1, a.king.maxHp) - b.king.hp / Math.max(1, b.king.maxHp),
  )[0];

  if (woundedAlly) {
    const damagedBlockCount = woundedAlly.blocks.filter(
      (block) => block.hp > 0 && block.hp < block.maxHp * 0.85,
    ).length;
    if (woundedAlly.king.hp < woundedAlly.king.maxHp * 0.85 || damagedBlockCount >= 2 || aliveEnemies.length === 0) {
      return {
        kind: 'support_drone',
        actorSlot: player.slotIndex,
        targetFortressId: woundedAlly.id,
        mode: 'repair',
      };
    }
  }

  const scoutTarget = aliveEnemies.find((enemy) => enemy.smokeRounds > 0) ?? aliveEnemies[0];
  if (scoutTarget) {
    return {
      kind: 'support_drone',
      actorSlot: player.slotIndex,
      targetFortressId: scoutTarget.id,
      mode: 'scout',
    };
  }

  return {
    kind: 'support_drone',
    actorSlot: player.slotIndex,
    targetFortressId: sim.fortresses[0]?.id ?? 0,
    mode: 'repair',
  };
}

function measureObstaclePeakClearance(
  sim: BastionSimulation,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): number {
  const leftX = Math.min(startX, endX) + 80;
  const rightX = Math.max(startX, endX) - 80;
  if (leftX >= rightX) {
    return 0;
  }
  let highestPeakY = sim.terrain.height;
  for (let sampleX = leftX; sampleX <= rightX; sampleX += 24) {
    const surfaceY = sim.terrain.findSurfaceY(sampleX, 40);
    if (surfaceY < highestPeakY) {
      highestPeakY = surfaceY;
    }
  }
  const referenceY = Math.min(startY, endY);
  return Math.max(0, referenceY - highestPeakY);
}

function chooseTargetFortressAndPoint(
  sim: BastionSimulation,
  player: PlayerSlotState,
  turret: TurretMount,
  calibration: DifficultyCalibration,
  rng: DeterministicRandom,
): { fortress: FortressState; targetX: number; targetY: number; isAllyRepair: boolean } {
  if (sim.canFireWeapon(player.slotIndex, 'ally_repair_volley')) {
    const woundedAlly = sim.fortresses
      .filter((fortress) => fortress.team === player.team && fortress.id !== player.fortressId && fortress.king.isAlive)
      .sort((a, b) => a.king.hp / Math.max(1, a.king.maxHp) - b.king.hp / Math.max(1, b.king.maxHp))[0];
    if (woundedAlly && woundedAlly.king.hp < woundedAlly.king.maxHp * 0.65) {
      return {
        fortress: woundedAlly,
        targetX: woundedAlly.king.x,
        targetY: woundedAlly.king.y,
        isAllyRepair: true,
      };
    }
  }

  const enemies = sim.fortresses.filter(
    (fortress) => fortress.team !== player.team && fortress.king.isAlive,
  );
  const scoredEnemies = enemies.map((enemy) => {
    const effectiveHp = enemy.king.hp + enemy.king.aegisShield;
    const dist = Math.abs(enemy.king.x - turret.x);
    return {
      enemy,
      score: effectiveHp + dist * 0.035,
    };
  });
  scoredEnemies.sort((a, b) => a.score - b.score);
  const chosenEnemy = scoredEnemies[0]?.enemy ?? sim.fortresses[0];

  const decoyBlock = chosenEnemy.blocks.find(
    (block) => block.hp > 0 && getFortificationSpec(block.fortificationId).isDecoyKing,
  );
  if (decoyBlock && rng.nextFloat() < calibration.decoyBaitChance) {
    const decoyCenter = blockWorldCenter(chosenEnemy, decoyBlock.gx, decoyBlock.gy);
    return {
      fortress: chosenEnemy,
      targetX: decoyCenter.x,
      targetY: decoyCenter.y,
      isAllyRepair: false,
    };
  }

  return {
    fortress: chosenEnemy,
    targetX: chosenEnemy.king.x,
    targetY: chosenEnemy.king.y - 8,
    isAllyRepair: false,
  };
}

function selectBestWeapon(
  sim: BastionSimulation,
  player: PlayerSlotState,
  turret: TurretMount,
  targetFortress: FortressState,
  isAllyRepair: boolean,
  calibration: DifficultyCalibration,
  rng: DeterministicRandom,
): WeaponId {
  if (isAllyRepair && sim.canFireWeapon(player.slotIndex, 'ally_repair_volley')) {
    return 'ally_repair_volley';
  }

  if (player.buffs.relicWeaponId && sim.canFireWeapon(player.slotIndex, player.buffs.relicWeaponId)) {
    return player.buffs.relicWeaponId;
  }

  const available = player.unlockedWeapons.filter((weaponId) => sim.canFireWeapon(player.slotIndex, weaponId));
  if (available.length === 0) {
    return 'iron_cannonball';
  }

  const pickFirstAvailable = (priorityList: readonly WeaponId[]): WeaponId | null => {
    for (const weaponId of priorityList) {
      if (available.includes(weaponId)) {
        return weaponId;
      }
    }
    return null;
  };

  if (rng.nextFloat() > calibration.tacticalSkill + 0.25) {
    return available.includes('iron_cannonball') ? 'iron_cannonball' : available[0];
  }

  const peakHeightAboveLine = measureObstaclePeakClearance(
    sim,
    turret.x,
    turret.y,
    targetFortress.king.x,
    targetFortress.king.y,
  );

  let heavyArmorCount = 0;
  let activeDefenseCount = 0;
  let metallicCount = 0;
  let hasShieldedKingOrBlocks = targetFortress.king.aegisShield > 0;

  for (const block of targetFortress.blocks) {
    if (block.hp <= 0) {
      continue;
    }
    const fSpec = getFortificationSpec(block.fortificationId);
    if (fSpec.blastResistance >= 0.45) {
      heavyArmorCount += 1;
    }
    if (fSpec.isMetallic) {
      metallicCount += 1;
    }
    if (block.empRounds === 0 && block.freezeRounds === 0) {
      if (fSpec.interceptChargesPerRound > 0 || fSpec.windDeflectStrength > 0 || block.runeShieldReady) {
        activeDefenseCount += 1;
      }
      if (block.runeShieldReady) {
        hasShieldedKingOrBlocks = true;
      }
    }
  }

  if (activeDefenseCount >= 2 && rng.nextFloat() < calibration.tacticalSkill) {
    const empPick = pickFirstAvailable(['emp_discharge', 'chain_lightning', 'frost_spear']);
    if (empPick) {
      return empPick;
    }
  }

  if (hasShieldedKingOrBlocks && available.includes('harpoon_hook') && rng.nextFloat() < 0.65) {
    return 'harpoon_hook';
  }

  if (peakHeightAboveLine >= 110) {
    const aerialPick = pickFirstAvailable([
      'orbital_sunbeam',
      'phantom_armageddon',
      'airship_barrage',
      'teleport_shell',
      'homing_hawk',
      'heavy_mortar',
      'siege_trebuchet',
      'kamikaze_glider',
    ]);
    if (aerialPick) {
      return aerialPick;
    }
  }

  if (heavyArmorCount >= 4) {
    const breacherPick = pickFirstAvailable([
      'siege_leviathan',
      'orbital_sunbeam',
      'thermite_lance',
      'mole_drill',
      'armor_piercing_bolt',
      'battering_hammer',
      'burrow_seismic_mine',
      'seismic_shell',
      'acid_vat',
    ]);
    if (breacherPick) {
      return breacherPick;
    }
  }

  if (metallicCount >= 5 && available.includes('chain_lightning')) {
    return 'chain_lightning';
  }

  const finisherPick = pickFirstAvailable([
    'siege_leviathan',
    'holy_grenade',
    'phantom_armageddon',
    'orbital_sunbeam',
    'banana_bundle',
    'airship_barrage',
    'seismic_shell',
    'siege_trebuchet',
    'cluster_grenade',
    'fire_keg',
    'heavy_mortar',
    'mole_drill',
    'armor_piercing_bolt',
    'grapeshot_fan',
    'burning_pitch',
    'ricochet_disc',
    'iron_cannonball',
  ]);

  return finisherPick ?? 'iron_cannonball';
}

function findBlockAtSimPoint(
  sim: BastionSimulation,
  x: number,
  y: number,
  ignoreFortressId?: number,
): FortressState | null {
  for (const fortress of sim.fortresses) {
    if (ignoreFortressId !== undefined && fortress.id === ignoreFortressId) {
      continue;
    }
    const coords = worldToBlockGrid(fortress, x, y);
    if (!coords) {
      continue;
    }
    for (const block of fortress.blocks) {
      if (block.hp > 0 && block.gx === coords.gx && block.gy === coords.gy) {
        return fortress;
      }
    }
  }
  return null;
}

function probeBallisticShot(
  sim: BastionSimulation,
  turret: TurretMount,
  weaponSpec: WeaponSpec,
  angleDeg: number,
  power: number,
  ownFortressId: number,
  targetFortressId: number,
  targetX: number,
  targetY: number,
): BallisticProbeResult {
  const launch = computeLaunchVelocity(turret, weaponSpec, angleDeg, power);
  const launchHorizontalDir: 1 | -1 = launch.vx >= 0 ? 1 : -1;
  const speedNorm = Math.max(1, Math.hypot(launch.vx, launch.vy));
  let x = turret.x + (launch.vx / speedNorm) * 14;
  let y = turret.y + (launch.vy / speedNorm) * 14;
  let vx = launch.vx;
  let vy = launch.vy;

  const dt = 1 / 30;
  const maxSteps = 180;
  const stormBoost = sim.worldRules.includes('storm_gusts') && weaponSpec.windFactor >= 0.7 ? 1.2 : 1;
  const hasLavaMoat = sim.worldRules.includes('lava_moat');
  let ageSec = 0;
  let hitOwnFortress = false;
  let hitTargetFortress = false;
  let hitBonus = false;
  let hitEnemyBarrel = false;
  let minDistToTarget = Math.hypot(x - targetX, y - targetY);
  let boomerangTurned = false;

  for (let step = 0; step < maxSteps; step += 1) {
    ageSec += dt;
    if (weaponSpec.delivery === 'glider') {
      const passedTarget = (vx >= 0 && x >= targetX - 35) || (vx < 0 && x <= targetX + 35);
      if (passedTarget && ageSec > 0.4) {
        vx *= Math.max(0.2, 1 - 2.6 * dt);
        vy += 880 * dt;
      } else {
        vy *= Math.max(0.7, 1 - 0.8 * dt);
      }
    }

    if (weaponSpec.delivery === 'boomerang') {
      if (!boomerangTurned && ((vy >= 0 && ageSec >= 0.55) || ageSec >= 1.15)) {
        boomerangTurned = true;
      }
      if (boomerangTurned) {
        vx += -launchHorizontalDir * 520 * dt;
        vy += 65 * dt;
      }
    }

    vx += sim.wind * weaponSpec.windFactor * BASTION_WIND_ACCEL_SCALE * stormBoost * dt;
    vy += BASTION_GRAVITY_PX_S2 * weaponSpec.gravityScale * dt;

    if (hasLavaMoat && x > sim.terrain.width * 0.22 && x < sim.terrain.width * 0.78 && y > sim.terrain.waterLevelY - 240) {
      vy -= 210 * dt;
    }

    for (const zone of sim.hazardZones) {
      if (zone.kind !== 'gravity_well') {
        continue;
      }
      const dx = zone.x - x;
      const dy = zone.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10 && dist < zone.radius * 1.45) {
        const pull = 540 * (1 - dist / (zone.radius * 1.45));
        vx += (dx / dist) * pull * dt;
        vy += (dy / dist) * pull * dt;
      }
    }

    for (const mechanism of sim.mechanisms) {
      if (!mechanism.isActive || mechanism.disabledRounds > 0) {
        continue;
      }
      const halfW = mechanism.width * 0.5;
      const halfH = mechanism.height * 0.5;
      if (mechanism.id === 'air_geyser' && Math.abs(x - mechanism.x) <= halfW && Math.abs(y - mechanism.y) <= halfH) {
        vy -= 820 * dt;
      } else if (mechanism.id === 'wind_tunnel' && Math.abs(x - mechanism.x) <= halfW && Math.abs(y - mechanism.y) <= halfH) {
        const dir = Math.abs(vx) > 20 ? Math.sign(vx) : (mechanism.phaseOffset < 0 ? -1 : 1);
        vx += dir * 760 * dt;
      } else if (mechanism.id === 'magnetic_spire' && weaponSpec.isMetallic) {
        const dx = mechanism.x - x;
        const dy = mechanism.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14 && dist < 230) {
          const pull = 460 * (1 - dist / 230);
          vx += (dx / dist) * pull * dt;
          vy += (dy / dist) * pull * dt;
        }
      } else if (mechanism.id === 'powder_barrel' && Math.hypot(x - mechanism.x, y - mechanism.y) <= 22) {
        if (Math.abs(mechanism.x - targetX) < 300) {
          hitEnemyBarrel = true;
        }
      }
    }

    x += vx * dt;
    y += vy * dt;

    const distToTarget = Math.hypot(x - targetX, y - targetY);
    if (distToTarget < minDistToTarget) {
      minDistToTarget = distToTarget;
    }

    if (!hitBonus) {
      for (const bonus of sim.bonuses) {
        if (!bonus.collected && Math.hypot(x - bonus.x, y - bonus.y) <= bonus.radius + 14) {
          hitBonus = true;
          break;
        }
      }
    }

    if (x < -40 || x > sim.terrain.width + 40 || y >= sim.terrain.waterLevelY) {
      break;
    }

    const hitFortress = ageSec >= 0.09 ? findBlockAtSimPoint(sim, x, y) : null;
    if (hitFortress) {
      if (hitFortress.id === ownFortressId && ownFortressId !== targetFortressId) {
        hitOwnFortress = true;
      } else if (hitFortress.id === targetFortressId) {
        hitTargetFortress = true;
      }
      break;
    }

    if (sim.terrain.isSolid(x, y)) {
      break;
    }
  }

  return {
    impactX: x,
    impactY: y,
    flightSec: ageSec,
    hitOwnFortress,
    hitTargetFortress,
    hitBonus,
    hitEnemyBarrel,
    minDistToTarget,
  };
}

function scoreBallisticProbe(
  probe: BallisticProbeResult,
  targetX: number,
  targetY: number,
  isAllyRepair: boolean,
): number {
  const impactDist = Math.hypot(probe.impactX - targetX, probe.impactY - targetY);
  let score = -impactDist - probe.minDistToTarget * 0.35;

  if (probe.hitOwnFortress && !isAllyRepair) {
    score -= 1200;
  }
  if (probe.hitTargetFortress) {
    score += 240;
  }
  if (probe.hitBonus) {
    score += 55;
  }
  if (probe.hitEnemyBarrel && !isAllyRepair) {
    score += 95;
  }
  return score;
}

function solveBallisticAngleAndPower(
  sim: BastionSimulation,
  turret: TurretMount,
  weaponSpec: WeaponSpec,
  ownFortressId: number,
  targetFortressId: number,
  targetX: number,
  targetY: number,
  isAllyRepair: boolean,
): { angleDeg: number; power: number; flightSec: number } {
  const targetDir = targetX >= turret.x ? 1 : -1;
  const shootingForward = targetDir === turret.facingDir;
  const minAngle = shootingForward ? 14 : 98;
  const maxAngle = shootingForward ? 82 : 166;

  let bestAngle = shootingForward ? 48 : 132;
  let bestPower = 0.72;
  let bestFlightSec = 2.2;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let angleDeg = minAngle; angleDeg <= maxAngle; angleDeg += 4) {
    for (let power = 0.26; power <= 1.001; power += 0.06) {
      const probe = probeBallisticShot(
        sim,
        turret,
        weaponSpec,
        angleDeg,
        Math.min(1, power),
        ownFortressId,
        targetFortressId,
        targetX,
        targetY,
      );
      const score = scoreBallisticProbe(probe, targetX, targetY, isAllyRepair);
      if (score > bestScore) {
        bestScore = score;
        bestAngle = angleDeg;
        bestPower = Math.min(1, power);
        bestFlightSec = probe.flightSec;
      }
    }
  }

  const refineMinAngle = Math.max(minAngle, bestAngle - 4);
  const refineMaxAngle = Math.min(maxAngle, bestAngle + 4);
  const refineMinPower = Math.max(0.16, bestPower - 0.06);
  const refineMaxPower = Math.min(1, bestPower + 0.06);

  for (let angleDeg = refineMinAngle; angleDeg <= refineMaxAngle; angleDeg += 1) {
    for (let power = refineMinPower; power <= refineMaxPower + 0.001; power += 0.015) {
      const clampedPower = Math.min(1, power);
      const probe = probeBallisticShot(
        sim,
        turret,
        weaponSpec,
        angleDeg,
        clampedPower,
        ownFortressId,
        targetFortressId,
        targetX,
        targetY,
      );
      const score = scoreBallisticProbe(probe, targetX, targetY, isAllyRepair);
      if (score > bestScore) {
        bestScore = score;
        bestAngle = angleDeg;
        bestPower = clampedPower;
        bestFlightSec = probe.flightSec;
      }
    }
  }

  return {
    angleDeg: bestAngle,
    power: bestPower,
    flightSec: bestFlightSec,
  };
}

export function computeAiTurnCommand(
  sim: BastionSimulation,
  slotIndex: number,
): ShotCommand | SupportDroneCommand {
  const player = sim.players.find((candidate) => candidate.slotIndex === slotIndex) ?? sim.getActivePlayer();
  if (player.isEliminated) {
    return selectSupportDroneCommand(sim, player);
  }

  const rng = createAiRng(sim, slotIndex);
  const calibration = DIFFICULTY_CALIBRATION[player.botDifficulty] ?? DIFFICULTY_CALIBRATION.cannoneer;
  const turrets = sim.getAvailableTurretsForSlot(slotIndex);
  const turret = turrets[0] ?? sim.getActiveFortress().turrets[0];

  const {
    fortress: targetFortress,
    targetX,
    targetY,
    isAllyRepair,
  } = chooseTargetFortressAndPoint(sim, player, turret, calibration, rng);

  const chosenWeaponId = selectBestWeapon(
    sim,
    player,
    turret,
    targetFortress,
    isAllyRepair,
    calibration,
    rng,
  );
  const weaponSpec = getWeaponSpec(chosenWeaponId);

  if (
    weaponSpec.delivery === 'orbital_beam'
    || weaponSpec.delivery === 'airstrike'
    || weaponSpec.delivery === 'armageddon_salvo'
    || weaponSpec.delivery === 'teleport_shell'
  ) {
    const jitterX = rng.nextRange(-calibration.targetPointSpreadPx, calibration.targetPointSpreadPx);
    const jitterY = rng.nextRange(-calibration.targetPointSpreadPx * 0.5, calibration.targetPointSpreadPx * 0.5);
    return {
      kind: 'shot',
      actorSlot: slotIndex,
      weaponId: chosenWeaponId,
      turretId: turret.id,
      angleDeg: 55,
      power: 0.78,
      targetX: roundFixed(clampNumber(targetX + jitterX, 50, sim.terrain.width - 50), 10),
      targetY: roundFixed(clampNumber(targetY + jitterY, 50, sim.terrain.waterLevelY - 40), 10),
    };
  }

  if (weaponSpec.delivery === 'homing_hawk') {
    const jitterX = rng.nextRange(-calibration.targetPointSpreadPx, calibration.targetPointSpreadPx);
    const jitterY = rng.nextRange(-calibration.targetPointSpreadPx * 0.5, calibration.targetPointSpreadPx * 0.5);
    const targetDir = targetX >= turret.x ? 1 : -1;
    const launchAngle = targetDir === turret.facingDir ? 64 : 116;
    return {
      kind: 'shot',
      actorSlot: slotIndex,
      weaponId: chosenWeaponId,
      turretId: turret.id,
      angleDeg: roundFixed(launchAngle + rng.nextRange(-3, 3), 100),
      power: 0.82,
      targetX: roundFixed(clampNumber(targetX + jitterX, 50, sim.terrain.width - 50), 10),
      targetY: roundFixed(clampNumber(targetY + jitterY, 50, sim.terrain.waterLevelY - 40), 10),
    };
  }

  const solution = solveBallisticAngleAndPower(
    sim,
    turret,
    weaponSpec,
    player.fortressId,
    targetFortress.id,
    targetX,
    targetY,
    isAllyRepair,
  );

  const finalAngle = normalizeAngleDeg(
    solution.angleDeg + rng.nextRange(-calibration.angleSpreadDeg, calibration.angleSpreadDeg),
  );
  const finalPower = normalizePowerRatio(
    solution.power + rng.nextRange(-calibration.powerSpread, calibration.powerSpread),
  );

  const command: ShotCommand = {
    kind: 'shot',
    actorSlot: slotIndex,
    weaponId: chosenWeaponId,
    turretId: turret.id,
    angleDeg: roundFixed(finalAngle, 100),
    power: roundFixed(finalPower, 1000),
  };

  if (weaponSpec.supportsFuseSelection) {
    command.fuseSec = roundFixed(clampNumber(solution.flightSec + 0.35, 1.5, 4.5), 10);
  }

  return command;
}

function chooseFortificationForCell(
  fortress: FortressState,
  gx: number,
  gy: number,
  unlocked: readonly FortificationId[],
  remainingGold: number,
  existingCounts: Map<FortificationId, number>,
): FortificationId | null {
  const throneCol = Math.floor(fortress.gridCols / 2);
  const facingDir = fortress.turrets[0]?.facingDir ?? (fortress.team === 0 ? 1 : -1);
  const isNearThrone = Math.abs(gx - throneCol) <= 2 && gy >= fortress.gridRows - 3;
  const isRoofSlot = gy <= fortress.gridRows - 4;
  const isFrontSide = facingDir === 1 ? gx > throneCol : gx < throneCol;

  const canAfford = (id: FortificationId): boolean =>
    unlocked.includes(id) && getFortificationSpec(id).goldCost <= remainingGold;

  if (isRoofSlot) {
    if ((existingCounts.get('interceptor_ballista') ?? 0) < 1 && isFrontSide && canAfford('interceptor_ballista')) {
      return 'interceptor_ballista';
    }
    if ((existingCounts.get('lightning_rod') ?? 0) < 1 && Math.abs(gx - throneCol) <= 1 && canAfford('lightning_rod')) {
      return 'lightning_rod';
    }
    if ((existingCounts.get('fire_brazier') ?? 0) < 1 && isFrontSide && canAfford('fire_brazier')) {
      return 'fire_brazier';
    }
    const roofOrder: readonly FortificationId[] = [
      'rune_barrier',
      'ricochet_roof',
      'iron_plate',
      'stone_wall',
      'wood_wall',
    ];
    for (const candidate of roofOrder) {
      if (canAfford(candidate)) {
        return candidate;
      }
    }
  }

  if (!isFrontSide && gy >= fortress.gridRows - 2) {
    if ((existingCounts.get('treasury_vault') ?? 0) < 1 && canAfford('treasury_vault')) {
      return 'treasury_vault';
    }
    if ((existingCounts.get('repair_scaffold') ?? 0) < 1 && canAfford('repair_scaffold')) {
      return 'repair_scaffold';
    }
    if ((existingCounts.get('ammo_forge') ?? 0) < 1 && canAfford('ammo_forge')) {
      return 'ammo_forge';
    }
  }

  const wallOrder: readonly FortificationId[] = isNearThrone
    ? ['royal_bunker_core', 'granite_monolith', 'iron_plate', 'buttress_arch', 'stone_wall', 'wood_wall']
    : ['granite_monolith', 'iron_plate', 'stone_wall', 'wood_wall'];

  for (const candidate of wallOrder) {
    if (canAfford(candidate)) {
      return candidate;
    }
  }

  return null;
}

export function computeAiBuildCommand(
  sim: BastionSimulation,
  slotIndex: number,
): BuildCommitCommand {
  const player = sim.players.find((candidate) => candidate.slotIndex === slotIndex);
  if (!player || player.isEliminated) {
    return {
      kind: 'build_commit',
      actorSlot: slotIndex,
      placements: [],
    };
  }

  const sourceFortress = sim.fortresses.find((candidate) => candidate.id === player.fortressId);
  if (!sourceFortress || !sourceFortress.king.isAlive) {
    return {
      kind: 'build_commit',
      actorSlot: slotIndex,
      placements: [],
    };
  }

  const rng = createAiRng(sim, slotIndex, 104729);
  const virtualFortress: FortressState = {
    ...sourceFortress,
    blocks: sourceFortress.blocks.map((block) => ({ ...block })),
    turrets: sourceFortress.turrets.map((turret) => ({ ...turret })),
  };

  let remainingGold = player.gold;
  const placements: BuildPlacementAction[] = [];
  let allyRepairFortressId: number | undefined;

  const throneCol = Math.floor(virtualFortress.gridCols / 2);
  const repairCandidates = virtualFortress.blocks
    .filter((block) => block.hp > 0 && block.hp < block.maxHp * 0.85)
    .sort((a, b) => {
      const distA = Math.abs(a.gx - throneCol) + Math.abs(a.gy - (virtualFortress.gridRows - 2));
      const distB = Math.abs(b.gx - throneCol) + Math.abs(b.gy - (virtualFortress.gridRows - 2));
      const ratioA = a.hp / Math.max(1, a.maxHp);
      const ratioB = b.hp / Math.max(1, b.maxHp);
      return (ratioA + distA * 0.08) - (ratioB + distB * 0.08);
    });

  const repairBudgetCap = Math.floor(remainingGold * 0.55);
  let spentOnRepair = 0;

  for (const block of repairCandidates) {
    if (remainingGold < REPAIR_BLOCK_GOLD_COST || spentOnRepair + REPAIR_BLOCK_GOLD_COST > repairBudgetCap) {
      break;
    }
    placements.push({ gx: block.gx, gy: block.gy, action: 'repair' });
    block.hp = Math.min(block.maxHp, block.hp + Math.round(block.maxHp * 0.5));
    remainingGold -= REPAIR_BLOCK_GOLD_COST;
    spentOnRepair += REPAIR_BLOCK_GOLD_COST;
  }

  if (remainingGold >= ALLY_SUPPLY_DROP_GOLD_COST + 40) {
    const woundedAlly = sim.fortresses.find(
      (candidate) =>
        candidate.team === player.team
        && candidate.id !== sourceFortress.id
        && candidate.king.isAlive
        && candidate.king.hp < candidate.king.maxHp * 0.55,
    );
    if (woundedAlly) {
      allyRepairFortressId = woundedAlly.id;
      remainingGold -= ALLY_SUPPLY_DROP_GOLD_COST;
    }
  }

  const existingCounts = new Map<FortificationId, number>();
  for (const block of virtualFortress.blocks) {
    if (block.hp > 0) {
      existingCounts.set(block.fortificationId, (existingCounts.get(block.fortificationId) ?? 0) + 1);
    }
  }

  const facingDir = virtualFortress.turrets[0]?.facingDir ?? (virtualFortress.team === 0 ? 1 : -1);
  let virtualBlockId = 900000;

  for (let iteration = 0; iteration < 8; iteration += 1) {
    const validCells: Array<{ gx: number; gy: number; score: number }> = [];

    for (let gy = 1; gy < virtualFortress.gridRows; gy += 1) {
      for (let gx = 1; gx < virtualFortress.gridCols - 1; gx += 1) {
        if (!canPlaceFortification(virtualFortress, gx, gy)) {
          continue;
        }
        const distFromThroneX = Math.abs(gx - throneCol);
        const distFromThroneY = Math.abs(gy - (virtualFortress.gridRows - 2));
        const frontBonus = (facingDir === 1 ? gx > throneCol : gx < throneCol) ? 14 : 0;
        const throneShieldBonus = distFromThroneX <= 1 && gy === virtualFortress.gridRows - 3 ? 35 : 0;
        const sideShieldBonus = distFromThroneX === 1 && gy >= virtualFortress.gridRows - 2 ? 42 : 0;
        const roofBonus = distFromThroneX <= 2 && gy === virtualFortress.gridRows - 4 ? 22 : 0;
        const noise = rng.nextRange(-3, 3);
        const score = 100 - distFromThroneX * 12 - distFromThroneY * 10 + frontBonus + throneShieldBonus + sideShieldBonus + roofBonus + noise;
        validCells.push({ gx, gy, score });
      }
    }

    if (validCells.length === 0) {
      break;
    }

    validCells.sort((a, b) => b.score - a.score);
    let placedThisStep = false;

    for (const cell of validCells.slice(0, 6)) {
      const chosenId = chooseFortificationForCell(
        virtualFortress,
        cell.gx,
        cell.gy,
        player.unlockedFortifications,
        remainingGold,
        existingCounts,
      );
      if (!chosenId) {
        continue;
      }

      const spec = getFortificationSpec(chosenId);
      placements.push({
        gx: cell.gx,
        gy: cell.gy,
        action: 'place',
        fortificationId: chosenId,
      });

      const syntheticBlock: CastleBlock = {
        id: virtualBlockId++,
        fortressId: virtualFortress.id,
        gx: cell.gx,
        gy: cell.gy,
        fortificationId: chosenId,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        burnRounds: 0,
        freezeRounds: 0,
        acidRounds: 0,
        empRounds: 0,
        runeShieldReady: spec.shieldChargesPerCycle > 0,
        runeRechargeLeft: 0,
        interceptsLeft: spec.interceptChargesPerRound,
        isCollapsedFalling: false,
        fallOffsetY: 0,
        fallVelocityY: 0,
      };
      virtualFortress.blocks.push(syntheticBlock);
      existingCounts.set(chosenId, (existingCounts.get(chosenId) ?? 0) + 1);
      remainingGold -= spec.goldCost;
      placedThisStep = true;
      break;
    }

    if (!placedThisStep) {
      break;
    }
  }

  return {
    kind: 'build_commit',
    actorSlot: slotIndex,
    placements,
    allyRepairFortressId,
  };
}
