import { describe, expect, it } from 'vitest';
import { buildBotFirePayload, planBotTurn } from '../ai';
import { DONBASS_MAPS } from '../maps';
import { WormsSimulation, type SimulationInputState } from '../simulation';
import { DestructibleTerrain } from '../terrain';
import {
  BASE_WATER_Y,
  FIGHTER_RADIUS,
  type TeamParticipantConfig,
  type WormsBattleConfig,
} from '../types';

const IDLE_INPUT: SimulationInputState = {
  moveLeft: false,
  moveRight: false,
  aimUp: false,
  aimDown: false,
  jetUp: false,
  jetLeft: false,
  jetRight: false,
};

function createTestConfig(overrides: Partial<WormsBattleConfig> = {}): WormsBattleConfig {
  const defaultParticipants: TeamParticipantConfig[] = [
    {
      slotIndex: 0,
      teamIndex: 0,
      name: 'IT-Отдел ДСК',
      playerName: 'Игрок 1',
      isBot: false,
      botDifficulty: 'middle',
    },
    {
      slotIndex: 1,
      teamIndex: 1,
      name: 'Серверная ДНР',
      playerName: 'Игрок 2',
      isBot: false,
      botDifficulty: 'middle',
    },
  ];

  return {
    mapId: 'donetsk_city',
    schemeId: 'classic',
    seed: 123456,
    participants: defaultParticipants,
    isOnline: false,
    localSlotIndex: null,
    isOnlineHost: true,
    ...overrides,
  };
}

