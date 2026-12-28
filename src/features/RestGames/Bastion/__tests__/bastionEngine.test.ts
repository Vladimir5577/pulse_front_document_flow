import { describe, expect, it } from 'vitest';
import { computeAiBuildCommand, computeAiTurnCommand } from '../ai';
import { ALL_BIOME_IDS, ALL_WORLD_RULE_IDS } from '../biomes';
import { ALL_BONUS_IDS, BONUSES, getBonusSpec } from '../bonuses';
import {
  CAMPAIGN_ACTS,
  CAMPAIGN_LEVELS,
  createCampaignMatchSetup,
  createCustomMatchSetup,
  getCampaignActLevels,
  getCampaignLevel,
  getMechanicsCatalog,
} from '../campaign';
import {
  ALL_FORTIFICATION_IDS,
  ALLY_SUPPLY_DROP_GOLD_COST,
  FORTIFICATIONS,
  getFortificationSpec,
} from '../fortifications';
import { canPlaceFortification } from '../fortress';
import {
  ALL_MECHANISM_IDS,
  MECHANISMS,
  createMechanismInstance,
  getMechanismSpec,
  updateMechanismKinematics,
} from '../mechanisms';
import {
  BASTION_GRAVITY_PX_S2,
  BastionSimulation,
  normalizeAngleDeg,
  normalizePowerRatio,
} from '../simulation';
import type { DestructibleTerrain } from '../terrain';
import {
  BASTION_CAMPAIGN_LEVELS,
  type BattleTopology,
  type BiomeId,
  type BonusId,
  type BotDifficulty,
  type BuildCommitCommand,
  type FortificationId,
  type FortressState,
  type FourBastionArrangement,
  type GameMode,
  type MatchSetupConfig,
  type MechanicId,
  type MechanismId,
  type ShotCommand,
  type TurnCommand,
  type TurretMount,
  type WeaponId,
  type WeaponSpec,
  type WorldRuleId,
} from '../types';
import { ALL_WEAPON_IDS, WEAPONS, getWeaponSpec } from '../weapons';

function assertSimulationStateFinite(simulation: BastionSimulation): void {
  expect(Number.isFinite(simulation.wind)).toBe(true);
  expect(Number.isFinite(simulation.elapsedSec)).toBe(true);
  expect(Number.isFinite(simulation.terrain.waterLevelY)).toBe(true);
  expect(Number.isFinite(simulation.cameraShakeIntensity)).toBe(true);

  for (const fortress of simulation.fortresses) {
    expect(Number.isFinite(fortress.originX)).toBe(true);
    expect(Number.isFinite(fortress.originY)).toBe(true);
    expect(Number.isFinite(fortress.king.x)).toBe(true);
    expect(Number.isFinite(fortress.king.y)).toBe(true);
    expect(Number.isFinite(fortress.king.vx)).toBe(true);
    expect(Number.isFinite(fortress.king.vy)).toBe(true);
    expect(Number.isFinite(fortress.king.hp)).toBe(true);
    expect(Number.isFinite(fortress.king.aegisShield)).toBe(true);
    expect(fortress.king.hp).toBeGreaterThanOrEqual(0);

    for (const turret of fortress.turrets) {
      expect(Number.isFinite(turret.x)).toBe(true);
      expect(Number.isFinite(turret.y)).toBe(true);
    }

    for (const block of fortress.blocks) {
      expect(Number.isFinite(block.hp)).toBe(true);
      expect(Number.isFinite(block.fallOffsetY)).toBe(true);
      expect(Number.isFinite(block.fallVelocityY)).toBe(true);
    }
  }

  for (const mechanism of simulation.mechanisms) {
    expect(Number.isFinite(mechanism.x)).toBe(true);
    expect(Number.isFinite(mechanism.y)).toBe(true);
    expect(Number.isFinite(mechanism.angleRad)).toBe(true);
    expect(Number.isFinite(mechanism.hp)).toBe(true);
  }

  for (const bonus of simulation.bonuses) {
    expect(Number.isFinite(bonus.x)).toBe(true);
    expect(Number.isFinite(bonus.y)).toBe(true);
  }

  for (const projectile of simulation.projectiles) {
    expect(Number.isFinite(projectile.x)).toBe(true);
    expect(Number.isFinite(projectile.y)).toBe(true);
    expect(Number.isFinite(projectile.vx)).toBe(true);
    expect(Number.isFinite(projectile.vy)).toBe(true);
  }

  for (const mine of simulation.mines) {
    expect(Number.isFinite(mine.x)).toBe(true);
    expect(Number.isFinite(mine.y)).toBe(true);
    expect(Number.isFinite(mine.vx)).toBe(true);
    expect(Number.isFinite(mine.vy)).toBe(true);
  }

  for (const particle of simulation.particles) {
    expect(Number.isFinite(particle.x)).toBe(true);
    expect(Number.isFinite(particle.y)).toBe(true);
    expect(Number.isFinite(particle.vx)).toBe(true);
    expect(Number.isFinite(particle.vy)).toBe(true);
  }
}

function countSolidTerrainPixels(terrain: DestructibleTerrain): number {
  let solidPixelCount = 0;
  for (let pixelIndex = 0; pixelIndex < terrain.materials.length; pixelIndex += 1) {
    if (terrain.materials[pixelIndex] !== 0) {
      solidPixelCount += 1;
    }
  }
  return solidPixelCount;
}

function findValidFortificationCell(fortress: FortressState): { gx: number; gy: number } {
  for (let gy = fortress.gridRows - 1; gy >= 0; gy -= 1) {
    for (let gx = 0; gx < fortress.gridCols; gx += 1) {
      if (canPlaceFortification(fortress, gx, gy)) {
        return { gx, gy };
      }
    }
  }
  throw new Error(`No valid fortification cell found on fortress ${fortress.id}`);
}

function createSandboxMatchConfig(options?: {
  mode?: GameMode;
  topology?: BattleTopology;
  arrangement?: FourBastionArrangement;
  biomeId?: BiomeId;
  seed?: number;
  botDifficulty?: BotDifficulty;
  worldRules?: WorldRuleId[];
  buildIntervalRounds?: number;
  startingGold?: number;
}): MatchSetupConfig {
  const baseConfig = createCustomMatchSetup({
    mode: options?.mode ?? 'hotseat_1v1',
    topology: options?.topology ?? 'two_citadels',
    arrangement: options?.arrangement ?? 'echelon',
    biomeId: options?.biomeId ?? 'emerald_cliffs',
    seed: options?.seed ?? 1337,
    botDifficulty: options?.botDifficulty ?? 'cannoneer',
    worldRules: options?.worldRules ?? [],
  });

  return {
    ...baseConfig,
    buildIntervalRounds: options?.buildIntervalRounds ?? baseConfig.buildIntervalRounds,
    startingGold: options?.startingGold ?? baseConfig.startingGold,
  };
}

function solveZeroWindLaunch(
  turret: TurretMount,
  weaponSpec: WeaponSpec,
  targetX: number,
  targetY: number,
  flightSec: number,
): { angleDeg: number; power: number } {
  const effectiveGravity = BASTION_GRAVITY_PX_S2 * weaponSpec.gravityScale;
  const deltaX = targetX - turret.x;
  const deltaY = targetY - turret.y;
  const velocityX = deltaX / flightSec;
  const velocityY = (deltaY - 0.5 * effectiveGravity * flightSec * flightSec) / flightSec;
  const launchSpeed = Math.hypot(velocityX, velocityY);
  const angleRad = Math.atan2(-velocityY, velocityX * turret.facingDir);
  const angleDeg = (angleRad * 180) / Math.PI;

  return {
    angleDeg: normalizeAngleDeg(angleDeg),
    power: normalizePowerRatio(launchSpeed / weaponSpec.maxSpeed),
  };
}

function createOutOfBoundsShotCommand(
  simulation: BastionSimulation,
  actorSlot: number,
): ShotCommand {
  const availableTurrets = simulation.getAvailableTurretsForSlot(actorSlot);
  return {
    kind: 'shot',
    actorSlot,
    weaponId: 'iron_cannonball',
    turretId: availableTurrets[0].id,
    angleDeg: 175,
    power: 0.95,
  };
}

function playHarmlessRound(simulation: BastionSimulation): void {
  const playerCount = simulation.players.length;
  for (let turnIndex = 0; turnIndex < playerCount; turnIndex += 1) {
    if (simulation.phase !== 'aim') {
      break;
    }
    const actorSlot = simulation.activeSlotIndex;
    const shotCommand = createOutOfBoundsShotCommand(simulation, actorSlot);
    const submission = simulation.submitCommand(shotCommand);
    expect(submission.accepted).toBe(true);
    simulation.runUntilIdle();
  }
}

