import { UTILITY_CATALOG, WEAPON_CATALOG } from './catalog';
import type {
  AiDifficulty,
  BattleState,
  RoomState,
  WeaponFireModeId,
} from './types';

export interface AiCommandBridge {
  orderSoldierToRoom: (state: BattleState, soldierId: string, targetRoomId: string) => void;
  activateScrambler: (state: BattleState, roomId: string) => boolean;
  launchAirship: (state: BattleState, roomId: string, targetRoomId: string) => boolean;
  setRoomPowerRequested: (state: BattleState, roomId: string, isRequested: boolean) => void;
}

interface AiDifficultyProfile {
  decisionIntervalSeconds: number;
  tacticalTargetingChance: number;
  salvoCoordinationChance: number;
  usesAbilities: boolean;
  managesPowerTriage: boolean;
}

const AI_PROFILES: Record<AiDifficulty, AiDifficultyProfile> = {
  recruit: {
    decisionIntervalSeconds: 2.8,
    tacticalTargetingChance: 0.35,
    salvoCoordinationChance: 0.1,
    usesAbilities: false,
    managesPowerTriage: false,
  },
  veteran: {
    decisionIntervalSeconds: 2.1,
    tacticalTargetingChance: 0.6,
    salvoCoordinationChance: 0.3,
    usesAbilities: true,
    managesPowerTriage: false,
  },
  commander: {
    decisionIntervalSeconds: 1.5,
    tacticalTargetingChance: 0.8,
    salvoCoordinationChance: 0.55,
    usesAbilities: true,
    managesPowerTriage: true,
  },
  general: {
    decisionIntervalSeconds: 1.1,
    tacticalTargetingChance: 0.92,
    salvoCoordinationChance: 0.75,
    usesAbilities: true,
    managesPowerTriage: true,
  },
  tyrant: {
    decisionIntervalSeconds: 0.85,
    tacticalTargetingChance: 0.98,
    salvoCoordinationChance: 0.9,
    usesAbilities: true,
    managesPowerTriage: true,
  },
};