describe('Donbass Worms Engine', () => {
  it('builds all 6 DNR maps with valid walkable spawn positions', () => {
    for (const mapSpec of DONBASS_MAPS) {
      const terrain = new DestructibleTerrain();
      terrain.buildProceduralFallback(mapSpec.id, 777);
      const spawns = terrain.findSpawnPositions(8, 777);
      expect(spawns).toHaveLength(8);
      for (const spawn of spawns) {
        expect(spawn.x).toBeGreaterThanOrEqual(100);
        expect(spawn.x).toBeLessThanOrEqual(1500);
        expect(spawn.y).toBeLessThan(BASE_WATER_Y);
      }
    }
  });

  it('carves destructible craters, places steel girders, and replays terrain operations', () => {
    const terrainA = new DestructibleTerrain();
    terrainA.buildProceduralFallback('makeyevka', 42);
    const surfaceY = terrainA.findSurfaceY(800);
    expect(surfaceY).not.toBeNull();
    const targetY = (surfaceY ?? 520) + 18;
    expect(terrainA.isSolid(800, targetY)).toBe(true);

    terrainA.carveCrater(800, targetY, 32);
    expect(terrainA.isSolid(800, targetY)).toBe(false);

    terrainA.placeGirder(800, 300, 96, 16, 0);
    expect(terrainA.isSolid(800, 300)).toBe(true);

    const terrainB = new DestructibleTerrain();
    terrainB.buildProceduralFallback('makeyevka', 42);
    terrainB.applyOperations([
      { kind: 'crater', x: 800, y: targetY, radius: 32 },
      { kind: 'girder', x: 800, y: 300, width: 96, height: 16, angleRad: 0 },
    ]);
    expect(terrainB.isSolid(800, targetY)).toBe(false);
    expect(terrainB.isSolid(800, 300)).toBe(true);
  });

  it('fires bazooka, damages nearby enemies, and advances turns cleanly', () => {
    const sim = new WormsSimulation(createTestConfig({ mapId: 'donbass_arena', seed: 9001 }));
    const shooter = sim.getActiveUnit();
    expect(shooter).not.toBeNull();
    const enemy = sim.fighters.find((unit) => unit.teamIndex === 1 && unit.isAlive);
    expect(enemy).not.toBeNull();

    if (shooter && enemy) {
      enemy.x = shooter.x + 70;
      enemy.y = shooter.y;
      shooter.facing = 1;
      shooter.aimAngleRad = 0;

      const initialEnemyHp = enemy.hp;
      const firePayload = sim.buildCurrentFirePayload(0.5);
      expect(firePayload).not.toBeNull();
      if (firePayload) {
        expect(sim.executeFireEvent(firePayload)).toBe(true);
      }

      for (let step = 0; step < 360; step += 1) {
        sim.step(0.025, IDLE_INPUT);
        if (sim.turnNumber > 1) {
          break;
        }
      }

      expect(enemy.hp).toBeLessThan(initialEnemyHp);
      expect(sim.allTerrainOps.length).toBeGreaterThan(0);
      expect(sim.turnNumber).toBe(2);
      expect(sim.activeSlot).toBe(1);
    }
  });

  it('supports 4-player rooms, online snapshot restore, and live sync frames', () => {
    const fourPlayers: TeamParticipantConfig[] = [0, 1, 2, 3].map((idx) => ({
      slotIndex: idx,
      teamIndex: idx,
      name: `Команда ${idx + 1}`,
      playerName: `Игрок ${idx + 1}`,
      isBot: false,
      botDifficulty: 'middle',
    }));
    const hostSim = new WormsSimulation(
      createTestConfig({
        mapId: 'mariupol',
        participants: fourPlayers,
        isOnline: true,
        localSlotIndex: 0,
        isOnlineHost: true,
      }),
    );
    const guestSim = new WormsSimulation(
      createTestConfig({
        mapId: 'mariupol',
        participants: fourPlayers,
        isOnline: true,
        localSlotIndex: 1,
        isOnlineHost: false,
      }),
    );

    const activeUnit = hostSim.getActiveUnit();
    expect(activeUnit).not.toBeNull();
    if (activeUnit) {
      activeUnit.x += 14;
      activeUnit.aimAngleRad = -0.7;
      const liveFrame = hostSim.exportLiveSyncFrame();
      expect(liveFrame).not.toBeNull();
      if (liveFrame) {
        guestSim.applyLiveSyncFrame(liveFrame);
        const mirrored = guestSim.fighters.find((unit) => unit.id === activeUnit.id);
        expect(mirrored?.x).toBeCloseTo(activeUnit.x, 0);
        expect(mirrored?.aimAngleRad).toBeCloseTo(-0.7, 2);
      }

      hostSim.selectWeapon('girder');
      hostSim.setTargetPoint(activeUnit.x + 40, activeUnit.y - 45);
      const fire = hostSim.buildCurrentFirePayload(0.8);
      expect(fire).not.toBeNull();
      if (fire) {
        hostSim.executeFireEvent(fire);
      }
      const snapshot = hostSim.exportSnapshot();
      guestSim.restoreFromSnapshot(snapshot, hostSim.allTerrainOps);
      expect(guestSim.allTerrainOps.length).toBe(hostSim.allTerrainOps.length);
      expect(guestSim.terrain.isSolid(Math.round(activeUnit.x + 40), Math.round(activeUnit.y - 45))).toBe(true);
    }
  });

  it('plans and builds valid AI bot attacks across difficulties', () => {
    const sim = new WormsSimulation(createTestConfig({ mapId: 'saur_mogila', seed: 31337 }));
    const plan = planBotTurn(sim, 'senior', 31337);
    expect(plan).not.toBeNull();
    if (plan) {
      const payload = buildBotFirePayload(sim, plan);
      expect(payload).not.toBeNull();
      expect(payload?.weaponId).toBe(plan.weaponId);
      if (payload) {
        expect(sim.executeFireEvent(payload)).toBe(true);
      }
    }
  });

  it('triggers victory when only one team survives after drowning', () => {
    const sim = new WormsSimulation(createTestConfig({ mapId: 'gorlovka', seed: 555 }));
    for (const unit of sim.fighters) {
      if (unit.teamIndex === 1) {
        unit.y = BASE_WATER_Y + 20;
        unit.isGrounded = false;
      }
    }
    const skipPayload = sim.buildCurrentFirePayload(0.5);
    if (skipPayload) {
      sim.selectWeapon('skip_turn');
      const skip = sim.buildCurrentFirePayload(0.5);
      if (skip) {
        sim.executeFireEvent(skip);
      }
    }

    for (let step = 0; step < 260; step += 1) {
      sim.step(0.03, IDLE_INPUT);
      if (sim.turnPhase === 'finished') {
        break;
      }
    }

    expect(sim.turnPhase).toBe('finished');
    expect(sim.winnerTeam).toBe(0);
  });

  it('performs a backflip and lands safely without taking fall damage', () => {
    const sim = new WormsSimulation(createTestConfig({ mapId: 'donetsk_city', seed: 7070 }));
    const activeUnit = sim.getActiveUnit();
    expect(activeUnit).not.toBeNull();
    if (!activeUnit) {
      return;
    }

    sim.terrain.carveCrater(800, 360, 170);
    sim.terrain.placeGirder(800, 460, 300, 24, 0);
    activeUnit.x = 820;
    activeUnit.y = 460 - 12 - FIGHTER_RADIUS;
    activeUnit.vx = 0;
    activeUnit.vy = 0;
    activeUnit.facing = 1;
    activeUnit.isGrounded = true;
    activeUnit.fallStartY = activeUnit.y;
    const initialHp = activeUnit.hp;

    sim.backflip();
    expect(activeUnit.isGrounded).toBe(false);
    expect(activeUnit.vx).toBeLessThan(0);
    expect(activeUnit.vy).toBeLessThan(0);

    for (let step = 0; step < 140; step += 1) {
      sim.step(0.02, IDLE_INPUT);
      if (activeUnit.isGrounded) {
        break;
      }
    }

    expect(activeUnit.isGrounded).toBe(true);
    expect(activeUnit.isAlive).toBe(true);
    expect(activeUnit.hp).toBe(initialHp);
    expect(activeUnit.x).toBeLessThan(820);
  });

  it('rejects invalid teleport targets and preserves teleport ammo', () => {
    const sim = new WormsSimulation(createTestConfig({ mapId: 'makeyevka', seed: 8080 }));
    sim.roundNumber = 4;
    const activeUnit = sim.getActiveUnit();
    expect(activeUnit).not.toBeNull();
    if (!activeUnit) {
      return;
    }

    sim.ammoByTeam[activeUnit.teamIndex].teleport = 2;
    expect(sim.selectWeapon('teleport')).toBe(true);
    const initialX = activeUnit.x;
    const initialY = activeUnit.y;

    sim.terrain.placeGirder(800, 420, 96, 24, 0);
    expect(sim.terrain.isSolid(800, 420)).toBe(true);

    sim.setTargetPoint(800, 420);
    const buriedPayload = sim.buildCurrentFirePayload(0.5);
    expect(buriedPayload).not.toBeNull();
    if (buriedPayload) {
      expect(sim.executeFireEvent(buriedPayload)).toBe(false);
      expect(
        sim.executeFireEvent({
          ...buriedPayload,
          targetX: 800,
          targetY: BASE_WATER_Y + 25,
        }),
      ).toBe(false);
    }

    expect(sim.ammoByTeam[activeUnit.teamIndex].teleport).toBe(2);
    expect(activeUnit.x).toBe(initialX);
    expect(activeUnit.y).toBe(initialY);
    expect(sim.turnNumber).toBe(1);
  });

  it('prevents AI from firing point-blank explosives that would cause self-destruction', () => {
    const sim = new WormsSimulation(createTestConfig({ mapId: 'donbass_arena', seed: 9911 }));
    sim.roundNumber = 4;
    const shooter = sim.getActiveUnit();
    const enemy = sim.fighters.find((unit) => unit.teamIndex !== shooter?.teamIndex && unit.isAlive);
    expect(shooter).not.toBeNull();
    expect(enemy).not.toBeNull();
    if (!shooter || !enemy) {
      return;
    }

    sim.terrain.carveCrater(800, 360, 180);
    sim.terrain.placeGirder(800, 460, 320, 24, 0);
    for (const fighter of sim.fighters) {
      if (fighter.id !== shooter.id && fighter.id !== enemy.id) {
        fighter.isAlive = false;
        fighter.hp = 0;
      }
    }

    shooter.x = 785;
    shooter.y = 460 - 12 - FIGHTER_RADIUS;
    shooter.isGrounded = true;
    shooter.hp = 100;

    enemy.x = 813;
    enemy.y = shooter.y;
    enemy.isGrounded = true;
    enemy.hp = 100;

    const shooterAmmo = sim.ammoByTeam[shooter.teamIndex];
    shooterAmmo.holy_grenade = 2;
    shooterAmmo.banana_bomb = 2;
    shooterAmmo.dynamite = 2;
    shooterAmmo.homing_missile = 2;

    const meleePlan = planBotTurn(sim, 'senior', 9911);
    expect(meleePlan).not.toBeNull();
    expect(['baseball_bat', 'fire_punch']).toContain(meleePlan?.weaponId);

    if (meleePlan) {
      const payload = buildBotFirePayload(sim, meleePlan);
      expect(payload).not.toBeNull();
      if (payload) {
        expect(sim.executeFireEvent(payload)).toBe(true);
      }
    }

    for (let step = 0; step < 240; step += 1) {
      sim.step(0.025, IDLE_INPUT);
      if (sim.turnNumber > 1) {
        break;
      }
    }

    expect(shooter.hp).toBe(100);
    expect(enemy.hp).toBeLessThan(100);

    const noMeleeSim = new WormsSimulation(createTestConfig({ mapId: 'donbass_arena', seed: 9912 }));
    const trappedShooter = noMeleeSim.getActiveUnit();
    const adjacentEnemy = noMeleeSim.fighters.find(
      (unit) => unit.teamIndex !== trappedShooter?.teamIndex && unit.isAlive,
    );
    if (trappedShooter && adjacentEnemy) {
      for (const fighter of noMeleeSim.fighters) {
        if (fighter.id !== trappedShooter.id && fighter.id !== adjacentEnemy.id) {
          fighter.isAlive = false;
          fighter.hp = 0;
        }
      }
      trappedShooter.x = 800;
      trappedShooter.y = 430;
      adjacentEnemy.x = 822;
      adjacentEnemy.y = 430;
      noMeleeSim.ammoByTeam[trappedShooter.teamIndex].baseball_bat = 0;
      noMeleeSim.ammoByTeam[trappedShooter.teamIndex].fire_punch = 0;

      const safeFallbackPlan = planBotTurn(noMeleeSim, 'architect', 9912);
      expect(safeFallbackPlan?.weaponId).toBe('skip_turn');
    }
  });
});