describe('Bastion Engine — 100-Level Campaign Integrity', () => {
  it('defines 100 unique levels across 10 acts covering every weapon, fortification, mechanism, bonus, and world rule', () => {
    expect(BASTION_CAMPAIGN_LEVELS).toBe(100);
    expect(CAMPAIGN_LEVELS).toHaveLength(100);
    expect(CAMPAIGN_ACTS).toHaveLength(10);
    expect(ALL_BIOME_IDS).toHaveLength(10);

    const mechanicsCatalog = getMechanicsCatalog();
    expect(mechanicsCatalog).toHaveLength(100);

    const seenMechanicIds = new Set<MechanicId>();
    const weaponMechanics = new Set<WeaponId>();
    const fortificationMechanics = new Set<FortificationId>();
    const mechanismMechanics = new Set<MechanismId>();
    const bonusMechanics = new Set<BonusId>();
    const worldRuleMechanics = new Set<WorldRuleId>();

    for (let index = 0; index < CAMPAIGN_LEVELS.length; index += 1) {
      const expectedLevel = index + 1;
      const levelSpec = CAMPAIGN_LEVELS[index];
      const expectedActNumber = Math.floor(index / 10) + 1;
      const actSpec = CAMPAIGN_ACTS[expectedActNumber - 1];

      expect(levelSpec.level).toBe(expectedLevel);
      expect(levelSpec.actNumber).toBe(expectedActNumber);
      expect(levelSpec.biomeId).toBe(actSpec.biomeId);
      expect(getCampaignLevel(expectedLevel)).toBe(levelSpec);
      expect(seenMechanicIds.has(levelSpec.mechanicId)).toBe(false);
      seenMechanicIds.add(levelSpec.mechanicId);

      switch (levelSpec.mechanicCategory) {
        case 'weapon':
          weaponMechanics.add(levelSpec.mechanicId as WeaponId);
          break;
        case 'fortification':
          fortificationMechanics.add(levelSpec.mechanicId as FortificationId);
          break;
        case 'mechanism':
          mechanismMechanics.add(levelSpec.mechanicId as MechanismId);
          break;
        case 'bonus':
          bonusMechanics.add(levelSpec.mechanicId as BonusId);
          break;
        case 'world_rule':
          worldRuleMechanics.add(levelSpec.mechanicId as WorldRuleId);
          break;
      }
    }

    for (let actNumber = 1; actNumber <= 10; actNumber += 1) {
      const actLevels = getCampaignActLevels(actNumber);
      expect(actLevels).toHaveLength(10);
      expect(actLevels[0].level).toBe((actNumber - 1) * 10 + 1);
      expect(actLevels[9].level).toBe(actNumber * 10);
    }

    expect(seenMechanicIds.size).toBe(100);
    expect(weaponMechanics.size).toBe(36);
    expect(fortificationMechanics.size).toBe(20);
    expect(mechanismMechanics.size).toBe(18);
    expect(bonusMechanics.size).toBe(14);
    expect(worldRuleMechanics.size).toBe(12);

    expect(Array.from(weaponMechanics).sort()).toEqual([...ALL_WEAPON_IDS].sort());
    expect(Array.from(fortificationMechanics).sort()).toEqual([...ALL_FORTIFICATION_IDS].sort());
    expect(Array.from(mechanismMechanics).sort()).toEqual([...ALL_MECHANISM_IDS].sort());
    expect(Array.from(bonusMechanics).sort()).toEqual([...ALL_BONUS_IDS].sort());
    expect(Array.from(worldRuleMechanics).sort()).toEqual([...ALL_WORLD_RULE_IDS].sort());
  });

  it('initializes every single level from 1 to 100 cleanly and survives a player shot plus AI counter-shot without NaN or frame-0 King death', () => {
    for (let levelNumber = 1; levelNumber <= BASTION_CAMPAIGN_LEVELS; levelNumber += 1) {
      const matchConfig = createCampaignMatchSetup(levelNumber);
      const simulation = new BastionSimulation(matchConfig);

      expect(simulation.phase).toBe('aim');
      expect(simulation.roundNumber).toBe(1);
      expect(simulation.activeSlotIndex).toBe(0);
      expect(simulation.fortresses.length).toBeGreaterThanOrEqual(2);

      for (const fortress of simulation.fortresses) {
        expect(fortress.king.isAlive).toBe(true);
        expect(fortress.king.hp).toBeGreaterThan(0);
        expect(fortress.turrets.length).toBeGreaterThanOrEqual(1);
        expect(fortress.blocks.length).toBeGreaterThan(0);
      }

      simulation.stepFixed();
      simulation.stepFixed();

      for (const fortress of simulation.fortresses) {
        expect(fortress.king.isAlive).toBe(true);
        expect(fortress.king.hp).toBeGreaterThan(0);
      }
      assertSimulationStateFinite(simulation);

      let playerShotsTaken = 0;
      while (simulation.phase === 'aim' && simulation.activeSlotIndex === 0 && playerShotsTaken < 2) {
        const playerTurrets = simulation.getAvailableTurretsForSlot(0);
        expect(playerTurrets.length).toBeGreaterThanOrEqual(1);
        const playerShot: ShotCommand = {
          kind: 'shot',
          actorSlot: 0,
          weaponId: 'iron_cannonball',
          turretId: playerTurrets[0].id,
          angleDeg: 52,
          power: 0.62,
        };
        const playerResult = simulation.submitCommand(playerShot);
        expect(playerResult.accepted).toBe(true);
        simulation.runUntilIdle();
        assertSimulationStateFinite(simulation);
        playerShotsTaken += 1;
      }

      expect(playerShotsTaken).toBeGreaterThanOrEqual(1);
      expect(simulation.projectiles).toHaveLength(0);

      if (simulation.phase === 'aim') {
        expect(simulation.activeSlotIndex).toBe(1);
        const aiCommand = computeAiTurnCommand(simulation, 1);
        const aiResult = simulation.submitCommand(aiCommand);
        expect(aiResult.accepted).toBe(true);
        simulation.runUntilIdle();
        assertSimulationStateFinite(simulation);
        expect(simulation.projectiles).toHaveLength(0);
        expect(['aim', 'build', 'victory']).toContain(simulation.phase);
      }
    }
  }, 60000);
});

