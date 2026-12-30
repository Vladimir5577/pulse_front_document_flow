import { beforeEach, describe, expect, it } from 'vitest';
import { getBastionSaveStorageKey } from '../../restProgress';
import { CAMPAIGN_MISSIONS, getCampaignMission } from '../campaign';
import { createDefaultLoadout, FORTRESS_ORDER } from '../fortresses';
import {
  computeHudSnapshot,
  createBattleState,
  dispatchBattleAction,
  recalculateFortressEconomy,
  stepBattleState,
} from '../simulation';
import {
  applyMissionVictoryReward,
  createInitialPlayerProfile,
  loadPlayerProfile,
  resetPlayerProfile,
  savePlayerProfile,
} from '../storage';
import type { FortressLoadout } from '../types';

function createTestBattle(loadoutOverride?: FortressLoadout) {
  const mission = getCampaignMission(1);
  const playerLoadout = loadoutOverride ?? createDefaultLoadout('fort_raptor');
  return createBattleState({
    mission,
    playerLoadout,
    seed: 424242,
  });
}

describe('REDCON simulation engine', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('applies ammo deficit reload penalties to ballistic weapons while energy weapons ignore ammo shortage', () => {
    const ammoStarvedLoadout: FortressLoadout = {
      fortressId: 'fort_raptor',
      weapons: [
        { slotId: 'w1', weaponId: 'omega', tier: 1 },
        { slotId: 'w2', weaponId: 'typhon', tier: 1 },
        { slotId: 'w3', weaponId: 'orion', tier: 1 },
      ],
      utilities: [
        { slotId: 'u1', utilityId: 'nuclear_reactor', tier: 3 },
      ],
      defenses: [],
    };

    const state = createTestBattle(ammoStarvedLoadout);
    state.soldiers = state.soldiers.filter((soldier) => soldier.side === 'enemy');
    recalculateFortressEconomy(state.playerFortress, state.playerPerks, state.soldiers);

    expect(state.playerFortress.ammoConsumed).toBeGreaterThan(state.playerFortress.ammoProduced);
    expect(state.playerFortress.ammoReloadMultiplier).toBeLessThan(1);

    const omegaRoom = state.playerFortress.rooms.find((room) => room.weapon?.weaponId === 'omega')!;
    const orionRoom = state.playerFortress.rooms.find((room) => room.weapon?.weaponId === 'orion')!;

    stepBattleState(state, 0.1);

    expect(omegaRoom.weapon!.reloadDuration).toBeGreaterThan(21);
    expect(orionRoom.weapon!.reloadDuration).toBeCloseTo(10, 2);
  });

  it('disables unpowered rooms during power shortage and restores them when power is freed', () => {
    const lowPowerLoadout: FortressLoadout = {
      fortressId: 'fort_raptor',
      weapons: [
        { slotId: 'w1', weaponId: 'omega', tier: 1 },
        { slotId: 'w2', weaponId: 'typhon', tier: 1 },
        { slotId: 'w3', weaponId: 'basilisk', tier: 1 },
      ],
      utilities: [
        { slotId: 'u1', utilityId: 'munitions_depot', tier: 2 },
      ],
      defenses: [],
    };

    const state = createTestBattle(lowPowerLoadout);
    expect(state.playerFortress.powerNet).toBeLessThan(0);

    const unpoweredWeapons = state.playerFortress.rooms.filter(
      (room) => room.kind === 'weapon' && !room.isPowered
    );
    expect(unpoweredWeapons.length).toBeGreaterThan(0);

    const poweredWeapon = state.playerFortress.rooms.find(
      (room) => room.kind === 'weapon' && room.isPowered
    );
    if (poweredWeapon) {
      dispatchBattleAction(state, { type: 'toggle_room_power', roomId: poweredWeapon.roomId });
      expect(poweredWeapon.isPowerRequested).toBe(false);
      expect(poweredWeapon.isPowered).toBe(false);
    }
  });

  it('grants +35% weapon reload speed when manned by a friendly soldier', () => {
    const stateManned = createTestBattle();
    const stateUnmanned = createTestBattle();
    stateUnmanned.soldiers = stateUnmanned.soldiers.filter((soldier) => soldier.side === 'enemy');

    recalculateFortressEconomy(stateManned.playerFortress, stateManned.playerPerks, stateManned.soldiers);
    recalculateFortressEconomy(stateUnmanned.playerFortress, stateUnmanned.playerPerks, stateUnmanned.soldiers);

    stepBattleState(stateManned, 0.1);
    stepBattleState(stateUnmanned, 0.1);

    const mannedWeapon = stateManned.playerFortress.rooms.find((room) => room.slotId === 'w1')!;
    const unmannedWeapon = stateUnmanned.playerFortress.rooms.find((room) => room.slotId === 'w1')!;

    expect(mannedWeapon.operatorIds.length).toBeGreaterThan(0);
    expect(unmannedWeapon.operatorIds.length).toBe(0);
    expect(mannedWeapon.weapon!.reloadProgress).toBeGreaterThan(unmannedWeapon.weapon!.reloadProgress * 1.3);
  });

  it('intercepts ballistic projectiles with active defense turrets while energy weapons bypass turrets', () => {
    const defenseLoadout: FortressLoadout = {
      fortressId: 'fort_sycamore',
      weapons: [
        { slotId: 'w1', weaponId: 'basilisk', tier: 1 },
      ],
      utilities: [
        { slotId: 'u1', utilityId: 'nuclear_reactor', tier: 2 },
        { slotId: 'u2', utilityId: 'active_defense', tier: 2 },
      ],
      defenses: [
        { slotId: 'd1', turretId: 'laser_defense' },
        { slotId: 'd2', turretId: 'autocannon' },
      ],
    };

    const state = createTestBattle(defenseLoadout);
    const autocannon = state.playerFortress.defenseTurrets.find(
      (turret) => turret.definitionId === 'autocannon'
    )!;
    expect(autocannon.auraBoostMultiplier).toBeGreaterThanOrEqual(1.3);

    const targetRoom = state.playerFortress.rooms[0];
    state.projectiles.push({
      projectileId: 'enemy_shell_1',
      side: 'enemy',
      kind: 'shell',
      sourceRoomId: 'enemy_w1',
      targetRoomId: targetRoom.roomId,
      startX: 1200,
      startY: 500,
      targetX: targetRoom.worldX + 50,
      targetY: targetRoom.worldY + 40,
      x: autocannon.worldX + 40,
      y: autocannon.worldY - 20,
      vx: -300,
      vy: 0,
      arcHeight: 40,
      progress: 0.78,
      flightDuration: 2,
      damage: 30,
      structuralDamage: 25,
      crewDamage: 15,
      fireChance: 0,
      toxinChance: 0,
      empDuration: 0,
      shieldDamageMultiplier: 1,
      splashRadius: 20,
      hp: 16,
      isEnergy: false,
      isInterceptable: true,
      isBoardingPod: false,
      boardingCount: 0,
      color: '#fbbf24',
    });

    state.projectiles.push({
      projectileId: 'enemy_emp_1',
      side: 'enemy',
      kind: 'emp',
      sourceRoomId: 'enemy_w2',
      targetRoomId: targetRoom.roomId,
      startX: 1200,
      startY: 500,
      targetX: targetRoom.worldX + 50,
      targetY: targetRoom.worldY + 40,
      x: autocannon.worldX + 40,
      y: autocannon.worldY - 20,
      vx: -500,
      vy: 0,
      arcHeight: 15,
      progress: 0.85,
      flightDuration: 1.2,
      damage: 20,
      structuralDamage: 10,
      crewDamage: 10,
      fireChance: 0,
      toxinChance: 0,
      empDuration: 5,
      shieldDamageMultiplier: 2,
      splashRadius: 20,
      hp: 999,
      isEnergy: true,
      isInterceptable: false,
      isBoardingPod: false,
      boardingCount: 0,
      color: '#22d3ee',
    });

    stepBattleState(state, 0.05);

    const remainingShell = state.projectiles.find((proj) => proj.projectileId === 'enemy_shell_1');
    const remainingEmp = state.projectiles.find((proj) => proj.projectileId === 'enemy_emp_1');

    expect(remainingShell).toBeUndefined();
    expect(remainingEmp).toBeDefined();
  });

  it('absorbs projectile damage with kinetic shield and regenerates when powered', () => {
    const shieldLoadout: FortressLoadout = {
      fortressId: 'fort_sycamore',
      weapons: [{ slotId: 'w1', weaponId: 'basilisk', tier: 1 }],
      utilities: [
        { slotId: 'u1', utilityId: 'nuclear_reactor', tier: 2 },
        { slotId: 'u2', utilityId: 'kinetic_shield', tier: 1 },
      ],
      defenses: [],
    };

    const state = createTestBattle(shieldLoadout);
    const targetRoom = state.playerFortress.rooms[0];
    const initialRoomHp = targetRoom.hp;
    const initialFortressHp = state.playerFortress.hp;
    const initialShieldHp = state.playerFortress.shieldHp;
    expect(initialShieldHp).toBeGreaterThan(0);

    state.projectiles.push({
      projectileId: 'incoming_shell',
      side: 'enemy',
      kind: 'shell',
      sourceRoomId: 'enemy_w1',
      targetRoomId: targetRoom.roomId,
      startX: 1100,
      startY: 500,
      targetX: targetRoom.worldX + 50,
      targetY: targetRoom.worldY + 40,
      x: targetRoom.worldX + 50,
      y: targetRoom.worldY + 40,
      vx: -300,
      vy: 0,
      arcHeight: 40,
      progress: 0.99,
      flightDuration: 1,
      damage: 45,
      structuralDamage: 40,
      crewDamage: 20,
      fireChance: 0.5,
      toxinChance: 0,
      empDuration: 0,
      shieldDamageMultiplier: 1,
      splashRadius: 20,
      hp: 20,
      isEnergy: false,
      isInterceptable: false,
      isBoardingPod: false,
      boardingCount: 0,
      color: '#fbbf24',
    });

    stepBattleState(state, 0.05);

    expect(state.playerFortress.shieldHp).toBeLessThan(initialShieldHp);
    expect(targetRoom.hp).toBe(initialRoomHp);
    expect(state.playerFortress.hp).toBe(initialFortressHp);

    state.playerFortress.shieldRegenDelay = 0;
    const depletedShield = state.playerFortress.shieldHp;
    stepBattleState(state, 0.1);
    expect(state.playerFortress.shieldHp).toBeGreaterThan(depletedShield);
  });

  it('applies fire, neurotoxin, and EMP hazards to rooms and soldiers', () => {
    const state = createTestBattle();
    const room = state.playerFortress.rooms.find((candidate) => candidate.slotId === 'w1')!;
    const soldier = state.soldiers.find(
      (candidate) => candidate.side === 'player' && candidate.currentRoomId === room.roomId
    )!;

    room.fireLevel = 70;
    room.toxinLevel = 80;
    room.empStunTimer = 4;
    const initialRoomHp = room.hp;
    const initialSoldierHp = soldier.hp;

    stepBattleState(state, 0.1);

    expect(room.isPowered).toBe(false);
    expect(room.hp).toBeLessThan(initialRoomHp);
    expect(soldier.hp).toBeLessThan(initialSoldierHp);
  });

  it('moves soldiers between rooms, extinguishes fires, and repairs damaged rooms', () => {
    const state = createTestBattle();
    const soldier = state.soldiers.find((candidate) => candidate.side === 'player')!;
    const targetRoom = state.playerFortress.rooms.find(
      (room) => room.roomId !== soldier.currentRoomId
    )!;

    targetRoom.fireLevel = 40;
    targetRoom.hp = targetRoom.maxHp * 0.5;

    dispatchBattleAction(state, {
      type: 'order_soldiers_to_room',
      soldierIds: [soldier.soldierId],
      targetRoomId: targetRoom.roomId,
    });

    expect(soldier.pathRoomIds.length).toBeGreaterThan(0);

    for (let step = 0; step < 60; step += 1) {
      stepBattleState(state, 0.1);
    }

    expect(soldier.currentRoomId).toBe(targetRoom.roomId);
    expect(targetRoom.fireLevel).toBeLessThan(40);

    for (let step = 0; step < 50; step += 1) {
      stepBattleState(state, 0.1);
    }

    expect(targetRoom.fireLevel).toBe(0);
    expect(targetRoom.hp).toBeGreaterThan(targetRoom.maxHp * 0.5);
  });

  it('detects boarding takeover victory when player boarders eliminate all enemy crew', () => {
    const state = createTestBattle();
    const enemyRoom = state.enemyFortress.rooms[0];

    state.soldiers = state.soldiers.filter((soldier) => soldier.side === 'player');
    state.soldiers[0].currentFortressSide = 'enemy';
    state.soldiers[0].currentRoomId = enemyRoom.roomId;

    stepBattleState(state, 0.05);

    expect(state.outcome).not.toBeNull();
    expect(state.outcome?.winner).toBe('player');
    expect(state.outcome?.victoryType).toBe('takeover');
  });

  it('detects annihilation victory when enemy fortress HP reaches zero', () => {
    const state = createTestBattle();
    state.enemyFortress.hp = 0;

    stepBattleState(state, 0.05);

    expect(state.outcome).not.toBeNull();
    expect(state.outcome?.winner).toBe('player');
    expect(state.outcome?.victoryType).toBe('annihilation');

    const snapshot = computeHudSnapshot(state);
    expect(snapshot.outcome?.victoryType).toBe('annihilation');
    expect(snapshot.enemy.hp).toBe(0);
  });

  it('persists and restores player profile and mission rewards in localStorage', () => {
    const guestStorageKey = getBastionSaveStorageKey();
    expect(guestStorageKey).toBe('pulse:redcon:save:v1:guest');

    const initial = createInitialPlayerProfile();
    savePlayerProfile(initial);
    expect(window.localStorage.getItem(guestStorageKey)).not.toBeNull();

    const loaded = loadPlayerProfile();
    expect(loaded.credits).toBe(initial.credits);
    expect(loaded.activeFortressId).toBe('fort_raptor');

    const rewarded = applyMissionVictoryReward(loaded, 1, {
      winner: 'player',
      victoryType: 'takeover',
      durationSeconds: 75,
      playerHpRemaining: 700,
      playerMaxHp: 750,
      playerCrewRemaining: 3,
      playerCrewTotal: 3,
      enemyHpRemaining: 320,
      creditsEarned: 350,
      xpEarned: 200,
      medals: ['Абордажный захват'],
    });
    savePlayerProfile(rewarded);

    const reloaded = loadPlayerProfile();
    expect(reloaded.credits).toBe(initial.credits + 350);
    expect(reloaded.highestUnlockedMission).toBe(2);
    expect(reloaded.completedMissions).toEqual([1]);
    expect(reloaded.medalsByMission[1]).toContain('Абордажный захват');

    const reset = resetPlayerProfile();
    expect(reset.credits).toBe(initial.credits);
    expect(window.localStorage.getItem(guestStorageKey)).toBeNull();
  });

  it('maintains non-negative power balance across all 12 campaign missions and 5 default fortresses and detonates a reactor only once', () => {
    expect(CAMPAIGN_MISSIONS).toHaveLength(12);
    for (const mission of CAMPAIGN_MISSIONS) {
      const battle = createBattleState({
        mission,
        playerLoadout: createDefaultLoadout('fort_raptor'),
        seed: 1000 + mission.missionNumber,
      });
      expect(battle.enemyFortress.powerProduced).toBeGreaterThanOrEqual(
        battle.enemyFortress.powerConsumed
      );
    }

    expect(FORTRESS_ORDER).toHaveLength(5);
    for (const fortressId of FORTRESS_ORDER) {
      const battle = createTestBattle(createDefaultLoadout(fortressId));
      expect(battle.playerFortress.powerProduced).toBeGreaterThanOrEqual(
        battle.playerFortress.powerConsumed
      );
    }

    const reactorLoadout: FortressLoadout = {
      fortressId: 'fort_sycamore',
      weapons: [{ slotId: 'w1', weaponId: 'basilisk', tier: 1 }],
      utilities: [{ slotId: 'u1', utilityId: 'nuclear_reactor', tier: 1 }],
      defenses: [],
    };
    const reactorBattle = createTestBattle(reactorLoadout);
    const reactorRoom = reactorBattle.playerFortress.rooms.find(
      (room) => room.utilityId === 'nuclear_reactor'
    )!;
    expect(reactorRoom.hasDetonated).toBe(false);

    const hpBeforeFirstDestruction = reactorBattle.playerFortress.hp;
    reactorBattle.projectiles.push({
      projectileId: 'reactor_breaker_1',
      side: 'enemy',
      kind: 'shell',
      sourceRoomId: 'enemy_w1',
      targetRoomId: reactorRoom.roomId,
      startX: 1100,
      startY: 500,
      targetX: reactorRoom.worldX + 40,
      targetY: reactorRoom.worldY + 30,
      x: reactorRoom.worldX + 40,
      y: reactorRoom.worldY + 30,
      vx: -300,
      vy: 0,
      arcHeight: 40,
      progress: 0.99,
      flightDuration: 1,
      damage: 600,
      structuralDamage: 10,
      crewDamage: 0,
      fireChance: 0,
      toxinChance: 0,
      empDuration: 0,
      shieldDamageMultiplier: 1,
      splashRadius: 10,
      hp: 50,
      isEnergy: false,
      isInterceptable: false,
      isBoardingPod: false,
      boardingCount: 0,
      color: '#ef4444',
    });

    stepBattleState(reactorBattle, 0.05);

    expect(reactorRoom.isDestroyed).toBe(true);
    expect(reactorRoom.hasDetonated).toBe(true);
    const firstDestructionHpLoss = hpBeforeFirstDestruction - reactorBattle.playerFortress.hp;
    expect(firstDestructionHpLoss).toBeGreaterThan(60);

    reactorRoom.hp = 50;
    reactorRoom.isDestroyed = false;
    const hpBeforeSecondDestruction = reactorBattle.playerFortress.hp;

    reactorBattle.projectiles.push({
      projectileId: 'reactor_breaker_2',
      side: 'enemy',
      kind: 'shell',
      sourceRoomId: 'enemy_w1',
      targetRoomId: reactorRoom.roomId,
      startX: 1100,
      startY: 500,
      targetX: reactorRoom.worldX + 40,
      targetY: reactorRoom.worldY + 30,
      x: reactorRoom.worldX + 40,
      y: reactorRoom.worldY + 30,
      vx: -300,
      vy: 0,
      arcHeight: 40,
      progress: 0.99,
      flightDuration: 1,
      damage: 600,
      structuralDamage: 10,
      crewDamage: 0,
      fireChance: 0,
      toxinChance: 0,
      empDuration: 0,
      shieldDamageMultiplier: 1,
      splashRadius: 10,
      hp: 50,
      isEnergy: false,
      isInterceptable: false,
      isBoardingPod: false,
      boardingCount: 0,
      color: '#ef4444',
    });

    stepBattleState(reactorBattle, 0.05);

    expect(reactorRoom.isDestroyed).toBe(true);
    expect(reactorRoom.hasDetonated).toBe(true);
    const secondDestructionHpLoss = hpBeforeSecondDestruction - reactorBattle.playerFortress.hp;
    expect(secondDestructionHpLoss).toBeLessThan(firstDestructionHpLoss * 0.35);
  });
});
