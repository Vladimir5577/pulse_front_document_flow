import { SeededRandom } from './prng';
import type { WormsSimulation } from './simulation';
import {
  FIGHTER_RADIUS,
  GRAVITY_PX_PER_SEC_SQ,
  MAX_WIND_ACCEL,
  type BotDifficulty,
  type FighterUnit,
  type FireEventPayload,
  type WeaponId,
} from './types';
import { WEAPON_MAP } from './weapons';

export interface BotPlan {
  weaponId: WeaponId;
  aimAngleRad: number;
  power: number;
  fuseSec: number;
  facing: -1 | 1;
  targetX?: number;
  targetY?: number;
  walkDir: -1 | 0 | 1;
  walkDurationSec: number;
}

interface SimulatedImpactResult {
  impactX: number;
  impactY: number;
  closestTargetDist: number;
  isSafeForTeam: boolean;
  friendlyClearanceMargin: number;
}

interface BallisticSolution {
  angleRad: number;
  power: number;
  impactX: number;
  impactY: number;
  targetDist: number;
  isSafe: boolean;
}

const SPREAD_BY_DIFFICULTY: Record<BotDifficulty, { angleErr: number; powerErr: number }> = {
  intern: { angleErr: 0.14, powerErr: 0.16 },
  middle: { angleErr: 0.08, powerErr: 0.09 },
  senior: { angleErr: 0.035, powerErr: 0.045 },
  architect: { angleErr: 0.015, powerErr: 0.02 },
};

function computeRequiredFriendlyClearance(blastRadius: number): number {
  return blastRadius * 1.4 + 20;
}

function isWeaponSelectable(
  simulation: WormsSimulation,
  teamIndex: number,
  weaponId: WeaponId,
): boolean {
  const ammoCount = simulation.ammoByTeam[teamIndex]?.[weaponId] ?? 0;
  return ammoCount !== 0 && simulation.isWeaponUnlocked(weaponId);
}

function computeMinimumFriendlyDistance(
  simulation: WormsSimulation,
  friendlyTeamIndex: number,
  impactX: number,
  impactY: number,
  excludedUnitId?: string,
): number {
  let minDistance = Infinity;
  for (const fighter of simulation.fighters) {
    if (!fighter.isAlive || fighter.teamIndex !== friendlyTeamIndex) {
      continue;
    }
    if (excludedUnitId && fighter.id === excludedUnitId) {
      continue;
    }
    const distance = Math.hypot(fighter.x - impactX, fighter.y - impactY);
    if (distance < minDistance) {
      minDistance = distance;
    }
  }
  return minDistance;
}

function isImpactSafeForTeam(
  simulation: WormsSimulation,
  friendlyTeamIndex: number,
  impactX: number,
  impactY: number,
  blastRadius: number,
  excludedUnitId?: string,
): boolean {
  const requiredClearance = computeRequiredFriendlyClearance(blastRadius);
  return (
    computeMinimumFriendlyDistance(
      simulation,
      friendlyTeamIndex,
      impactX,
      impactY,
      excludedUnitId,
    ) >= requiredClearance
  );
}

function hasAllyAlongFirearmLine(
  simulation: WormsSimulation,
  shooter: FighterUnit,
  target: FighterUnit,
): boolean {
  const rayDx = target.x - shooter.x;
  const rayDy = (target.y - 6) - (shooter.y - 6);
  const rayLengthSq = rayDx * rayDx + rayDy * rayDy;
  if (rayLengthSq < 1) {
    return false;
  }
  for (const fighter of simulation.fighters) {
    if (!fighter.isAlive || fighter.teamIndex !== shooter.teamIndex || fighter.id === shooter.id) {
      continue;
    }
    const relX = fighter.x - shooter.x;
    const relY = (fighter.y - 6) - (shooter.y - 6);
    const projection = (relX * rayDx + relY * rayDy) / rayLengthSq;
    if (projection <= 0.02 || projection >= 0.98) {
      continue;
    }
    const closestX = shooter.x + rayDx * projection;
    const closestY = shooter.y - 6 + rayDy * projection;
    if (Math.hypot(fighter.x - closestX, (fighter.y - 6) - closestY) <= FIGHTER_RADIUS + 10) {
      return true;
    }
  }
  return false;
}