describe('Bastion Engine — All 36 Weapons Behavioral Verification', () => {
  it('fires all 36 weapons cleanly through submitCommand and runUntilIdle with deterministic termination and zero NaN state', () => {
    expect(ALL_WEAPON_IDS).toHaveLength(36);
    expect(WEAPONS).toHaveLength(36);

    for (let weaponIndex = 0; weaponIndex < ALL_WEAPON_IDS.length; weaponIndex += 1) {
      const weaponId = ALL_WEAPON_IDS[weaponIndex];
      const weaponSpec = getWeaponSpec(weaponId);
      const matchConfig = createSandboxMatchConfig({
        seed: 2100 + weaponIndex,
        worldRules: [],
      });
      const simulation = new BastionSimulation(matchConfig);
      const turret = simulation.getAvailableTurretsForSlot(0)[0];
      const enemyFortress = simulation.fortresses[1];

      const shotCommand: ShotCommand = {
        kind: 'shot',
        actorSlot: 0,
        weaponId,
        turretId: turret.id,
        angleDeg: 48,
        power: 0.78,
        targetX: weaponSpec.requiresTargetPoint ? enemyFortress.king.x : undefined,
        targetY: weaponSpec.requiresTargetPoint ? enemyFortress.king.y : undefined,
        fuseSec: weaponSpec.supportsFuseSelection ? 1.8 : undefined,
      };

      const submission = simulation.submitCommand(shotCommand);
      expect(submission.accepted).toBe(true);
      simulation.runUntilIdle();

      expect(simulation.projectiles).toHaveLength(0);
      expect(['aim', 'build', 'victory']).toContain(simulation.phase);
      assertSimulationStateFinite(simulation);
    }
  });

  it('verifies mole_drill burrows through solid terrain and carves a tunnel before detonating', () => {
    const matchConfig = createSandboxMatchConfig({
      seed: 4401,
      worldRules: [],
    });
    const simulation = new BastionSimulation(matchConfig);
    const turret = simulation.getAvailableTurretsForSlot(0)[0];
    const moleSpec = getWeaponSpec('mole_drill');

    let bestPeakX = 760;
    let bestPeakY = simulation.terrain.height;
    for (let sampleX = 520; sampleX <= 1060; sampleX += 12) {
      const surfaceY = simulation.terrain.findSurfaceY(sampleX, 40);
      if (surfaceY < bestPeakY) {
        bestPeakY = surfaceY;
        bestPeakX = sampleX;
      }
    }

    const aimTargetY = Math.min(simulation.terrain.waterLevelY - 40, bestPeakY + 35);
    const launch = solveZeroWindLaunch(turret, moleSpec, bestPeakX, aimTargetY, 0.9);
    const initialSolidPixels = countSolidTerrainPixels(simulation.terrain);

    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'mole_drill',
      turretId: turret.id,
      angleDeg: launch.angleDeg,
      power: launch.power,
    });
    expect(submission.accepted).toBe(true);

    let observedActiveBurrowTicks = 0;
    let carvedDuringBurrow = false;
    let lowestObservedBurrowRemaining = moleSpec.burrowPixels;

    for (let tick = 0; tick < 600 && simulation.phase === 'firing'; tick += 1) {
      simulation.stepFixed();
      const drillProjectile = simulation.projectiles.find(
        (projectile) => projectile.weaponId === 'mole_drill' && projectile.alive,
      );
      if (drillProjectile && drillProjectile.burrowLeftPx < moleSpec.burrowPixels) {
        observedActiveBurrowTicks += 1;
        lowestObservedBurrowRemaining = Math.min(
          lowestObservedBurrowRemaining,
          drillProjectile.burrowLeftPx,
        );
        if (countSolidTerrainPixels(simulation.terrain) < initialSolidPixels) {
          carvedDuringBurrow = true;
        }
      }
    }

    simulation.runUntilIdle();
    const finalSolidPixels = countSolidTerrainPixels(simulation.terrain);

    expect(observedActiveBurrowTicks).toBeGreaterThanOrEqual(3);
    expect(lowestObservedBurrowRemaining).toBeLessThan(moleSpec.burrowPixels - 15);
    expect(carvedDuringBurrow).toBe(true);
    expect(finalSolidPixels).toBeLessThan(initialSolidPixels - 1500);
    assertSimulationStateFinite(simulation);
  });

  it('verifies grapeshot_fan spawns 5 spread projectiles in a single volley', () => {
    const matchConfig = createSandboxMatchConfig({ seed: 4402, worldRules: [] });
    const simulation = new BastionSimulation(matchConfig);
    const turret = simulation.getAvailableTurretsForSlot(0)[0];

    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'grapeshot_fan',
      turretId: turret.id,
      angleDeg: 46,
      power: 0.72,
    });

    expect(submission.accepted).toBe(true);
    expect(simulation.projectiles).toHaveLength(5);
    expect(simulation.projectiles.every((projectile) => projectile.weaponId === 'grapeshot_fan')).toBe(true);

    const launchAngles = new Set(
      simulation.projectiles.map((projectile) => Math.round(Math.atan2(projectile.vy, projectile.vx) * 1000)),
    );
    expect(launchAngles.size).toBe(5);

    simulation.runUntilIdle();
    expect(simulation.projectiles).toHaveLength(0);
    assertSimulationStateFinite(simulation);
  });

  it('verifies banana_bundle bounces and spawns 6 bouncing submunitions on detonation', () => {
    const matchConfig = createSandboxMatchConfig({ seed: 4403, worldRules: [] });
    const simulation = new BastionSimulation(matchConfig);
    simulation.mechanisms = [];
    simulation.bonuses = [];
    const turret = simulation.getAvailableTurretsForSlot(0)[0];

    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'banana_bundle',
      turretId: turret.id,
      angleDeg: 102,
      power: 0.28,
    });

    expect(submission.accepted).toBe(true);
    expect(simulation.projectiles).toHaveLength(1);
    expect(simulation.projectiles[0].bouncesLeft).toBe(3);

    let maxSubmunitionCount = 0;
    let observedMainBounceCount = 0;
    let observedBouncingSubmunition = false;
    let observedSubmunitionBounceIncrement = false;

    for (let tick = 0; tick < 1800 && simulation.phase === 'firing'; tick += 1) {
      simulation.stepFixed();
      for (const projectile of simulation.projectiles) {
        if (projectile.weaponId === 'banana_bundle' && !projectile.isSubmunition) {
          observedMainBounceCount = Math.max(observedMainBounceCount, projectile.bounceCountDone);
        }
      }
      const submunitions = simulation.projectiles.filter(
        (projectile) => projectile.weaponId === 'banana_bundle' && projectile.isSubmunition,
      );
      if (submunitions.length > maxSubmunitionCount) {
        maxSubmunitionCount = submunitions.length;
      }
      for (const submunition of submunitions) {
        if (submunition.bouncesLeft > 0) {
          observedBouncingSubmunition = true;
        }
        if (submunition.bounceCountDone > 0) {
          observedSubmunitionBounceIncrement = true;
        }
      }
    }

    simulation.runUntilIdle();

    expect(observedMainBounceCount).toBe(3);
    expect(maxSubmunitionCount).toBe(6);
    expect(observedBouncingSubmunition).toBe(true);
    expect(observedSubmunitionBounceIncrement).toBe(true);
    assertSimulationStateFinite(simulation);
  });

  it('verifies holy_grenade emits the holy_choir sound event before exploding', () => {
    const matchConfig = createSandboxMatchConfig({ seed: 4404, worldRules: [] });
    const simulation = new BastionSimulation(matchConfig);
    simulation.consumeSoundEvents();

    const turret = simulation.getAvailableTurretsForSlot(0)[0];
    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'holy_grenade',
      turretId: turret.id,
      angleDeg: 74,
      power: 0.62,
      fuseSec: 1.4,
    });
    expect(submission.accepted).toBe(true);

    simulation.runUntilIdle();
    const soundEvents = simulation.consumeSoundEvents();

    expect(soundEvents.some((soundEvent) => soundEvent.type === 'holy_choir')).toBe(true);
    assertSimulationStateFinite(simulation);
  });

  it('verifies ally_repair_volley heals an allied fortress king and damaged blocks', () => {
    const matchConfig = createSandboxMatchConfig({
      mode: 'pvp_2v2',
      topology: 'four_bastions',
      arrangement: 'echelon',
      seed: 4405,
      worldRules: [],
    });
    const simulation = new BastionSimulation(matchConfig);
    const shooterTurret = simulation.getAvailableTurretsForSlot(0)[0];
    const alliedFortress = simulation.fortresses.find(
      (fortress) => fortress.team === 0 && fortress.id !== simulation.players[0].fortressId,
    );
    expect(alliedFortress).toBeDefined();
    if (!alliedFortress) {
      return;
    }

    simulation.mechanisms = [];
    simulation.bonuses = [];
    const alliedThroneCol = Math.floor(alliedFortress.gridCols / 2);
    alliedFortress.blocks = alliedFortress.blocks.filter(
      (block) => Math.abs(block.gx - alliedThroneCol) > 1 || block.gy >= alliedFortress.gridRows - 2,
    );
    alliedFortress.king.hp = 60;
    for (const block of alliedFortress.blocks) {
      block.hp = Math.max(10, Math.floor(block.maxHp * 0.4));
      block.burnRounds = 2;
    }
    const totalBlockHpBefore = alliedFortress.blocks.reduce((sum, block) => sum + block.hp, 0);

    const repairSpec = getWeaponSpec('ally_repair_volley');
    const launch = solveZeroWindLaunch(
      shooterTurret,
      repairSpec,
      alliedFortress.king.x,
      alliedFortress.king.y,
      2.6,
    );

    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'ally_repair_volley',
      turretId: shooterTurret.id,
      angleDeg: launch.angleDeg,
      power: launch.power,
    });
    expect(submission.accepted).toBe(true);
    simulation.runUntilIdle();

    const totalBlockHpAfter = alliedFortress.blocks.reduce((sum, block) => sum + block.hp, 0);
    expect(totalBlockHpAfter).toBeGreaterThan(totalBlockHpBefore);
    expect(alliedFortress.king.hp).toBeGreaterThan(60);
    expect(alliedFortress.blocks.some((block) => block.burnRounds === 0)).toBe(true);
    assertSimulationStateFinite(simulation);
  });

  it('verifies emp_discharge disables nearby mechanisms and fortress blocks including rune barriers', () => {
    const matchConfig = createSandboxMatchConfig({
      seed: 4406,
      botDifficulty: 'king',
      worldRules: [],
    });
    const simulation = new BastionSimulation(matchConfig);
    const turret = simulation.getAvailableTurretsForSlot(0)[0];
    const enemyFortress = simulation.fortresses[1];
    const enemyFrontX = enemyFortress.originX + 40;
    const enemyRoofY = enemyFortress.originY + enemyFortress.cellSize * 3;

    const targetMechanism = createMechanismInstance(
      95001,
      'moving_shield_wall',
      enemyFrontX - 45,
      enemyRoofY,
    );
    simulation.mechanisms = [targetMechanism];

    const empSpec = getWeaponSpec('emp_discharge');
    const launch = solveZeroWindLaunch(turret, empSpec, enemyFrontX, enemyRoofY, 1.5);

    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'emp_discharge',
      turretId: turret.id,
      angleDeg: launch.angleDeg,
      power: launch.power,
    });
    expect(submission.accepted).toBe(true);
    simulation.runUntilIdle();

    const disabledEnemyBlocks = enemyFortress.blocks.filter((block) => block.empRounds >= 2);
    expect(disabledEnemyBlocks.length).toBeGreaterThan(0);

    const disabledRuneBarriers = disabledEnemyBlocks.filter(
      (block) => block.fortificationId === 'rune_barrier',
    );
    for (const runeBarrier of disabledRuneBarriers) {
      expect(runeBarrier.runeShieldReady).toBe(false);
    }

    expect(targetMechanism.disabledRounds).toBeGreaterThanOrEqual(2);
    updateMechanismKinematics(targetMechanism, simulation.elapsedSec, simulation.roundNumber);
    expect(targetMechanism.isActive).toBe(false);
    assertSimulationStateFinite(simulation);
  });
});