function nextAiRandom(state: BattleState): number {
  state.rngState = (Math.imul(state.rngState, 1664525) + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

function scorePlayerRoomPriority(room: RoomState, state: BattleState, isEnergyWeapon: boolean): number {
  if (room.isDestroyed) {
    return 1;
  }

  let priority = 12;

  if (room.kind === 'utility' && room.utilityId) {
    switch (room.utilityId) {
      case 'nuclear_reactor':
        priority = 48;
        break;
      case 'kinetic_shield':
        priority = state.playerFortress.shieldHp > 0 ? (isEnergyWeapon ? 56 : 36) : 22;
        break;
      case 'blast_engine':
        priority = 38;
        break;
      case 'munitions_depot':
        priority = 35;
        break;
      case 'active_defense':
        priority = 32;
        break;
      case 'fleet_command':
        priority = 30;
        break;
      case 'scrambler':
        priority = 28;
        break;
      case 'medbay':
        priority = 24;
        break;
      default:
        priority = 20;
        break;
    }
  } else if (room.kind === 'weapon' && room.weapon) {
    const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
    const tierStats = weaponDef.tiers[room.weapon.tier];
    priority = 22 + tierStats.damage * 0.22;
    if (weaponDef.id === 'omega' || weaponDef.id === 'sirius' || weaponDef.id === 'typhon') {
      priority += 16;
    }
  }

  if (room.hp < room.maxHp * 0.45) {
    priority += 10;
  }
  if (room.operatorIds.length > 0) {
    priority += 6;
  }

  return priority;
}

function chooseTargetRoomForWeapon(
  state: BattleState,
  weaponRoom: RoomState,
  profile: AiDifficultyProfile
): string | null {
  const candidateRooms = state.playerFortress.rooms.filter((room) => !room.isDestroyed);
  const pool = candidateRooms.length > 0 ? candidateRooms : state.playerFortress.rooms;
  if (pool.length === 0) {
    return null;
  }

  const isEnergy = weaponRoom.weapon ? WEAPON_CATALOG[weaponRoom.weapon.weaponId].isEnergy : false;

  if (nextAiRandom(state) > profile.tacticalTargetingChance) {
    const randomIndex = Math.floor(nextAiRandom(state) * pool.length);
    return pool[randomIndex].roomId;
  }

  let bestRoom = pool[0];
  let bestScore = -1;

  for (const room of pool) {
    const score = scorePlayerRoomPriority(room, state, isEnergy) + nextAiRandom(state) * 6;
    if (score > bestScore) {
      bestScore = score;
      bestRoom = room;
    }
  }

  return bestRoom.roomId;
}

function chooseFireModeForWeapon(
  state: BattleState,
  weaponRoom: RoomState,
  targetRoom: RoomState | undefined,
  profile: AiDifficultyProfile
): WeaponFireModeId {
  if (!weaponRoom.weapon) {
    return 'standard';
  }

  const weaponDef = WEAPON_CATALOG[weaponRoom.weapon.weaponId];
  const defaultFireModeId = weaponDef.fireModes[0].id;
  if (
    weaponDef.fireModes.length <= 1 ||
    !targetRoom ||
    nextAiRandom(state) > profile.tacticalTargetingChance
  ) {
    return defaultFireModeId;
  }

  const hasAmmoHeadroom =
    state.enemyFortress.ammoProduced - state.enemyFortress.ammoConsumed >= 2;

  const canSelectFireMode = (candidateModeId: WeaponFireModeId): boolean => {
    const matchingMode = weaponDef.fireModes.find((mode) => mode.id === candidateModeId);
    if (!matchingMode) {
      return false;
    }
    if (matchingMode.ammoMultiplier > 1 && !hasAmmoHeadroom) {
      return false;
    }
    return true;
  };

  const hasPlayerCrewInTarget = state.soldiers.some(
    (soldier) =>
      soldier.hp > 0 &&
      soldier.side === 'player' &&
      soldier.currentFortressSide === 'player' &&
      soldier.currentRoomId === targetRoom.roomId
  );

  if (hasPlayerCrewInTarget && state.playerFortress.shieldHp <= 0) {
    if (targetRoom.toxinLevel < 35 && canSelectFireMode('neurotoxin')) {
      return 'neurotoxin';
    }
    if (targetRoom.empStunTimer <= 0.5 && canSelectFireMode('concussion')) {
      return 'concussion';
    }
    if (targetRoom.empStunTimer <= 0.5 && canSelectFireMode('flashbang')) {
      return 'flashbang';
    }
    if (canSelectFireMode('shredder')) {
      return 'shredder';
    }
  }

  if (
    targetRoom.fireLevel < 25 &&
    state.playerFortress.shieldHp <= 0 &&
    canSelectFireMode('incendiary')
  ) {
    return 'incendiary';
  }

  const hasActivePlayerTurrets = state.playerFortress.defenseTurrets.some(
    (turret) => !turret.isDestroyed && turret.isPowered
  );
  if (hasActivePlayerTurrets && canSelectFireMode('doubleshot')) {
    return 'doubleshot';
  }

  return defaultFireModeId;
}

function getDamagedRoomRepairPriority(room: RoomState): number {
  let basePriority = 50;
  if (room.kind === 'utility' && room.utilityId) {
    switch (room.utilityId) {
      case 'nuclear_reactor':
        basePriority = 100;
        break;
      case 'blast_engine':
        basePriority = 95;
        break;
      case 'kinetic_shield':
        basePriority = 90;
        break;
      case 'munitions_depot':
        basePriority = 82;
        break;
      case 'active_defense':
        basePriority = 74;
        break;
      default:
        basePriority = 55;
        break;
    }
  }
  const missingHpRatio = 1 - room.hp / Math.max(1, room.maxHp);
  return basePriority + (room.isDestroyed ? 18 : 0) + missingHpRatio * 25;
}

function manageEnemyPowerTriage(state: BattleState, bridge: AiCommandBridge): void {
  const fortress = state.enemyFortress;
  if (fortress.powerNet >= 0) {
    for (const room of fortress.rooms) {
      if (!room.isPowerRequested && !room.isDestroyed) {
        bridge.setRoomPowerRequested(state, room.roomId, true);
      }
    }
    return;
  }

  const lowPriorityUtilities = fortress.rooms.filter(
    (room) =>
      room.kind === 'utility' &&
      !room.isDestroyed &&
      room.isPowerRequested &&
      room.utilityId !== 'nuclear_reactor' &&
      room.utilityId !== 'blast_engine' &&
      room.utilityId !== 'munitions_depot' &&
      room.utilityId !== 'kinetic_shield'
  );

  for (const room of lowPriorityUtilities) {
    bridge.setRoomPowerRequested(state, room.roomId, false);
    if (room.utilityId && UTILITY_CATALOG[room.utilityId].tiers[room.utilityTier].powerDelta < 0) {
      break;
    }
  }
}

function manageEnemySoldiers(state: BattleState, bridge: AiCommandBridge): void {
  const enemySoldiers = state.soldiers.filter(
    (soldier) => soldier.side === 'enemy' && soldier.hp > 0 && soldier.currentFortressSide === 'enemy'
  );
  if (enemySoldiers.length === 0) {
    return;
  }

  const playerBoarders = state.soldiers.filter(
    (soldier) => soldier.side === 'player' && soldier.hp > 0 && soldier.currentFortressSide === 'enemy'
  );
  const boarderCountByRoom: Record<string, number> = {};
  for (const boarder of playerBoarders) {
    boarderCountByRoom[boarder.currentRoomId] =
      (boarderCountByRoom[boarder.currentRoomId] ?? 0) + 1;
  }

  const enemyRooms = state.enemyFortress.rooms;
  const burningRooms = enemyRooms
    .filter((room) => !room.isDestroyed && room.fireLevel > 5)
    .sort((a, b) => b.fireLevel - a.fireLevel);
  const damagedRooms = enemyRooms
    .filter((room) => (room.isDestroyed || room.hp < room.maxHp * 0.75) && room.toxinLevel < 40)
    .sort((a, b) => getDamagedRoomRepairPriority(b) - getDamagedRoomRepairPriority(a));
  const criticalInfrastructureRooms = damagedRooms.filter(
    (room) =>
      (room.utilityId === 'nuclear_reactor' ||
        room.utilityId === 'blast_engine' ||
        room.utilityId === 'kinetic_shield') &&
      (room.isDestroyed || room.hp < room.maxHp * 0.55)
  );
  const operationalWeapons = enemyRooms
    .filter((room) => room.kind === 'weapon' && !room.isDestroyed && room.isPowered && room.toxinLevel < 30)
    .sort((a, b) => {
      const damageA = a.weapon ? WEAPON_CATALOG[a.weapon.weaponId].tiers[a.weapon.tier].damage : 0;
      const damageB = b.weapon ? WEAPON_CATALOG[b.weapon.weaponId].tiers[b.weapon.tier].damage : 0;
      return damageB - damageA;
    });
  const medbayRoom = enemyRooms.find(
    (room) => room.utilityId === 'medbay' && !room.isDestroyed && room.isPowered
  );

  const assignedRoomCounts: Record<string, number> = {};
  const assignedDefendersByRoom: Record<string, number> = {};

  for (const soldier of enemySoldiers) {
    if (soldier.stunTimer > 0) {
      continue;
    }

    let desiredRoomId: string | null = null;

    if (medbayRoom && soldier.hp < soldier.maxHp * 0.4) {
      desiredRoomId = medbayRoom.roomId;
    } else if (playerBoarders.length > 0) {
      const underDefendedBoarder = playerBoarders.find((boarder) => {
        const currentDefenders = assignedDefendersByRoom[boarder.currentRoomId] ?? 0;
        const maxDefenders = (boarderCountByRoom[boarder.currentRoomId] ?? 1) * 2;
        return currentDefenders < maxDefenders;
      });
      if (underDefendedBoarder) {
        desiredRoomId = underDefendedBoarder.currentRoomId;
        assignedDefendersByRoom[desiredRoomId] =
          (assignedDefendersByRoom[desiredRoomId] ?? 0) + 1;
      }
    }

    if (!desiredRoomId && criticalInfrastructureRooms.length > 0) {
      const criticalRoom = criticalInfrastructureRooms.find(
        (room) => (assignedRoomCounts[room.roomId] ?? 0) < 1
      );
      if (criticalRoom) {
        desiredRoomId = criticalRoom.roomId;
      }
    }

    if (!desiredRoomId && burningRooms.length > 0) {
      const targetFireRoom = burningRooms.find((room) => (assignedRoomCounts[room.roomId] ?? 0) < 2);
      if (targetFireRoom) {
        desiredRoomId = targetFireRoom.roomId;
      }
    }

    if (!desiredRoomId && damagedRooms.length > 0) {
      const targetDamagedRoom = damagedRooms.find((room) => (assignedRoomCounts[room.roomId] ?? 0) < 1);
      if (targetDamagedRoom) {
        desiredRoomId = targetDamagedRoom.roomId;
      }
    }

    if (!desiredRoomId && operationalWeapons.length > 0) {
      const unmannedWeapon = operationalWeapons.find((room) => (assignedRoomCounts[room.roomId] ?? 0) === 0);
      desiredRoomId = unmannedWeapon ? unmannedWeapon.roomId : operationalWeapons[0].roomId;
    }

    if (desiredRoomId) {
      assignedRoomCounts[desiredRoomId] = (assignedRoomCounts[desiredRoomId] ?? 0) + 1;
      if (soldier.currentRoomId !== desiredRoomId && soldier.targetRoomId !== desiredRoomId) {
        bridge.orderSoldierToRoom(state, soldier.soldierId, desiredRoomId);
      }
    }
  }
}

function manageEnemyAbilities(state: BattleState, bridge: AiCommandBridge): void {
  const playerWeaponsNearlyReady = state.playerFortress.rooms.some(
    (room) =>
      room.kind === 'weapon' &&
      room.weapon &&
      !room.isDestroyed &&
      room.isPowered &&
      room.weapon.reloadProgress >= 0.72
  );

  for (const room of state.enemyFortress.rooms) {
    if (room.kind !== 'utility' || room.isDestroyed || !room.isPowered || room.abilityCooldown > 0) {
      continue;
    }

    if (room.utilityId === 'scrambler' && playerWeaponsNearlyReady) {
      bridge.activateScrambler(state, room.roomId);
    }

    if (room.utilityId === 'fleet_command') {
      const targetRoom = state.playerFortress.rooms.find((playerRoom) => !playerRoom.isDestroyed);
      if (targetRoom) {
        bridge.launchAirship(state, room.roomId, targetRoom.roomId);
      }
    }
  }
}

export function stepEnemyCommanderAi(
  state: BattleState,
  deltaSeconds: number,
  bridge: AiCommandBridge
): void {
  const profile = AI_PROFILES[state.aiDifficulty];
  state.aiDecisionTimer -= deltaSeconds;
  if (state.aiDecisionTimer > 0) {
    return;
  }
  state.aiDecisionTimer = profile.decisionIntervalSeconds;

  const weaponRooms = state.enemyFortress.rooms.filter(
    (room) => room.kind === 'weapon' && room.weapon && !room.isDestroyed
  );

  const syncableBallisticWeapons = weaponRooms.filter((room) => {
    if (!room.weapon) {
      return false;
    }
    const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
    return !weaponDef.isEnergy && weaponDef.tiers[room.weapon.tier].reloadSeconds < 18;
  });

  const shouldSyncSalvo =
    syncableBallisticWeapons.length >= 2 &&
    state.playerFortress.defenseTurrets.some((turret) => !turret.isDestroyed && turret.isPowered) &&
    nextAiRandom(state) < profile.salvoCoordinationChance;

  for (const room of weaponRooms) {
    if (!room.weapon) {
      continue;
    }

    const currentTarget = state.playerFortress.rooms.find(
      (playerRoom) => playerRoom.roomId === room.weapon?.targetRoomId
    );
    if (!currentTarget || currentTarget.isDestroyed || nextAiRandom(state) < 0.25) {
      room.weapon.targetRoomId = chooseTargetRoomForWeapon(state, room, profile);
    }

    const resolvedTarget = state.playerFortress.rooms.find(
      (playerRoom) => playerRoom.roomId === room.weapon?.targetRoomId
    );
    room.weapon.fireModeId = chooseFireModeForWeapon(state, room, resolvedTarget, profile);

    const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
    const isFastBallisticWeapon =
      !weaponDef.isEnergy && weaponDef.tiers[room.weapon.tier].reloadSeconds < 18;
    room.weapon.isVolleySynced = shouldSyncSalvo && isFastBallisticWeapon;
  }

  if (profile.managesPowerTriage) {
    manageEnemyPowerTriage(state, bridge);
  }

  manageEnemySoldiers(state, bridge);

  if (profile.usesAbilities) {
    manageEnemyAbilities(state, bridge);
  }
}