function simulateDynamiteDrop(
  simulation: WormsSimulation,
  shooter: FighterUnit,
  facing: -1 | 1,
): { impactX: number; impactY: number; landedAboveWater: boolean } {
  let posX = shooter.x + facing * 12;
  let posY = shooter.y - 2;
  const velX = facing * 18;
  let velY = -30;
  const stepDt = 0.04;

  for (let tick = 0; tick < 125; tick += 1) {
    velY += GRAVITY_PX_PER_SEC_SQ * stepDt;
    const nextX = posX + velX * stepDt;
    const nextY = posY + velY * stepDt;
    if (nextY >= simulation.getWaterY()) {
      return { impactX: nextX, impactY: nextY, landedAboveWater: false };
    }
    if (simulation.terrain.isSolid(nextX, nextY)) {
      return { impactX: posX, impactY: posY, landedAboveWater: true };
    }
    posX = nextX;
    posY = nextY;
  }

  return { impactX: posX, impactY: posY, landedAboveWater: posY < simulation.getWaterY() };
}

export function planBotTurn(
  simulation: WormsSimulation,
  difficulty: BotDifficulty,
  seed: number,
): BotPlan | null {
  const shooter = simulation.getActiveUnit();
  if (!shooter) {
    return null;
  }

  const enemies = simulation.fighters.filter(
    (candidate) => candidate.isAlive && candidate.teamIndex !== shooter.teamIndex,
  );
  if (enemies.length === 0) {
    return null;
  }

  const rng = new SeededRandom(
    seed ^ Math.imul(simulation.turnNumber, 65537) ^ Math.imul(simulation.remainingShotsThisTurn, 8191),
  );
  const spread = SPREAD_BY_DIFFICULTY[difficulty];

  const rankedEnemies = enemies
    .map((enemy) => {
      const dist = Math.hypot(enemy.x - shooter.x, enemy.y - shooter.y);
      const lowHpBonus = (120 - enemy.hp) * 1.4;
      const priorityScore = lowHpBonus - dist * 0.25 + rng.range(-25, 25);
      return { enemy, priorityScore };
    })
    .sort((left, right) => right.priorityScore - left.priorityScore)
    .map((entry) => entry.enemy);

  if (simulation.selectedWeaponId === 'shotgun' && simulation.remainingShotsThisTurn === 1) {
    for (const target of rankedEnemies) {
      const dx = target.x - shooter.x;
      const dy = target.y - shooter.y;
      const dist = Math.hypot(dx, dy);
      const facing: -1 | 1 = dx >= 0 ? 1 : -1;
      const directHit = simulation.terrain.raycast(shooter.x, shooter.y - 6, target.x, target.y - 6, 4);
      if (
        !directHit.hit
        && dist < 420
        && !hasAllyAlongFirearmLine(simulation, shooter, target)
        && isImpactSafeForTeam(
          simulation,
          shooter.teamIndex,
          target.x,
          target.y - 6,
          WEAPON_MAP.shotgun.blastRadius,
        )
      ) {
        return {
          weaponId: 'shotgun',
          aimAngleRad: Math.atan2(dy, dx) + rng.range(-spread.angleErr * 0.35, spread.angleErr * 0.35),
          power: 1,
          fuseSec: 3,
          facing,
          walkDir: 0,
          walkDurationSec: 0,
        };
      }
    }
    const fallbackFacing: -1 | 1 = rankedEnemies[0].x >= shooter.x ? 1 : -1;
    return {
      weaponId: 'skip_turn',
      aimAngleRad: fallbackFacing === 1 ? -0.4 : Math.PI + 0.4,
      power: 0.5,
      fuseSec: 3,
      facing: fallbackFacing,
      walkDir: 0,
      walkDurationSec: 0,
    };
  }

  for (const target of rankedEnemies) {
    const dx = target.x - shooter.x;
    const dy = target.y - shooter.y;
    const dist = Math.hypot(dx, dy);
    const facing: -1 | 1 = dx >= 0 ? 1 : -1;

    if (dist < 52) {
      const meleeAngleRad = facing === 1 ? -0.42 : Math.PI + 0.42;
      const hitX = shooter.x + Math.cos(meleeAngleRad) * 26;
      const hitY = shooter.y - 6 + Math.sin(meleeAngleRad) * 20;
      const canReachTarget =
        Math.hypot(target.x - hitX, target.y - hitY)
        <= WEAPON_MAP.fire_punch.blastRadius + FIGHTER_RADIUS + 8;

      if (
        canReachTarget
        && isWeaponSelectable(simulation, shooter.teamIndex, 'baseball_bat')
        && isImpactSafeForTeam(
          simulation,
          shooter.teamIndex,
          hitX,
          hitY,
          WEAPON_MAP.baseball_bat.blastRadius,
          shooter.id,
        )
      ) {
        return {
          weaponId: 'baseball_bat',
          aimAngleRad: meleeAngleRad,
          power: 0.9,
          fuseSec: 3,
          facing,
          walkDir: 0,
          walkDurationSec: 0,
        };
      }

      if (
        canReachTarget
        && isWeaponSelectable(simulation, shooter.teamIndex, 'fire_punch')
        && isImpactSafeForTeam(
          simulation,
          shooter.teamIndex,
          hitX,
          hitY,
          WEAPON_MAP.fire_punch.blastRadius,
          shooter.id,
        )
      ) {
        return {
          weaponId: 'fire_punch',
          aimAngleRad: facing === 1 ? -0.5 : Math.PI + 0.5,
          power: 0.9,
          fuseSec: 3,
          facing,
          walkDir: 0,
          walkDurationSec: 0,
        };
      }
    }

    if (
      isWeaponSelectable(simulation, shooter.teamIndex, 'dynamite')
      && Math.abs(dx) <= 44
      && dy > computeRequiredFriendlyClearance(WEAPON_MAP.dynamite.blastRadius) + 8
    ) {
      const dropImpact = simulateDynamiteDrop(simulation, shooter, facing);
      if (
        dropImpact.landedAboveWater
        && Math.hypot(dropImpact.impactX - target.x, dropImpact.impactY - target.y)
          <= WEAPON_MAP.dynamite.blastRadius * 0.95
        && isImpactSafeForTeam(
          simulation,
          shooter.teamIndex,
          dropImpact.impactX,
          dropImpact.impactY,
          WEAPON_MAP.dynamite.blastRadius,
        )
      ) {
        return {
          weaponId: 'dynamite',
          aimAngleRad: facing === 1 ? -0.2 : Math.PI + 0.2,
          power: 0.5,
          fuseSec: 5,
          facing,
          walkDir: 0,
          walkDurationSec: 0,
        };
      }
    }

    const directHit = simulation.terrain.raycast(shooter.x, shooter.y - 6, target.x, target.y - 6, 4);
    if (!directHit.hit && dist < 320 && !hasAllyAlongFirearmLine(simulation, shooter, target)) {
      const firearmCandidates: WeaponId[] = [];
      if (
        isWeaponSelectable(simulation, shooter.teamIndex, 'shotgun')
        && isImpactSafeForTeam(
          simulation,
          shooter.teamIndex,
          target.x,
          target.y - 6,
          WEAPON_MAP.shotgun.blastRadius,
        )
      ) {
        firearmCandidates.push('shotgun');
      }
      if (
        dist < 270
        && isWeaponSelectable(simulation, shooter.teamIndex, 'uzi')
        && isImpactSafeForTeam(
          simulation,
          shooter.teamIndex,
          target.x,
          target.y - 6,
          WEAPON_MAP.uzi.blastRadius,
        )
      ) {
        firearmCandidates.push('uzi');
      }

      if (firearmCandidates.length > 0 && (dist < 96 || rng.next() < 0.48)) {
        const chosenFirearm = rng.pick(firearmCandidates);
        return {
          weaponId: chosenFirearm,
          aimAngleRad: Math.atan2(dy, dx) + rng.range(-spread.angleErr * 0.35, spread.angleErr * 0.35),
          power: 1,
          fuseSec: 3,
          facing,
          walkDir: 0,
          walkDurationSec: 0,
        };
      }
    }

    if (
      directHit.hit
      && isWeaponSelectable(simulation, shooter.teamIndex, 'airstrike')
      && isImpactSafeForTeam(
        simulation,
        shooter.teamIndex,
        target.x,
        target.y,
        WEAPON_MAP.airstrike.blastRadius,
      )
      && rng.next() < 0.35
    ) {
      return {
        weaponId: 'airstrike',
        aimAngleRad: facing === 1 ? -0.4 : Math.PI + 0.4,
        power: 0.7,
        fuseSec: 3,
        facing,
        targetX: target.x,
        targetY: target.y,
        walkDir: 0,
        walkDurationSec: 0,
      };
    }

    const ballisticPool: WeaponId[] = [];
    if (isWeaponSelectable(simulation, shooter.teamIndex, 'bazooka')) {
      ballisticPool.push('bazooka');
    }
    if (isWeaponSelectable(simulation, shooter.teamIndex, 'grenade')) {
      ballisticPool.push('grenade');
    }
    if (dist > 135 && isWeaponSelectable(simulation, shooter.teamIndex, 'homing_missile')) {
      ballisticPool.push('homing_missile');
    }
    if (dist < 560 && isWeaponSelectable(simulation, shooter.teamIndex, 'cluster_bomb')) {
      ballisticPool.push('cluster_bomb');
    }
    if (dist > 125 && dist < 600 && isWeaponSelectable(simulation, shooter.teamIndex, 'banana_bomb')) {
      ballisticPool.push('banana_bomb');
    }
    if (dist > 155 && dist < 580 && isWeaponSelectable(simulation, shooter.teamIndex, 'holy_grenade')) {
      ballisticPool.push('holy_grenade');
    }

    const orderedCandidates: WeaponId[] = [];
    while (ballisticPool.length > 0) {
      const pickedIndex = Math.floor(rng.next() * ballisticPool.length);
      orderedCandidates.push(ballisticPool[pickedIndex]);
      ballisticPool.splice(pickedIndex, 1);
    }

    for (const candidateWeapon of orderedCandidates) {
      const weaponSpec = WEAPON_MAP[candidateWeapon];
      const solution = solveBallisticShot(simulation, shooter, target, candidateWeapon);
      if (!solution.isSafe || solution.targetDist > Math.max(85, weaponSpec.blastRadius * 1.35)) {
        continue;
      }

      let finalAngleRad = solution.angleRad + rng.range(-spread.angleErr, spread.angleErr);
      let finalPower = Math.max(
        0.18,
        Math.min(1, solution.power + rng.range(-spread.powerErr, spread.powerErr)),
      );
      const jitteredImpact = simulateBallisticImpact(
        simulation,
        shooter,
        target,
        candidateWeapon,
        finalAngleRad,
        finalPower,
      );

      if (!jitteredImpact.isSafeForTeam) {
        finalAngleRad = solution.angleRad;
        finalPower = solution.power;
        const cleanImpact = simulateBallisticImpact(
          simulation,
          shooter,
          target,
          candidateWeapon,
          finalAngleRad,
          finalPower,
        );
        if (!cleanImpact.isSafeForTeam) {
          continue;
        }
      }

      const shouldWalk = dist >= 190 && rng.next() < 0.35;
      return {
        weaponId: candidateWeapon,
        aimAngleRad: finalAngleRad,
        power: finalPower,
        fuseSec: weaponSpec.hasFuse ? weaponSpec.defaultFuseSec : 3,
        facing,
        targetX: weaponSpec.isTargetSelected ? target.x : undefined,
        targetY: weaponSpec.isTargetSelected ? target.y : undefined,
        walkDir: shouldWalk ? (rng.next() < 0.5 ? -1 : 1) : 0,
        walkDurationSec: shouldWalk ? rng.range(0.25, 0.5) : 0,
      };
    }
  }

  const primaryEnemy = rankedEnemies[0];
  const retreatFacing: -1 | 1 = primaryEnemy.x >= shooter.x ? 1 : -1;
  const retreatWalkDir: -1 | 1 = retreatFacing === 1 ? -1 : 1;
  return {
    weaponId: 'skip_turn',
    aimAngleRad: retreatFacing === 1 ? -0.4 : Math.PI + 0.4,
    power: 0.5,
    fuseSec: 3,
    facing: retreatFacing,
    walkDir: retreatWalkDir,
    walkDurationSec: 0.65,
  };
}