describe('Bastion Engine — Fortification Build Phase & All 20 Fortifications', () => {
  it('triggers the build phase after 5 full rounds, awards engineering gold, and returns to round 6 aim after commit', () => {
    const matchConfig = createSandboxMatchConfig({
      seed: 5501,
      botDifficulty: 'squire',
      worldRules: [],
      buildIntervalRounds: 5,
      startingGold: 120,
    });
    const simulation = new BastionSimulation(matchConfig);

    for (let round = 1; round <= 4; round += 1) {
      expect(simulation.roundNumber).toBe(round);
      expect(simulation.phase).toBe('aim');
      playHarmlessRound(simulation);
      expect(simulation.phase).toBe('aim');
      expect(simulation.roundNumber).toBe(round + 1);
    }

    expect(simulation.roundNumber).toBe(5);
    const goldBeforeBuildTrigger = simulation.players.map((player) => player.gold);
    const treasuryBonusPerPlayer = simulation.players.map((player) => {
      const fortress = simulation.fortresses.find((candidate) => candidate.id === player.fortressId);
      if (!fortress) {
        return 0;
      }
      return fortress.blocks.reduce((sum, block) => {
        if (block.hp <= 0) {
          return sum;
        }
        return sum + getFortificationSpec(block.fortificationId).goldPerRound;
      }, 0);
    });

    simulation.consumeSoundEvents();
    playHarmlessRound(simulation);

    expect(simulation.phase).toBe('build');
    expect(simulation.roundNumber).toBe(5);
    expect(simulation.activeSlotIndex).toBe(0);

    const soundEvents = simulation.consumeSoundEvents();
    expect(soundEvents.some((soundEvent) => soundEvent.type === 'build_horn')).toBe(true);

    for (let playerIndex = 0; playerIndex < simulation.players.length; playerIndex += 1) {
      const expectedGold = goldBeforeBuildTrigger[playerIndex] + treasuryBonusPerPlayer[playerIndex] + 55;
      expect(simulation.players[playerIndex].gold).toBe(expectedGold);
    }

    const slot0Fortress = simulation.fortresses[0];
    const slot0BuildCell = findValidFortificationCell(slot0Fortress);
    const slot0GoldBeforePlace = simulation.players[0].gold;
    const commitSlot0 = simulation.submitCommand({
      kind: 'build_commit',
      actorSlot: 0,
      placements: [
        {
          gx: slot0BuildCell.gx,
          gy: slot0BuildCell.gy,
          action: 'place',
          fortificationId: 'stone_wall',
        },
      ],
    });
    expect(commitSlot0.accepted).toBe(true);
    expect(simulation.players[0].gold).toBe(
      slot0GoldBeforePlace - getFortificationSpec('stone_wall').goldCost,
    );
    expect(simulation.phase).toBe('build');
    expect(simulation.activeSlotIndex).toBe(1);

    const commitSlot1 = simulation.submitCommand({
      kind: 'build_commit',
      actorSlot: 1,
      placements: [],
    });
    expect(commitSlot1.accepted).toBe(true);
    expect(simulation.phase).toBe('aim');
    expect(simulation.roundNumber).toBe(6);
    expect(simulation.activeSlotIndex).toBe(0);
  });

  it('places every one of the 20 fortifications on valid grid cells, deducts exact gold, updates auxiliary turrets, and commits cleanly', () => {
    expect(ALL_FORTIFICATION_IDS).toHaveLength(20);
    expect(FORTIFICATIONS).toHaveLength(20);

    for (let fortificationIndex = 0; fortificationIndex < ALL_FORTIFICATION_IDS.length; fortificationIndex += 1) {
      const fortificationId = ALL_FORTIFICATION_IDS[fortificationIndex];
      const fortificationSpec = getFortificationSpec(fortificationId);
      const matchConfig = createSandboxMatchConfig({
        seed: 5600 + fortificationIndex,
        botDifficulty: 'squire',
        worldRules: [],
        buildIntervalRounds: 1,
        startingGold: 400,
      });
      const simulation = new BastionSimulation(matchConfig);

      playHarmlessRound(simulation);
      expect(simulation.phase).toBe('build');

      const fortress = simulation.fortresses[0];
      const player = simulation.players[0];
      const targetCell = findValidFortificationCell(fortress);
      const goldBeforePlacement = player.gold;
      const blockCountBeforePlacement = fortress.blocks.length;
      const auxiliaryTurretsBefore = fortress.turrets.filter((turret) => turret.isAuxiliary).length;

      const buildCommitSlot0: BuildCommitCommand = {
        kind: 'build_commit',
        actorSlot: 0,
        placements: [
          {
            gx: targetCell.gx,
            gy: targetCell.gy,
            action: 'place',
            fortificationId,
          },
        ],
      };

      const slot0Result = simulation.submitCommand(buildCommitSlot0);
      expect(slot0Result.accepted).toBe(true);
      expect(player.gold).toBe(goldBeforePlacement - fortificationSpec.goldCost);
      expect(fortress.blocks).toHaveLength(blockCountBeforePlacement + 1);

      const placedBlock = fortress.blocks.find(
        (block) => block.gx === targetCell.gx && block.gy === targetCell.gy,
      );
      expect(placedBlock).toBeDefined();
      expect(placedBlock?.fortificationId).toBe(fortificationId);
      expect(placedBlock?.hp).toBe(fortificationSpec.maxHp);

      const auxiliaryTurretsAfter = fortress.turrets.filter((turret) => turret.isAuxiliary).length;
      if (fortificationId === 'artillery_bastion') {
        expect(auxiliaryTurretsAfter).toBe(auxiliaryTurretsBefore + 1);
        const availableTurrets = simulation.getAvailableTurretsForSlot(0);
        expect(availableTurrets.some((turret) => turret.isAuxiliary)).toBe(true);
      } else {
        expect(auxiliaryTurretsAfter).toBe(auxiliaryTurretsBefore);
      }

      const slot1Result = simulation.submitCommand({
        kind: 'build_commit',
        actorSlot: 1,
        placements: [],
      });
      expect(slot1Result.accepted).toBe(true);
      expect(simulation.phase).toBe('aim');
      expect(simulation.roundNumber).toBe(2);
      assertSimulationStateFinite(simulation);
    }
  });
});

describe('Bastion Engine — All 18 Mechanisms & 14 Bonuses', () => {
  it('instantiates and updates all 18 mechanisms deterministically across ticks and rounds without NaN', () => {
    expect(ALL_MECHANISM_IDS).toHaveLength(18);
    expect(MECHANISMS).toHaveLength(18);

    const sampleElapsedTimes = [0, 0.75, 1.5, 3.25, 6.0];
    const sampleRounds = [1, 2, 3, 4];

    for (let index = 0; index < ALL_MECHANISM_IDS.length; index += 1) {
      const mechanismId = ALL_MECHANISM_IDS[index];
      const mechanismSpec = getMechanismSpec(mechanismId);
      expect(mechanismSpec.width).toBeGreaterThan(0);
      expect(mechanismSpec.height).toBeGreaterThan(0);
      expect(mechanismSpec.maxHp).toBeGreaterThan(0);

      const instancePrimary = createMechanismInstance(index + 1, mechanismId, 800, 420, {
        linkedX: mechanismId === 'paired_portals' ? 1100 : undefined,
        linkedY: mechanismId === 'paired_portals' ? 340 : undefined,
        phaseOffset: 0.4,
      });
      const instanceMirror = createMechanismInstance(index + 1, mechanismId, 800, 420, {
        linkedX: mechanismId === 'paired_portals' ? 1100 : undefined,
        linkedY: mechanismId === 'paired_portals' ? 340 : undefined,
        phaseOffset: 0.4,
      });

      for (const roundNumber of sampleRounds) {
        for (const elapsedSec of sampleElapsedTimes) {
          updateMechanismKinematics(instancePrimary, elapsedSec, roundNumber);
          updateMechanismKinematics(instanceMirror, elapsedSec, roundNumber);

          expect(Number.isFinite(instancePrimary.x)).toBe(true);
          expect(Number.isFinite(instancePrimary.y)).toBe(true);
          expect(Number.isFinite(instancePrimary.angleRad)).toBe(true);
          expect(instancePrimary.x).toBe(instanceMirror.x);
          expect(instancePrimary.y).toBe(instanceMirror.y);
          expect(instancePrimary.angleRad).toBe(instanceMirror.angleRad);
          expect(instancePrimary.isActive).toBe(instanceMirror.isActive);
        }
      }
    }

    const portcullis = createMechanismInstance(101, 'portcullis_gate', 800, 420);
    updateMechanismKinematics(portcullis, 0, 1);
    expect(portcullis.isActive).toBe(true);
    updateMechanismKinematics(portcullis, 0, 2);
    expect(portcullis.isActive).toBe(false);

    const volcanicVent = createMechanismInstance(102, 'volcanic_vent', 800, 420);
    updateMechanismKinematics(volcanicVent, 0, 1);
    expect(volcanicVent.isActive).toBe(false);
    updateMechanismKinematics(volcanicVent, 0, 2);
    expect(volcanicVent.isActive).toBe(true);
  });

  it('triggers paired_portals, crystal_prism, powder_barrel, and deflector_mirror with expected projectile effects', () => {
    const portalSimulation = new BastionSimulation(createSandboxMatchConfig({ seed: 6101, worldRules: [] }));
    const portalTurret = portalSimulation.getAvailableTurretsForSlot(0)[0];
    const portalExitX = portalTurret.x + 560;
    const portalExitY = portalTurret.y - 80;
    portalSimulation.mechanisms = [
      createMechanismInstance(7001, 'paired_portals', portalTurret.x + 115, portalTurret.y + 3, {
        linkedX: portalExitX,
        linkedY: portalExitY,
      }),
    ];
    portalSimulation.consumeSoundEvents();
    portalSimulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'iron_cannonball',
      turretId: portalTurret.id,
      angleDeg: 0,
      power: 1,
    });

    let observedPortalJump = false;
    for (let tick = 0; tick < 60 && portalSimulation.phase === 'firing'; tick += 1) {
      portalSimulation.stepFixed();
      const activeProjectile = portalSimulation.projectiles[0];
      if (
        activeProjectile
        && activeProjectile.portalCooldownSec > 0
        && Math.abs(activeProjectile.x - portalExitX) < 120
      ) {
        observedPortalJump = true;
        break;
      }
    }
    expect(observedPortalJump).toBe(true);
    expect(portalSimulation.consumeSoundEvents().some((event) => event.type === 'mechanism_trigger')).toBe(true);

    const prismSimulation = new BastionSimulation(createSandboxMatchConfig({ seed: 6102, worldRules: [] }));
    const prismTurret = prismSimulation.getAvailableTurretsForSlot(0)[0];
    prismSimulation.mechanisms = [
      createMechanismInstance(7002, 'crystal_prism', prismTurret.x + 115, prismTurret.y + 3),
    ];
    prismSimulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'iron_cannonball',
      turretId: prismTurret.id,
      angleDeg: 0,
      power: 1,
    });

    let maxPrismProjectileCount = 0;
    for (let tick = 0; tick < 60 && prismSimulation.phase === 'firing'; tick += 1) {
      prismSimulation.stepFixed();
      maxPrismProjectileCount = Math.max(maxPrismProjectileCount, prismSimulation.projectiles.length);
    }
    expect(maxPrismProjectileCount).toBe(3);

    const barrelSimulation = new BastionSimulation(createSandboxMatchConfig({ seed: 6103, worldRules: [] }));
    const barrelTurret = barrelSimulation.getAvailableTurretsForSlot(0)[0];
    const primaryBarrel = createMechanismInstance(7003, 'powder_barrel', barrelTurret.x + 115, barrelTurret.y + 3);
    const chainedBarrel = createMechanismInstance(7004, 'powder_barrel', barrelTurret.x + 155, barrelTurret.y + 3);
    barrelSimulation.mechanisms = [primaryBarrel, chainedBarrel];
    barrelSimulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'iron_cannonball',
      turretId: barrelTurret.id,
      angleDeg: 0,
      power: 1,
    });
    barrelSimulation.runUntilIdle();

    expect(primaryBarrel.triggered).toBe(true);
    expect(primaryBarrel.hp).toBe(0);
    expect(primaryBarrel.isActive).toBe(false);
    expect(chainedBarrel.triggered).toBe(true);
    expect(chainedBarrel.hp).toBe(0);
    expect(chainedBarrel.isActive).toBe(false);

    const mirrorSimulation = new BastionSimulation(createSandboxMatchConfig({ seed: 6104, worldRules: [] }));
    const mirrorTurret = mirrorSimulation.getAvailableTurretsForSlot(0)[0];
    mirrorSimulation.mechanisms = [
      createMechanismInstance(7005, 'deflector_mirror', mirrorTurret.x + 115, mirrorTurret.y + 3, {
        phaseOffset: 1,
      }),
    ];
    mirrorSimulation.consumeSoundEvents();
    mirrorSimulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'iron_cannonball',
      turretId: mirrorTurret.id,
      angleDeg: 0,
      power: 1,
    });

    let observedMirrorDeflection = false;
    for (let tick = 0; tick < 60 && mirrorSimulation.phase === 'firing'; tick += 1) {
      mirrorSimulation.stepFixed();
      const activeProjectile = mirrorSimulation.projectiles[0];
      if (activeProjectile && Math.abs(activeProjectile.vy) > 400 && Math.abs(activeProjectile.vx) < 250) {
        observedMirrorDeflection = true;
        break;
      }
    }
    expect(observedMirrorDeflection).toBe(true);
    expect(mirrorSimulation.consumeSoundEvents().some((event) => event.type === 'ricochet')).toBe(true);
  });

  it('validates all 14 bonuses in catalog and applies their runtime pickup effects cleanly', () => {
    expect(ALL_BONUS_IDS).toHaveLength(14);
    expect(BONUSES).toHaveLength(14);

    for (let index = 0; index < ALL_BONUS_IDS.length; index += 1) {
      const bonusId = ALL_BONUS_IDS[index];
      const bonusSpec = getBonusSpec(bonusId);

      expect(bonusSpec.id).toBe(bonusId);
      expect(bonusSpec.name.length).toBeGreaterThan(0);
      expect(bonusSpec.shortLabel.length).toBeGreaterThan(0);
      expect(bonusSpec.unlockLevel).toBeGreaterThanOrEqual(1);
      expect(bonusSpec.unlockLevel).toBeLessThanOrEqual(100);
      expect(bonusSpec.damageMultiplier).toBeGreaterThanOrEqual(1);
      expect(bonusSpec.shotCountMultiplier).toBeGreaterThanOrEqual(1);
      expect(bonusSpec.radiusMultiplier).toBeGreaterThanOrEqual(1);

      const hasDistinctEffect =
        bonusSpec.damageMultiplier > 1
        || bonusSpec.shotCountMultiplier > 1
        || bonusSpec.radiusMultiplier > 1
        || bonusSpec.goldAward > 0
        || bonusSpec.repairRatio > 0
        || bonusSpec.aegisShieldAmount > 0
        || bonusSpec.grantsArmorPierce
        || bonusSpec.calmsWind
        || bonusSpec.revealsFullArc
        || bonusSpec.grantsExtraTurn
        || bonusSpec.stealsGoldRatio > 0
        || bonusSpec.grantsRelicWeapon;
      expect(hasDistinctEffect).toBe(true);

      const simulation = new BastionSimulation(
        createSandboxMatchConfig({
          seed: 6200 + index,
          worldRules: bonusId === 'wind_calm' ? ['variable_wind'] : [],
        }),
      );
      if (bonusId === 'wind_calm') {
        simulation.wind = 24;
      }

      const turret = simulation.getAvailableTurretsForSlot(0)[0];
      const player = simulation.players[0];
      const enemyPlayer = simulation.players[1];
      const ownFortress = simulation.fortresses[0];

      if (bonusId === 'field_repair') {
        ownFortress.blocks[0].hp = 10;
      }
      const blockHpBeforeRepair = ownFortress.blocks[0].hp;
      const goldBeforePickup = player.gold;
      const enemyGoldBeforePickup = enemyPlayer.gold;

      simulation.bonuses = [
        {
          instanceId: 8000 + index,
          id: bonusId as BonusId,
          x: turret.x + 100,
          y: turret.y + 3,
          baseY: turret.y + 3,
          radius: 22,
          bobPhase: 0,
          collected: false,
        },
      ];

      simulation.submitCommand({
        kind: 'shot',
        actorSlot: 0,
        weaponId: 'iron_cannonball',
        turretId: turret.id,
        angleDeg: 0,
        power: 1,
      });

      for (let tick = 0; tick < 30 && !simulation.bonuses[0].collected; tick += 1) {
        simulation.stepFixed();
      }

      expect(simulation.bonuses[0].collected).toBe(true);

      if (bonusSpec.damageMultiplier > 1) {
        expect(player.buffs.damageMultiplier).toBe(bonusSpec.damageMultiplier);
      }
      if (bonusSpec.shotCountMultiplier > 1) {
        expect(player.buffs.shotCountMultiplier).toBe(bonusSpec.shotCountMultiplier);
      }
      if (bonusSpec.radiusMultiplier > 1) {
        expect(player.buffs.radiusMultiplier).toBe(bonusSpec.radiusMultiplier);
      }
      if (bonusSpec.goldAward > 0) {
        expect(player.gold).toBe(goldBeforePickup + bonusSpec.goldAward);
      }
      if (bonusSpec.repairRatio > 0) {
        expect(ownFortress.blocks[0].hp).toBeGreaterThan(blockHpBeforeRepair);
      }
      if (bonusSpec.aegisShieldAmount > 0) {
        expect(ownFortress.king.aegisShield).toBe(bonusSpec.aegisShieldAmount);
        expect(ownFortress.king.aegisRoundsLeft).toBe(bonusSpec.durationTurns);
      }
      if (bonusSpec.grantsArmorPierce) {
        expect(player.buffs.hasArmorPierce).toBe(true);
      }
      if (bonusSpec.calmsWind) {
        expect(simulation.wind).toBe(0);
      }
      if (bonusSpec.revealsFullArc) {
        expect(player.buffs.hasSpyglassArc).toBe(true);
      }
      if (bonusSpec.grantsExtraTurn) {
        expect(player.buffs.hasExtraTurn).toBe(true);
      }
      if (bonusSpec.stealsGoldRatio > 0) {
        const expectedStolen = Math.round(enemyGoldBeforePickup * bonusSpec.stealsGoldRatio);
        expect(player.gold).toBe(goldBeforePickup + expectedStolen);
        expect(enemyPlayer.gold).toBe(enemyGoldBeforePickup - expectedStolen);
      }
      if (bonusSpec.grantsRelicWeapon) {
        expect(player.buffs.relicWeaponId).not.toBeNull();
      }
    }
  });
});