export function buildBotFirePayload(simulation: WormsSimulation, plan: BotPlan): FireEventPayload | null {
  const unit = simulation.getActiveUnit();
  if (!unit) {
    return null;
  }
  if (simulation.selectedWeaponId !== plan.weaponId) {
    simulation.selectWeapon(plan.weaponId);
  }
  unit.facing = plan.facing;
  unit.aimAngleRad = plan.aimAngleRad;
  if (plan.targetX !== undefined && plan.targetY !== undefined) {
    simulation.setTargetPoint(plan.targetX, plan.targetY);
  }
  simulation.setGrenadeFuse(plan.fuseSec);
  return simulation.buildCurrentFirePayload(plan.power);
}

function simulateBallisticImpact(
  simulation: WormsSimulation,
  shooter: FighterUnit,
  target: FighterUnit,
  weaponId: WeaponId,
  angleRad: number,
  power: number,
): SimulatedImpactResult {
  const spec = WEAPON_MAP[weaponId];
  const windAx = spec.isWindAffected ? simulation.wind * MAX_WIND_ACCEL : 0;
  const speed = spec.projectileSpeedMin + (spec.projectileSpeedMax - spec.projectileSpeedMin) * power;
  const spawnOffset = spec.bounces ? 16 : 18;
  const spawnYOffset = spec.bounces ? 8 : 6;
  let posX = shooter.x + Math.cos(angleRad) * spawnOffset;
  let posY = shooter.y - spawnYOffset + Math.sin(angleRad) * spawnOffset;
  let velX = Math.cos(angleRad) * speed;
  let velY = Math.sin(angleRad) * speed;
  const simDt = 0.04;
  const maxTicks = spec.hasFuse ? Math.max(45, Math.round((spec.defaultFuseSec || 3) / simDt)) : 90;
  const bounciness = weaponId === 'banana_bomb' ? 0.8 : 0.56;
  const requiredClearance = computeRequiredFriendlyClearance(spec.blastRadius);

  let minFriendlyClearanceSeen = Infinity;

  for (let tick = 0; tick < maxTicks; tick += 1) {
    if (!spec.bounces) {
      let hitAtCurrentPos = false;
      for (const fighter of simulation.fighters) {
        if (!fighter.isAlive) {
          continue;
        }
        if (fighter.id === shooter.id && tick < 5) {
          continue;
        }
        if (Math.hypot(fighter.x - posX, (fighter.y - 4) - posY) <= FIGHTER_RADIUS + 6) {
          hitAtCurrentPos = true;
          break;
        }
      }
      if (hitAtCurrentPos) {
        break;
      }
    }

    if (weaponId === 'homing_missile' && tick * simDt >= 0.28) {
      const toTargetX = target.x - posX;
      const toTargetY = target.y - posY;
      const toTargetLen = Math.hypot(toTargetX, toTargetY) || 1;
      const currentSpeed = Math.max(240, Math.hypot(velX, velY));
      const desiredVx = (toTargetX / toTargetLen) * currentSpeed;
      const desiredVy = (toTargetY / toTargetLen) * currentSpeed;
      velX += (desiredVx - velX) * Math.min(1, simDt * 4.5);
      velY += (desiredVy - velY) * Math.min(1, simDt * 4.5);
    } else {
      velX += windAx * simDt;
      velY += GRAVITY_PX_PER_SEC_SQ * simDt;
    }

    const nextX = posX + velX * simDt;
    const nextY = posY + velY * simDt;

    if (nextY > simulation.getWaterY()) {
      posX = nextX;
      posY = nextY;
      break;
    }

    if (simulation.terrain.isSolid(nextX, nextY)) {
      if (!spec.bounces) {
        posX = nextX;
        posY = nextY;
        break;
      }
      const hitHorizontal = simulation.terrain.isSolid(posX + velX * simDt, posY);
      const hitVertical = simulation.terrain.isSolid(posX, posY + velY * simDt);
      if (hitHorizontal) {
        velX = -velX * bounciness;
      }
      if (hitVertical || !hitHorizontal) {
        velY = -velY * bounciness;
        velX *= 0.86;
      }
      const bounceFriendlyDist = computeMinimumFriendlyDistance(
        simulation,
        shooter.teamIndex,
        posX,
        posY,
      );
      if (bounceFriendlyDist < minFriendlyClearanceSeen) {
        minFriendlyClearanceSeen = bounceFriendlyDist;
      }
    } else {
      posX = nextX;
      posY = nextY;
    }

    if (!spec.bounces) {
      let hitFighter = false;
      for (const fighter of simulation.fighters) {
        if (!fighter.isAlive) {
          continue;
        }
        if (fighter.id === shooter.id && tick < 5) {
          continue;
        }
        if (Math.hypot(fighter.x - posX, (fighter.y - 4) - posY) <= FIGHTER_RADIUS + 6) {
          hitFighter = true;
          break;
        }
      }
      if (hitFighter) {
        break;
      }
    }
  }

  const finalTargetDist = Math.hypot(posX - target.x, posY - target.y);
  const finalFriendlyDist = Math.min(
    minFriendlyClearanceSeen,
    computeMinimumFriendlyDistance(simulation, shooter.teamIndex, posX, posY),
  );
  const friendlyClearanceMargin = finalFriendlyDist - requiredClearance;

  return {
    impactX: posX,
    impactY: posY,
    closestTargetDist: finalTargetDist,
    isSafeForTeam: friendlyClearanceMargin >= 0,
    friendlyClearanceMargin,
  };
}