describe('Bastion Engine — Both 2v2 Topologies (Two Citadels & Four Bastions)', () => {
  it('sets up two_citadels 2v2 with 2 fortresses, 4 players, 2 distinct turrets per fortress, and 0 -> 1 -> 2 -> 3 turn cycling', () => {
    const matchConfig = createSandboxMatchConfig({
      mode: 'pvp_2v2',
      topology: 'two_citadels',
      arrangement: 'echelon',
      seed: 7101,
      worldRules: [],
    });
    const simulation = new BastionSimulation(matchConfig);

    expect(simulation.fortresses).toHaveLength(2);
    expect(simulation.players).toHaveLength(4);
    expect(simulation.players.map((player) => player.slotIndex)).toEqual([0, 1, 2, 3]);
    expect(simulation.players.map((player) => player.team)).toEqual([0, 1, 0, 1]);

    for (const fortress of simulation.fortresses) {
      const primaryTurrets = fortress.turrets.filter((turret) => !turret.isAuxiliary);
      expect(primaryTurrets).toHaveLength(2);
      expect(primaryTurrets[0].id).not.toBe(primaryTurrets[1].id);
      expect(primaryTurrets[0].ownerSlot).not.toBe(primaryTurrets[1].ownerSlot);
      const hasDistinctPosition =
        primaryTurrets[0].x !== primaryTurrets[1].x || primaryTurrets[0].y !== primaryTurrets[1].y;
      expect(hasDistinctPosition).toBe(true);
    }

    const observedTurnOrder: number[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      expect(simulation.roundNumber).toBe(1);
      const activeSlot = simulation.activeSlotIndex;
      observedTurnOrder.push(activeSlot);

      const ownedTurrets = simulation.getAvailableTurretsForSlot(activeSlot);
      expect(ownedTurrets.length).toBeGreaterThanOrEqual(1);
      expect(ownedTurrets[0].ownerSlot).toBe(activeSlot);

      const shotResult = simulation.submitCommand(createOutOfBoundsShotCommand(simulation, activeSlot));
      expect(shotResult.accepted).toBe(true);
      simulation.runUntilIdle();
    }

    expect(observedTurnOrder).toEqual([0, 1, 2, 3]);
    expect(simulation.roundNumber).toBe(2);
    expect(simulation.activeSlotIndex).toBe(0);
    assertSimulationStateFinite(simulation);
  });

  for (const arrangement of ['echelon', 'crossfire'] as const) {
    it(`handles four_bastions 2v2 (${arrangement}) with 4 fortresses, 4 Kings, support_drone after 1 King falls, and victory only when both enemy Kings fall`, () => {
      const matchConfig = createSandboxMatchConfig({
        mode: 'pvp_2v2',
        topology: 'four_bastions',
        arrangement,
        seed: arrangement === 'echelon' ? 7201 : 7202,
        worldRules: [],
      });
      const simulation = new BastionSimulation(matchConfig);

      expect(simulation.fortresses).toHaveLength(4);
      expect(simulation.players).toHaveLength(4);

      const fortressesLeftToRight = [...simulation.fortresses].sort(
        (leftFortress, rightFortress) => leftFortress.originX - rightFortress.originX,
      );
      const expectedTeamOrder = arrangement === 'echelon' ? [0, 0, 1, 1] : [0, 1, 0, 1];
      expect(fortressesLeftToRight.map((fortress) => fortress.team)).toEqual(expectedTeamOrder);

      for (const fortress of simulation.fortresses) {
        expect(fortress.king.isAlive).toBe(true);
        expect(fortress.blocks.length).toBeGreaterThan(0);
      }

      const slot1Player = simulation.players.find((player) => player.slotIndex === 1);
      const slot3Player = simulation.players.find((player) => player.slotIndex === 3);
      expect(slot1Player).toBeDefined();
      expect(slot3Player).toBeDefined();
      if (!slot1Player || !slot3Player) {
        return;
      }

      const firstEnemyFortress = simulation.fortresses.find(
        (fortress) => fortress.id === slot1Player.fortressId,
      );
      const secondEnemyFortress = simulation.fortresses.find(
        (fortress) => fortress.id === slot3Player.fortressId,
      );
      expect(firstEnemyFortress).toBeDefined();
      expect(secondEnemyFortress).toBeDefined();
      if (!firstEnemyFortress || !secondEnemyFortress) {
        return;
      }

      firstEnemyFortress.king.hp = 15;
      const slot0Turret = simulation.getAvailableTurretsForSlot(0)[0];
      const strikeFirstEnemy = simulation.submitCommand({
        kind: 'shot',
        actorSlot: 0,
        weaponId: 'orbital_sunbeam',
        turretId: slot0Turret.id,
        angleDeg: 55,
        power: 0.75,
        targetX: firstEnemyFortress.king.x,
        targetY: firstEnemyFortress.king.y,
      });
      expect(strikeFirstEnemy.accepted).toBe(true);
      simulation.runUntilIdle();

      expect(firstEnemyFortress.king.isAlive).toBe(false);
      expect(slot1Player.isEliminated).toBe(true);
      expect(secondEnemyFortress.king.isAlive).toBe(true);
      expect(simulation.phase).toBe('aim');
      expect(simulation.winnerTeam).toBeNull();
      expect(simulation.activeSlotIndex).toBe(1);

      const rejectedEliminatedShot = simulation.submitCommand({
        kind: 'shot',
        actorSlot: 1,
        weaponId: 'iron_cannonball',
        turretId: firstEnemyFortress.turrets[0].id,
        angleDeg: 45,
        power: 0.6,
      });
      expect(rejectedEliminatedShot.accepted).toBe(false);

      secondEnemyFortress.king.hp = 80;
      secondEnemyFortress.blocks[0].hp = 20;
      const allyBlockHpBeforeDrone = secondEnemyFortress.blocks[0].hp;

      const droneResult = simulation.submitCommand({
        kind: 'support_drone',
        actorSlot: 1,
        targetFortressId: secondEnemyFortress.id,
        mode: 'repair',
      });
      expect(droneResult.accepted).toBe(true);
      simulation.runUntilIdle();

      expect(secondEnemyFortress.king.hp).toBeGreaterThan(80);
      expect(secondEnemyFortress.blocks[0].hp).toBeGreaterThan(allyBlockHpBeforeDrone);
      expect(simulation.phase).toBe('aim');
      expect(simulation.winnerTeam).toBeNull();
      expect(simulation.activeSlotIndex).toBe(2);

      secondEnemyFortress.king.hp = 15;
      const slot2Turret = simulation.getAvailableTurretsForSlot(2)[0];
      const strikeSecondEnemy = simulation.submitCommand({
        kind: 'shot',
        actorSlot: 2,
        weaponId: 'orbital_sunbeam',
        turretId: slot2Turret.id,
        angleDeg: 55,
        power: 0.75,
        targetX: secondEnemyFortress.king.x,
        targetY: secondEnemyFortress.king.y,
      });
      expect(strikeSecondEnemy.accepted).toBe(true);
      simulation.runUntilIdle();

      expect(secondEnemyFortress.king.isAlive).toBe(false);
      expect(slot3Player.isEliminated).toBe(true);
      expect(simulation.phase).toBe('victory');
      expect(simulation.winnerTeam).toBe(0);
      assertSimulationStateFinite(simulation);
    });
  }
});