function solveBallisticShot(
  simulation: WormsSimulation,
  shooter: FighterUnit,
  target: FighterUnit,
  weaponId: WeaponId,
): BallisticSolution {
  const facing: -1 | 1 = target.x >= shooter.x ? 1 : -1;

  let bestAngle = facing === 1 ? -0.65 : Math.PI + 0.65;
  let bestPower = 0.65;
  let bestImpactX = shooter.x;
  let bestImpactY = shooter.y;
  let bestTargetDist = Infinity;
  let bestScore = Infinity;
  let foundSafe = false;

  for (let angleStep = 0; angleStep < 16; angleStep += 1) {
    const pitch = -1.32 + (angleStep / 15) * 1.26;
    const angleRad = facing === 1 ? pitch : Math.PI - pitch;
    for (let powerStep = 2; powerStep <= 10; powerStep += 1) {
      const power = powerStep / 10;
      const simulated = simulateBallisticImpact(
        simulation,
        shooter,
        target,
        weaponId,
        angleRad,
        power,
      );
      const safetyPenalty = simulated.isSafeForTeam
        ? 0
        : 100000 + Math.abs(simulated.friendlyClearanceMargin) * 500;
      const score = simulated.closestTargetDist + safetyPenalty;

      if (score < bestScore) {
        bestScore = score;
        bestAngle = angleRad;
        bestPower = power;
        bestImpactX = simulated.impactX;
        bestImpactY = simulated.impactY;
        bestTargetDist = simulated.closestTargetDist;
        foundSafe = simulated.isSafeForTeam;
      }
    }
  }

  return {
    angleRad: bestAngle,
    power: bestPower,
    impactX: bestImpactX,
    impactY: bestImpactY,
    targetDist: bestTargetDist,
    isSafe: foundSafe,
  };
}