describe('Bastion Engine — Network Replay Determinism', () => {
  it('produces the exact same getStateDigest after replaying a multi-turn match including shots, AI turns, and a 5-round build phase', () => {
    const matchConfig = createSandboxMatchConfig({
      mode: 'bot_1v1',
      topology: 'two_citadels',
      arrangement: 'echelon',
      biomeId: 'clockwork_valley',
      seed: 987654,
      botDifficulty: 'squire',
      worldRules: ['variable_wind'],
      buildIntervalRounds: 5,
      startingGold: 220,
    });

    const primarySimulation = new BastionSimulation(matchConfig);
    const scriptedPlayerWeapons: readonly WeaponId[] = [
      'iron_cannonball',
      'grapeshot_fan',
      'smoke_curtain',
      'heavy_mortar',
      'ricochet_disc',
      'cluster_grenade',
    ];

    let buildCommitCount = 0;
    let safetyIteration = 0;

    while (primarySimulation.phase !== 'victory' && primarySimulation.roundNumber < 7 && safetyIteration < 40) {
      safetyIteration += 1;

      if (primarySimulation.phase === 'build') {
        const builderSlot = primarySimulation.activeSlotIndex;
        let buildCommand: BuildCommitCommand;
        if (builderSlot === 0) {
          const fortress = primarySimulation.fortresses[0];
          const validCell = findValidFortificationCell(fortress);
          buildCommand = {
            kind: 'build_commit',
            actorSlot: 0,
            placements: [
              {
                gx: validCell.gx,
                gy: validCell.gy,
                action: 'place',
                fortificationId: 'stone_wall',
              },
            ],
          };
        } else {
          buildCommand = computeAiBuildCommand(primarySimulation, builderSlot);
        }

        const buildResult = primarySimulation.submitCommand(buildCommand);
        expect(buildResult.accepted).toBe(true);
        primarySimulation.runUntilIdle();
        buildCommitCount += 1;
        continue;
      }

      const activeSlot = primarySimulation.activeSlotIndex;
      if (activeSlot === 0) {
        const chosenWeapon = scriptedPlayerWeapons[(primarySimulation.roundNumber - 1) % scriptedPlayerWeapons.length];
        const effectiveWeapon = primarySimulation.canFireWeapon(0, chosenWeapon) ? chosenWeapon : 'iron_cannonball';
        const turret = primarySimulation.getAvailableTurretsForSlot(0)[0];
        const shotResult = primarySimulation.submitCommand({
          kind: 'shot',
          actorSlot: 0,
          weaponId: effectiveWeapon,
          turretId: turret.id,
          angleDeg: 58,
          power: 0.42,
        });
        expect(shotResult.accepted).toBe(true);
        primarySimulation.runUntilIdle();
      } else {
        const aiTurnCommand = computeAiTurnCommand(primarySimulation, activeSlot);
        const aiResult = primarySimulation.submitCommand(aiTurnCommand);
        expect(aiResult.accepted).toBe(true);
        primarySimulation.runUntilIdle();
      }
    }

    expect(buildCommitCount).toBe(2);
    expect(primarySimulation.roundNumber).toBe(7);
    expect(primarySimulation.commandLog.length).toBeGreaterThanOrEqual(14);
    expect(primarySimulation.commandLog.some((command) => command.kind === 'shot')).toBe(true);
    expect(primarySimulation.commandLog.some((command) => command.kind === 'build_commit')).toBe(true);

    const expectedDigest = primarySimulation.getStateDigest();
    const expectedHudSnapshot = primarySimulation.getHudSnapshot();
    const serializedCommandLog: TurnCommand[] = JSON.parse(JSON.stringify(primarySimulation.commandLog));

    const replaySimulation = new BastionSimulation(matchConfig);
    replaySimulation.replayCommandsHeadless(serializedCommandLog);

    expect(replaySimulation.getStateDigest()).toBe(expectedDigest);
    expect(replaySimulation.getHudSnapshot()).toEqual(expectedHudSnapshot);
    expect(replaySimulation.roundNumber).toBe(primarySimulation.roundNumber);
    expect(replaySimulation.phase).toBe(primarySimulation.phase);
    expect(replaySimulation.wind).toBe(primarySimulation.wind);
    expect(replaySimulation.terrain.waterLevelY).toBe(primarySimulation.terrain.waterLevelY);
    assertSimulationStateFinite(replaySimulation);
  });
});

describe('Bastion Engine — Audit Regression Suite', () => {
  it('reverses boomerang_axe opposite to its actual launch horizontal direction even when shooting backward in 2v2 crossfire', () => {
    const matchConfig = createSandboxMatchConfig({
      mode: 'pvp_2v2',
      topology: 'four_bastions',
      arrangement: 'crossfire',
      seed: 8801,
      worldRules: [],
    });
    const simulation = new BastionSimulation(matchConfig);
    simulation.mechanisms = [];
    simulation.bonuses = [];

    for (let turnIndex = 0; turnIndex < 2; turnIndex += 1) {
      const slot = simulation.activeSlotIndex;
      simulation.submitCommand(createOutOfBoundsShotCommand(simulation, slot));
      simulation.runUntilIdle();
    }

    expect(simulation.activeSlotIndex).toBe(2);
    const slot2Turret = simulation.getAvailableTurretsForSlot(2)[0];
    expect(slot2Turret.facingDir).toBe(1);

    const previewPoints = simulation.previewTrajectory(
      slot2Turret,
      'boomerang_axe',
      132,
      0.85,
      true,
    );
    expect(previewPoints.length).toBeGreaterThan(25);

    const submission = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 2,
      weaponId: 'boomerang_axe',
      turretId: slot2Turret.id,
      angleDeg: 132,
      power: 0.85,
    });
    expect(submission.accepted).toBe(true);
    expect(simulation.projectiles).toHaveLength(1);
    const launchedProjectile = simulation.projectiles[0];
    expect(launchedProjectile.vx).toBeLessThan(0);
    expect(launchedProjectile.launchHorizontalDir).toBe(-1);

    let minimumVxBeforeTurn = launchedProjectile.vx;
    let vxAfterTurn = launchedProjectile.vx;
    let didObserveTurn = false;

    for (let tick = 0; tick < 140 && simulation.phase === 'firing'; tick += 1) {
      simulation.stepFixed();
      const activeBoomerang = simulation.projectiles[0];
      if (!activeBoomerang || !activeBoomerang.alive) {
        break;
      }
      if (!activeBoomerang.boomerangTurned) {
        minimumVxBeforeTurn = Math.min(minimumVxBeforeTurn, activeBoomerang.vx);
      } else {
        didObserveTurn = true;
        vxAfterTurn = activeBoomerang.vx;
      }
    }

    expect(didObserveTurn).toBe(true);
    expect(vxAfterTurn).toBeGreaterThan(minimumVxBeforeTurn + 120);

    const previewMinX = Math.min(...previewPoints.map((point) => point.x));
    const previewEndX = previewPoints[previewPoints.length - 1].x;
    expect(previewEndX).toBeGreaterThan(previewMinX + 20);

    simulation.runUntilIdle();
    assertSimulationStateFinite(simulation);
  });

  it('spawns all mechanisms, portal exits, and bonuses clear of solid terrain and fortress footprints across 100 campaign levels and crossfire seeds', () => {
    for (let levelNumber = 1; levelNumber <= BASTION_CAMPAIGN_LEVELS; levelNumber += 1) {
      const simulation = new BastionSimulation(createCampaignMatchSetup(levelNumber));
      for (const mechanism of simulation.mechanisms) {
        expect(simulation.terrain.isSolid(mechanism.baseX, mechanism.baseY)).toBe(false);
        if (mechanism.linkedX !== undefined && mechanism.linkedY !== undefined) {
          expect(simulation.terrain.isSolid(mechanism.linkedX, mechanism.linkedY)).toBe(false);
        }
        for (const fortress of simulation.fortresses) {
          const fortressLeft = fortress.originX;
          const fortressRight = fortress.originX + fortress.gridCols * fortress.cellSize;
          const overlapsFortressX = mechanism.baseX >= fortressLeft && mechanism.baseX <= fortressRight;
          expect(overlapsFortressX).toBe(false);
        }
      }
    }

    for (let seedOffset = 0; seedOffset < 16; seedOffset += 1) {
      const crossfireSim = new BastionSimulation(
        createSandboxMatchConfig({
          mode: 'pvp_2v2',
          topology: 'four_bastions',
          arrangement: 'crossfire',
          biomeId: ALL_BIOME_IDS[seedOffset % ALL_BIOME_IDS.length],
          seed: 9100 + seedOffset,
        }),
      );
      for (const mechanism of crossfireSim.mechanisms) {
        expect(crossfireSim.terrain.isSolid(mechanism.baseX, mechanism.baseY)).toBe(false);
        for (const fortress of crossfireSim.fortresses) {
          const fortressLeft = fortress.originX - 20;
          const fortressRight = fortress.originX + fortress.gridCols * fortress.cellSize + 20;
          expect(mechanism.baseX >= fortressLeft && mechanism.baseX <= fortressRight).toBe(false);
          if (mechanism.linkedX !== undefined) {
            expect(mechanism.linkedX >= fortressLeft && mechanism.linkedX <= fortressRight).toBe(false);
          }
        }
      }
      for (const bonus of crossfireSim.bonuses) {
        for (const fortress of crossfireSim.fortresses) {
          const fortressLeft = fortress.originX - 10;
          const fortressRight = fortress.originX + fortress.gridCols * fortress.cellSize + 10;
          expect(bonus.x >= fortressLeft && bonus.x <= fortressRight).toBe(false);
        }
      }
    }
  });

  it('supports vertical pending block stacking, rejects duplicate cell placements, applies allyRepairFortressId, and resolves out-of-order multiplayer build_commit', () => {
    const matchConfig = createSandboxMatchConfig({
      mode: 'pvp_2v2',
      topology: 'four_bastions',
      arrangement: 'echelon',
      seed: 8820,
      worldRules: [],
      buildIntervalRounds: 1,
      startingGold: 300,
    });
    const simulation = new BastionSimulation(matchConfig);
    playHarmlessRound(simulation);
    expect(simulation.phase).toBe('build');

    const slot0Player = simulation.players.find((player) => player.slotIndex === 0)!;
    const slot2Player = simulation.players.find((player) => player.slotIndex === 2)!;
    const slot0Fortress = simulation.fortresses.find((fortress) => fortress.id === slot0Player.fortressId)!;
    const slot2Fortress = simulation.fortresses.find((fortress) => fortress.id === slot2Player.fortressId)!;

    slot2Fortress.king.hp = 80;
    slot2Fortress.blocks[0].hp = 20;
    const allyBlockHpBefore = slot2Fortress.blocks[0].hp;

    let baseCell: { gx: number; gy: number } | null = null;
    for (let gy = slot0Fortress.gridRows - 1; gy >= 2; gy -= 1) {
      for (let gx = 0; gx < slot0Fortress.gridCols; gx += 1) {
        const hasBlockAbove = slot0Fortress.blocks.some(
          (block) => block.hp > 0 && block.gx === gx && block.gy === gy - 1,
        );
        if (canPlaceFortification(slot0Fortress, gx, gy) && !hasBlockAbove) {
          baseCell = { gx, gy };
          break;
        }
      }
      if (baseCell) {
        break;
      }
    }
    expect(baseCell).not.toBeNull();
    if (!baseCell) {
      return;
    }

    expect(simulation.submitCommand({ kind: 'build_commit', actorSlot: 3, placements: [] }).accepted).toBe(true);
    expect(simulation.phase).toBe('build');
    expect(simulation.submitCommand({ kind: 'build_commit', actorSlot: 1, placements: [] }).accepted).toBe(true);
    expect(simulation.phase).toBe('build');

    const duplicateCommitSlot1 = simulation.submitCommand({
      kind: 'build_commit',
      actorSlot: 1,
      placements: [],
    });
    expect(duplicateCommitSlot1.accepted).toBe(false);

    const goldBeforeSlot0 = slot0Player.gold;
    const woodCost = getFortificationSpec('wood_wall').goldCost;
    const stoneCost = getFortificationSpec('stone_wall').goldCost;

    const slot0Commit = simulation.submitCommand({
      kind: 'build_commit',
      actorSlot: 0,
      placements: [
        { gx: baseCell.gx, gy: baseCell.gy, action: 'place', fortificationId: 'wood_wall' },
        { gx: baseCell.gx, gy: baseCell.gy, action: 'place', fortificationId: 'iron_plate' },
        { gx: baseCell.gx, gy: baseCell.gy - 1, action: 'place', fortificationId: 'stone_wall' },
      ],
      allyRepairFortressId: slot2Fortress.id,
    });
    expect(slot0Commit.accepted).toBe(true);
    expect(simulation.phase).toBe('build');

    expect(slot0Player.gold).toBe(
      goldBeforeSlot0 - woodCost - stoneCost - ALLY_SUPPLY_DROP_GOLD_COST,
    );
    expect(
      slot0Fortress.blocks.some(
        (block) => block.gx === baseCell.gx && block.gy === baseCell.gy && block.fortificationId === 'wood_wall',
      ),
    ).toBe(true);
    expect(
      slot0Fortress.blocks.some(
        (block) => block.gx === baseCell.gx && block.gy === baseCell.gy - 1 && block.fortificationId === 'stone_wall',
      ),
    ).toBe(true);
    expect(slot2Fortress.king.hp).toBe(102);
    expect(slot2Fortress.blocks[0].hp).toBeGreaterThan(allyBlockHpBefore);

    expect(simulation.submitCommand({ kind: 'build_commit', actorSlot: 2, placements: [] }).accepted).toBe(true);
    expect(simulation.phase).toBe('aim');
    expect(simulation.roundNumber).toBe(2);
    assertSimulationStateFinite(simulation);
  });

  it('prevents neutral meteor_shower projectiles from collecting aerial bonus pickups for slot 0', () => {
    const matchConfig = createSandboxMatchConfig({
      seed: 8835,
      worldRules: ['meteor_shower'],
      buildIntervalRounds: 5,
    });
    const simulation = new BastionSimulation(matchConfig);

    const slot0Shot = createOutOfBoundsShotCommand(simulation, 0);
    expect(simulation.submitCommand(slot0Shot).accepted).toBe(true);
    simulation.runUntilIdle();

    const slot1Shot = createOutOfBoundsShotCommand(simulation, 1);
    expect(simulation.submitCommand(slot1Shot).accepted).toBe(true);
    for (let tick = 0; tick < 1800 && simulation.roundNumber < 2; tick += 1) {
      simulation.stepFixed();
    }

    expect(simulation.roundNumber).toBe(2);
    const slot0Before = simulation.players[0];
    const goldBefore = slot0Before.gold;

    simulation.bonuses = simulation.projectiles.map((meteorProjectile, index) => ({
      instanceId: 99000 + index,
      id: 'gold_chest',
      x: meteorProjectile.x,
      y: meteorProjectile.y + 40,
      baseY: meteorProjectile.y + 40,
      radius: 36,
      bobPhase: 0,
      collected: false,
    }));
    expect(simulation.projectiles.length).toBeGreaterThan(0);
    expect(simulation.projectiles.every((projectile) => projectile.ownerSlot === -1)).toBe(true);

    simulation.runUntilIdle();

    expect(simulation.bonuses.every((bonus) => !bonus.collected)).toBe(true);
    expect(simulation.players[0].gold).toBe(goldBefore);
    assertSimulationStateFinite(simulation);
  });

  it('verifies resonator_bell sonic shockwave detonates armed surface mines and harpoon_hook disables mechanisms', () => {
    const simulation = new BastionSimulation(createSandboxMatchConfig({ seed: 8845, worldRules: [] }));
    const turret = simulation.getAvailableTurretsForSlot(0)[0];
    const bellMechanism = createMechanismInstance(97001, 'resonator_bell', turret.x + 130, turret.y + 2);
    simulation.mechanisms = [bellMechanism];
    simulation.mines = [
      {
        id: 97002,
        ownerTeam: 1,
        x: bellMechanism.x + 80,
        y: bellMechanism.y + 20,
        vx: 0,
        vy: 0,
        radius: 7,
        damage: 40,
        craterRadius: 30,
        roundsUntilDetonate: null,
        isUnderground: false,
        armed: true,
        alive: true,
      },
    ];

    const bellShot = simulation.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'iron_cannonball',
      turretId: turret.id,
      angleDeg: 0,
      power: 1,
    });
    expect(bellShot.accepted).toBe(true);
    simulation.runUntilIdle();
    expect(simulation.mines).toHaveLength(0);

    const harpoonSim = new BastionSimulation(createSandboxMatchConfig({ seed: 8846, worldRules: [] }));
    const harpoonTurret = harpoonSim.getAvailableTurretsForSlot(0)[0];
    const shieldWall = createMechanismInstance(97003, 'moving_shield_wall', harpoonTurret.x + 150, harpoonTurret.y);
    harpoonSim.mechanisms = [shieldWall];

    const harpoonShot = harpoonSim.submitCommand({
      kind: 'shot',
      actorSlot: 0,
      weaponId: 'harpoon_hook',
      turretId: harpoonTurret.id,
      angleDeg: 2,
      power: 1,
    });
    expect(harpoonShot.accepted).toBe(true);
    harpoonSim.runUntilIdle();
    expect(shieldWall.disabledRounds).toBeGreaterThanOrEqual(1);
    assertSimulationStateFinite(harpoonSim);
  });
});
