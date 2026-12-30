import { stepEnemyCommanderAi } from './ai';
import {
  DEFENSE_TURRET_CATALOG,
  PERK_CATALOG,
  UTILITY_CATALOG,
  WEAPON_CATALOG,
} from './catalog';
import { FORTRESS_LAYOUTS, projectSlotToSide } from './fortresses';
import { WORLD_WIDTH } from './types';
import type {
  AirshipState,
  AmmoDeficitLevel,
  BattleAction,
  BattleOutcome,
  BattleState,
  BeamState,
  CampaignMission,
  DefenseTurretState,
  FortressLoadout,
  FortressState,
  HudAbilitySummary,
  HudFortressSummary,
  HudSnapshot,
  HudSoldierSummary,
  HudWeaponSummary,
  ParticleEventType,
  PerkId,
  ProjectileState,
  RoomState,
  Side,
  SoldierState,
  SoundEventType,
  VictoryType,
  WeaponFireMode,
  WeaponFireModeId,
} from './types';

export interface CreateBattleOptions {
  mission: CampaignMission;
  playerLoadout: FortressLoadout;
  playerPerks?: PerkId[];
  seed?: number;
}

const PLAYER_SOLDIER_NAMES = [
  'Сержант Громов',
  'Ефрейтор Соколов',
  'Рядовой Волков',
  'Капрал Морозов',
  'Старшина Орлов',
  'Боец Кречет',
  'Штурмовик Барс',
  'Гвардеец Тигр',
];

const OPERATOR_EFFICIENCY_BONUS = 0.35;
const SOLDIER_BASE_HP = 100;
const BOARDER_BASE_ARMOR = 0.25;
const SOLDIER_ROOM_SLOT_OFFSET = 18;
const SOLDIER_MOVE_SPEED = 96;
const SOLDIER_MELEE_DAMAGE = 15;
const SOLDIER_MELEE_COOLDOWN = 0.9;
const SOLDIER_REPAIR_RATE = 15;
const SOLDIER_EXTINGUISH_RATE = 24;
const DEFENSE_TURRET_POWER_PRIORITY = 72;
const AIRSHIP_CRUISE_ALTITUDE_Y = 295;
const HEAVY_SHELL_HP_THRESHOLD = 50;
const FLAK_BURST_AOE_RADIUS = 60;
const NEIGHBOR_SPLASH_RADIUS_THRESHOLD = 36;
const NEIGHBOR_SPLASH_DAMAGE_RATIO = 0.18;
const MAX_STEP_DELTA = 0.1;

function nextRandom(state: BattleState): number {
  state.rngState = (Math.imul(state.rngState, 1664525) + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

function nextId(state: BattleState, prefix: string): string {
  state.nextEntitySequence += 1;
  return `${prefix}_${state.nextEntitySequence}`;
}

function hasPerk(perks: PerkId[], perkId: PerkId): boolean {
  return perks.includes(perkId);
}

function getFortress(state: BattleState, side: Side): FortressState {
  return side === 'player' ? state.playerFortress : state.enemyFortress;
}

function getOpposingSide(side: Side): Side {
  return side === 'player' ? 'enemy' : 'player';
}

function getPerksForSide(state: BattleState, side: Side): PerkId[] {
  return side === 'player' ? state.playerPerks : state.enemyPerks;
}

function getRoomCenter(room: RoomState): { x: number; y: number } {
  return {
    x: room.worldX + room.worldWidth * 0.5,
    y: room.worldY + room.worldHeight * 0.5,
  };
}

function getRoomFloorAnchor(room: RoomState): { x: number; y: number } {
  return {
    x: room.worldX + room.worldWidth * 0.5,
    y: room.worldY + room.worldHeight - 16,
  };
}

function getStructuralSlotFloorAnchor(
  fortress: FortressState,
  structuralRoomId: string
): { x: number; y: number } | null {
  const equippedRoom = fortress.rooms.find((room) => room.roomId === structuralRoomId);
  if (equippedRoom) {
    return getRoomFloorAnchor(equippedRoom);
  }
  const sidePrefix = `${fortress.side}_`;
  if (!structuralRoomId.startsWith(sidePrefix)) {
    return null;
  }
  const slotId = structuralRoomId.slice(sidePrefix.length);
  const layout = FORTRESS_LAYOUTS[fortress.fortressId];
  const structuralSlot = layout.slots.find(
    (slot) => slot.slotId === slotId && slot.kind !== 'defense'
  );
  if (!structuralSlot) {
    return null;
  }
  const projectedSlot = projectSlotToSide(structuralSlot, fortress.side);
  return {
    x: projectedSlot.worldX + projectedSlot.worldWidth * 0.5,
    y: projectedSlot.worldY + projectedSlot.worldHeight - 16,
  };
}

function positionStationarySoldiersInRooms(state: BattleState): void {
  const groupedSoldiers = new Map<string, SoldierState[]>();
  for (const soldier of state.soldiers) {
    if (soldier.hp <= 0 || soldier.pathRoomIds.length > 0) {
      continue;
    }
    const groupKey = `${soldier.currentFortressSide}::${soldier.currentRoomId}`;
    const existingGroup = groupedSoldiers.get(groupKey);
    if (existingGroup) {
      existingGroup.push(soldier);
    } else {
      groupedSoldiers.set(groupKey, [soldier]);
    }
  }

  for (const group of groupedSoldiers.values()) {
    group.sort((first, second) => {
      if (first.side !== second.side) {
        return first.side === 'player' ? -1 : 1;
      }
      return first.soldierId.localeCompare(second.soldierId);
    });
    const hostFortress = getFortress(state, group[0].currentFortressSide);
    const floorAnchor = getStructuralSlotFloorAnchor(hostFortress, group[0].currentRoomId);
    if (!floorAnchor) {
      continue;
    }
    const count = group.length;
    for (let slotIndex = 0; slotIndex < count; slotIndex += 1) {
      const soldier = group[slotIndex];
      soldier.x =
        floorAnchor.x + (slotIndex - (count - 1) * 0.5) * SOLDIER_ROOM_SLOT_OFFSET;
      soldier.y = floorAnchor.y;
    }
  }
}

function emitParticle(
  state: BattleState,
  type: ParticleEventType,
  x: number,
  y: number,
  radius: number,
  color: string,
  intensity = 1,
  targetX?: number,
  targetY?: number
): void {
  state.nextEntitySequence += 1;
  state.visualEvents.push({
    id: state.nextEntitySequence,
    type,
    x,
    y,
    targetX,
    targetY,
    radius,
    color,
    intensity,
  });
}

function emitSound(
  state: BattleState,
  type: SoundEventType,
  worldX: number,
  volume = 0.85
): void {
  state.nextEntitySequence += 1;
  const normalizedPan = Math.max(-1, Math.min(1, (worldX / WORLD_WIDTH) * 2 - 1));
  state.soundEvents.push({
    id: state.nextEntitySequence,
    type,
    volume,
    pan: normalizedPan,
  });
}

function getWeaponFireMode(weaponId: keyof typeof WEAPON_CATALOG, modeId: WeaponFireModeId): WeaponFireMode {
  const definition = WEAPON_CATALOG[weaponId];
  return definition.fireModes.find((mode) => mode.id === modeId) ?? definition.fireModes[0];
}

function buildFortressState(
  side: Side,
  loadout: FortressLoadout,
  perks: PerkId[]
): FortressState {
  const layout = FORTRESS_LAYOUTS[loadout.fortressId];
  const hpMultiplier = hasPerk(perks, 'superconcrete') ? 1 + PERK_CATALOG.superconcrete.bonusValue : 1;
  const maxHp = Math.round(layout.baseHp * hpMultiplier);

  const slotMap = new Map(layout.slots.map((slot) => [slot.slotId, projectSlotToSide(slot, side)]));
  const rooms: RoomState[] = [];
  const defenseTurrets: DefenseTurretState[] = [];

  for (const weaponEntry of loadout.weapons) {
    const slot = slotMap.get(weaponEntry.slotId);
    if (!slot || slot.kind !== 'weapon') {
      continue;
    }
    const weaponDef = WEAPON_CATALOG[weaponEntry.weaponId];
    const tierStats = weaponDef.tiers[weaponEntry.tier];
    const roomMaxHp = Math.round(tierStats.maxHp * hpMultiplier);
    const roomId = `${side}_${slot.slotId}`;

    rooms.push({
      roomId,
      slotId: slot.slotId,
      side,
      kind: 'weapon',
      col: slot.col,
      row: slot.row,
      widthUnits: slot.widthUnits,
      heightUnits: slot.heightUnits,
      worldX: slot.worldX,
      worldY: slot.worldY,
      worldWidth: slot.worldWidth,
      worldHeight: slot.worldHeight,
      hp: roomMaxHp,
      maxHp: roomMaxHp,
      isDestroyed: false,
      hasDetonated: false,
      isPowerRequested: true,
      isPowered: true,
      fireLevel: 0,
      toxinLevel: 0,
      empStunTimer: 0,
      weapon: {
        weaponId: weaponEntry.weaponId,
        tier: weaponEntry.tier,
        reloadProgress: 0,
        reloadDuration: tierStats.reloadSeconds,
        targetRoomId: null,
        fireModeId: weaponDef.fireModes[0].id,
        isHoldFire: false,
        isVolleySynced: false,
        recoilTimer: 0,
        burstRemaining: 0,
        burstTimer: 0,
        barrelAngle: side === 'player' ? -0.18 : Math.PI + 0.18,
      },
      utilityId: null,
      utilityTier: 1,
      abilityCooldown: 0,
      abilityMaxCooldown: 0,
      operatorIds: [],
      incomingWarningTimer: 0,
    });
  }

  for (const utilityEntry of loadout.utilities) {
    const slot = slotMap.get(utilityEntry.slotId);
    if (!slot || slot.kind !== 'utility') {
      continue;
    }
    const utilityDef = UTILITY_CATALOG[utilityEntry.utilityId];
    const tierStats = utilityDef.tiers[utilityEntry.tier];
    const roomMaxHp = Math.round(tierStats.maxHp * hpMultiplier);
    const roomId = `${side}_${slot.slotId}`;
    const cooldownMultiplier = hasPerk(perks, 'turbocharger')
      ? 1 - PERK_CATALOG.turbocharger.bonusValue
      : 1;
    const abilityMaxCooldown = utilityDef.hasActiveAbility
      ? Math.round(tierStats.abilityCooldownSeconds * cooldownMultiplier * 10) / 10
      : 0;

    rooms.push({
      roomId,
      slotId: slot.slotId,
      side,
      kind: 'utility',
      col: slot.col,
      row: slot.row,
      widthUnits: slot.widthUnits,
      heightUnits: slot.heightUnits,
      worldX: slot.worldX,
      worldY: slot.worldY,
      worldWidth: slot.worldWidth,
      worldHeight: slot.worldHeight,
      hp: roomMaxHp,
      maxHp: roomMaxHp,
      isDestroyed: false,
      hasDetonated: false,
      isPowerRequested: true,
      isPowered: true,
      fireLevel: 0,
      toxinLevel: 0,
      empStunTimer: 0,
      weapon: null,
      utilityId: utilityEntry.utilityId,
      utilityTier: utilityEntry.tier,
      abilityCooldown: 0,
      abilityMaxCooldown,
      operatorIds: [],
      incomingWarningTimer: 0,
    });
  }

  for (const defenseEntry of loadout.defenses) {
    const slot = slotMap.get(defenseEntry.slotId);
    if (!slot || slot.kind !== 'defense') {
      continue;
    }
    const turretDef = DEFENSE_TURRET_CATALOG[defenseEntry.turretId];
    const turretMaxHp = Math.round(turretDef.maxHp * hpMultiplier);
    defenseTurrets.push({
      turretId: `${side}_${slot.slotId}`,
      slotId: slot.slotId,
      side,
      definitionId: defenseEntry.turretId,
      worldX: slot.worldX,
      worldY: slot.worldY,
      worldWidth: slot.worldWidth,
      worldHeight: slot.worldHeight,
      hp: turretMaxHp,
      maxHp: turretMaxHp,
      isDestroyed: false,
      isPowered: true,
      cooldownTimer: 0,
      barrelAngle: side === 'player' ? -0.6 : Math.PI + 0.6,
      targetProjectileId: null,
      auraBoostMultiplier: 1,
      muzzleFlashTimer: 0,
    });
  }

  const roomAdjacency: Record<string, string[]> = {};
  for (const slot of layout.slots) {
    if (slot.kind === 'defense') {
      continue;
    }
    const structuralRoomId = `${side}_${slot.slotId}`;
    const neighborSlotIds = layout.adjacency[slot.slotId] ?? [];
    roomAdjacency[structuralRoomId] = neighborSlotIds.map(
      (neighborSlotId) => `${side}_${neighborSlotId}`
    );
  }

  const fortress: FortressState = {
    side,
    fortressId: loadout.fortressId,
    name: layout.name,
    hp: maxHp,
    maxHp,
    powerProduced: layout.basePower,
    powerConsumed: 0,
    powerNet: layout.basePower,
    ammoProduced: layout.baseAmmo,
    ammoConsumed: 0,
    ammoDeficitLevel: 'none',
    ammoReloadMultiplier: 1,
    shieldHp: 0,
    shieldMaxHp: 0,
    shieldRegenDelay: 0,
    radarAccuracyBonus: 0,
    hasEarlyWarning: false,
    rooms,
    defenseTurrets,
    adjacency: roomAdjacency,
  };

  return fortress;
}

function createInitialSoldiers(
  fortress: FortressState,
  crewCount: number,
  side: Side
): SoldierState[] {
  const soldiers: SoldierState[] = [];
  if (fortress.rooms.length === 0) {
    return soldiers;
  }

  const orderedRooms = [
    ...fortress.rooms.filter((room) => room.kind === 'weapon'),
    ...fortress.rooms.filter((room) => room.kind === 'utility'),
  ];

  for (let index = 0; index < crewCount; index += 1) {
    const room = orderedRooms[index % orderedRooms.length];
    const anchor = getRoomFloorAnchor(room);
    const name = side === 'player'
      ? PLAYER_SOLDIER_NAMES[index % PLAYER_SOLDIER_NAMES.length]
      : `Крукс-${index + 1}`;
    soldiers.push({
      soldierId: `${side}_soldier_${index + 1}`,
      side,
      name,
      hp: SOLDIER_BASE_HP,
      maxHp: SOLDIER_BASE_HP,
      baseArmor: 0,
      armor: 0,
      x: anchor.x,
      y: anchor.y,
      currentFortressSide: side,
      currentRoomId: room.roomId,
      targetRoomId: null,
      pathRoomIds: [],
      activity: 'manning',
      stunTimer: 0,
      attackCooldown: 0,
      facing: side === 'player' ? 1 : -1,
    });
  }

  return soldiers;
}

export function findRoomPath(
  fortress: FortressState,
  fromRoomId: string,
  toRoomId: string
): string[] {
  if (fromRoomId === toRoomId) {
    return [];
  }

  const visited = new Set<string>([fromRoomId]);
  const queue: Array<{ roomId: string; path: string[] }> = [{ roomId: fromRoomId, path: [] }];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    const neighbors = fortress.adjacency[current.roomId] ?? [];
    for (const neighborId of neighbors) {
      if (visited.has(neighborId)) {
        continue;
      }
      const nextPath = [...current.path, neighborId];
      if (neighborId === toRoomId) {
        return nextPath;
      }
      visited.add(neighborId);
      queue.push({ roomId: neighborId, path: nextPath });
    }
  }

  const targetExists = fortress.rooms.some((room) => room.roomId === toRoomId);
  return targetExists ? [toRoomId] : [];
}

function getRoomPowerPriority(room: RoomState): number {
  if (room.kind === 'utility' && room.utilityId) {
    switch (room.utilityId) {
      case 'nuclear_reactor':
      case 'blast_engine':
        return 100;
      case 'munitions_depot':
        return 90;
      case 'kinetic_shield':
        return 80;
      case 'active_defense':
        return 75;
      case 'medbay':
        return 70;
      case 'ballistic_radar':
        return 65;
      case 'armory':
        return 60;
      case 'scrambler':
      case 'fleet_command':
        return 55;
      default:
        return 50;
    }
  }
  return 40;
}

export function recalculateFortressEconomy(
  fortress: FortressState,
  perks: PerkId[],
  soldiers: SoldierState[]
): void {
  const layout = FORTRESS_LAYOUTS[fortress.fortressId];
  let powerProduced =
    layout.basePower + (hasPerk(perks, 'powercells') ? PERK_CATALOG.powercells.bonusValue : 0);
  let ammoProduced =
    layout.baseAmmo + (hasPerk(perks, 'supply_lines') ? PERK_CATALOG.supply_lines.bonusValue : 0);
  let powerConsumed = 0;
  let ammoConsumed = 0;

  for (const room of fortress.rooms) {
    room.operatorIds = soldiers
      .filter(
        (soldier) =>
          soldier.hp > 0 &&
          soldier.side === fortress.side &&
          soldier.currentFortressSide === fortress.side &&
          soldier.currentRoomId === room.roomId &&
          soldier.activity === 'manning'
      )
      .map((soldier) => soldier.soldierId);
  }

  for (const room of fortress.rooms) {
    const canOperate = !room.isDestroyed && room.empStunTimer <= 0 && room.isPowerRequested;
    if (!canOperate || room.kind !== 'utility' || !room.utilityId) {
      continue;
    }
    const tierStats = UTILITY_CATALOG[room.utilityId].tiers[room.utilityTier];
    const isManned = room.operatorIds.length > 0;
    if (tierStats.powerDelta > 0) {
      const manningBonus = isManned ? (room.utilityId === 'nuclear_reactor' ? 2 : 1) : 0;
      powerProduced += tierStats.powerDelta + manningBonus;
      room.isPowered = true;
    }
  }

  const consumers = fortress.rooms
    .filter((room) => {
      if (room.isDestroyed || room.empStunTimer > 0 || !room.isPowerRequested) {
        room.isPowered = false;
        return false;
      }
      if (room.kind === 'utility' && room.utilityId) {
        return UTILITY_CATALOG[room.utilityId].tiers[room.utilityTier].powerDelta <= 0;
      }
      return true;
    })
    .sort((a, b) => getRoomPowerPriority(b) - getRoomPowerPriority(a));

  let remainingPower = powerProduced;

  const allocateRoomPower = (room: RoomState): void => {
    let powerCost = 0;
    if (room.kind === 'weapon' && room.weapon) {
      powerCost = WEAPON_CATALOG[room.weapon.weaponId].tiers[room.weapon.tier].powerCost;
    } else if (room.kind === 'utility' && room.utilityId) {
      powerCost = Math.abs(UTILITY_CATALOG[room.utilityId].tiers[room.utilityTier].powerDelta);
    }

    powerConsumed += powerCost;
    if (remainingPower >= powerCost) {
      remainingPower -= powerCost;
      room.isPowered = true;
    } else {
      room.isPowered = false;
    }
  };

  for (const room of consumers) {
    if (getRoomPowerPriority(room) > DEFENSE_TURRET_POWER_PRIORITY) {
      allocateRoomPower(room);
    }
  }

  for (const turret of fortress.defenseTurrets) {
    if (turret.isDestroyed) {
      turret.isPowered = false;
      continue;
    }
    const turretDef = DEFENSE_TURRET_CATALOG[turret.definitionId];
    powerConsumed += turretDef.powerCost;
    if (remainingPower >= turretDef.powerCost) {
      remainingPower -= turretDef.powerCost;
      turret.isPowered = true;
    } else {
      turret.isPowered = false;
    }
  }

  for (const room of consumers) {
    if (getRoomPowerPriority(room) <= DEFENSE_TURRET_POWER_PRIORITY) {
      allocateRoomPower(room);
    }
  }

  let shieldMaxHp = 0;
  let radarAccuracyBonus = 0;
  let hasEarlyWarning = false;
  let activeDefenseBonus = 0;
  let armoryBonus = 0;

  for (const room of fortress.rooms) {
    if (!room.isPowered || room.isDestroyed) {
      continue;
    }
    const isManned = room.operatorIds.length > 0;
    const manningMult = isManned ? 1 + OPERATOR_EFFICIENCY_BONUS : 1;

    if (room.kind === 'utility' && room.utilityId) {
      const tierStats = UTILITY_CATALOG[room.utilityId].tiers[room.utilityTier];
      if (tierStats.ammoDelta > 0) {
        ammoProduced += tierStats.ammoDelta + (isManned ? 2 : 0);
      } else if (tierStats.ammoDelta < 0) {
        ammoConsumed += Math.abs(tierStats.ammoDelta);
      }

      if (tierStats.shieldCapacity > 0) {
        const perkMult = hasPerk(perks, 'hex_aegis') ? 1 + PERK_CATALOG.hex_aegis.bonusValue : 1;
        shieldMaxHp += Math.round(tierStats.shieldCapacity * perkMult);
      }
      if (tierStats.radarAccuracyBonus > 0) {
        radarAccuracyBonus += tierStats.radarAccuracyBonus * manningMult;
        hasEarlyWarning = true;
      }
      if (tierStats.defenseBoostBonus > 0) {
        activeDefenseBonus += tierStats.defenseBoostBonus * manningMult;
      }
      if (tierStats.armorBonus > 0) {
        armoryBonus = Math.max(armoryBonus, tierStats.armorBonus);
      }
    } else if (room.kind === 'weapon' && room.weapon) {
      const tierStats = WEAPON_CATALOG[room.weapon.weaponId].tiers[room.weapon.tier];
      const fireMode = getWeaponFireMode(room.weapon.weaponId, room.weapon.fireModeId);
      ammoConsumed += Math.round(tierStats.ammoCost * fireMode.ammoMultiplier);
    }
  }

  let laserAuraTotal = 0;
  for (const turret of fortress.defenseTurrets) {
    if (!turret.isDestroyed && turret.isPowered) {
      const turretDef = DEFENSE_TURRET_CATALOG[turret.definitionId];
      ammoConsumed += turretDef.ammoCost;
      laserAuraTotal += turretDef.grantsAuraBoost;
    }
  }

  for (const turret of fortress.defenseTurrets) {
    const ownLaserAura = turret.definitionId === 'laser_defense' && !turret.isDestroyed && turret.isPowered
      ? DEFENSE_TURRET_CATALOG.laser_defense.grantsAuraBoost
      : 0;
    turret.auraBoostMultiplier = 1 + activeDefenseBonus + Math.max(0, laserAuraTotal - ownLaserAura);
  }

  for (const soldier of soldiers) {
    if (soldier.side === fortress.side) {
      soldier.armor = Math.max(soldier.baseArmor, armoryBonus);
    }
  }

  const ammoNet = ammoProduced - ammoConsumed;
  let ammoDeficitLevel: AmmoDeficitLevel = 'none';
  let ammoReloadMultiplier = 1;

  if (ammoNet < 0) {
    const deficitRatio = Math.abs(ammoNet) / Math.max(1, ammoConsumed);
    if (deficitRatio <= 0.25) {
      ammoDeficitLevel = 'low';
      ammoReloadMultiplier = 0.75;
    } else if (deficitRatio <= 0.55) {
      ammoDeficitLevel = 'critical';
      ammoReloadMultiplier = 0.5;
    } else {
      ammoDeficitLevel = 'depleted';
      ammoReloadMultiplier = 0.25;
    }
  }

  fortress.powerProduced = powerProduced;
  fortress.powerConsumed = powerConsumed;
  fortress.powerNet = powerProduced - powerConsumed;
  fortress.ammoProduced = ammoProduced;
  fortress.ammoConsumed = ammoConsumed;
  fortress.ammoDeficitLevel = ammoDeficitLevel;
  fortress.ammoReloadMultiplier = ammoReloadMultiplier;
  fortress.shieldMaxHp = shieldMaxHp;
  if (fortress.shieldHp > shieldMaxHp) {
    fortress.shieldHp = shieldMaxHp;
  }
  fortress.radarAccuracyBonus = radarAccuracyBonus;
  fortress.hasEarlyWarning = hasEarlyWarning;
}

export function createBattleState(options: CreateBattleOptions): BattleState {
  const playerPerks = options.playerPerks ?? [];
  const enemyPerks = options.mission.enemyPerks;
  const playerLayout = FORTRESS_LAYOUTS[options.playerLoadout.fortressId];

  const playerFortress = buildFortressState('player', options.playerLoadout, playerPerks);
  const enemyFortress = buildFortressState('enemy', options.mission.enemyLoadout, enemyPerks);

  const playerSoldiers = createInitialSoldiers(playerFortress, playerLayout.crewCapacity, 'player');
  const enemySoldiers = createInitialSoldiers(enemyFortress, options.mission.enemyCrewCount, 'enemy');
  const soldiers = [...playerSoldiers, ...enemySoldiers];

  recalculateFortressEconomy(playerFortress, playerPerks, soldiers);
  recalculateFortressEconomy(enemyFortress, enemyPerks, soldiers);

  playerFortress.shieldHp = playerFortress.shieldMaxHp;
  enemyFortress.shieldHp = enemyFortress.shieldMaxHp;

  const firstEnemyRoom = enemyFortress.rooms[0]?.roomId ?? null;
  for (const room of playerFortress.rooms) {
    if (room.weapon) {
      room.weapon.targetRoomId = firstEnemyRoom;
    }
  }

  const firstPlayerRoom = playerFortress.rooms[0]?.roomId ?? null;
  for (const room of enemyFortress.rooms) {
    if (room.weapon) {
      room.weapon.targetRoomId = firstPlayerRoom;
    }
  }

  const firstPlayerWeaponRoom = playerFortress.rooms.find((room) => room.kind === 'weapon')?.roomId ?? null;

  const battleState: BattleState = {
    missionNumber: options.mission.missionNumber,
    missionTitle: options.mission.title,
    enemyCommander: options.mission.enemyCommander,
    missionCreditReward: options.mission.creditReward,
    missionXpReward: options.mission.xpReward,
    elapsedSeconds: 0,
    isPaused: false,
    speed: 1,
    playerFortress,
    enemyFortress,
    playerPerks: [...playerPerks],
    enemyPerks: [...enemyPerks],
    soldiers,
    projectiles: [],
    beams: [],
    airships: [],
    selectedWeaponRoomId: firstPlayerWeaponRoom,
    selectedSoldierIds: [],
    aiDifficulty: options.mission.aiDifficulty,
    aiDecisionTimer: 0.6,
    nextEntitySequence: 1,
    rngState: (options.seed ?? options.mission.missionNumber * 2654435761) >>> 0 || 1337,
    visualEvents: [],
    soundEvents: [],
    outcome: null,
  };

  positionStationarySoldiersInRooms(battleState);
  return battleState;
}

function orderSoldierToRoomInternal(state: BattleState, soldierId: string, targetRoomId: string): void {
  const soldier = state.soldiers.find((candidate) => candidate.soldierId === soldierId && candidate.hp > 0);
  if (!soldier) {
    return;
  }
  const fortress = getFortress(state, soldier.currentFortressSide);
  const targetExists = fortress.rooms.some((room) => room.roomId === targetRoomId);
  if (!targetExists) {
    return;
  }
  if (soldier.currentRoomId === targetRoomId) {
    soldier.targetRoomId = null;
    soldier.pathRoomIds = [];
    return;
  }
  soldier.targetRoomId = targetRoomId;
  soldier.pathRoomIds = findRoomPath(fortress, soldier.currentRoomId, targetRoomId);
  if (soldier.pathRoomIds.length > 0) {
    soldier.activity = 'moving';
  }
}

function activateScramblerInternal(state: BattleState, roomId: string): boolean {
  const sourceRoom =
    state.playerFortress.rooms.find((room) => room.roomId === roomId) ??
    state.enemyFortress.rooms.find((room) => room.roomId === roomId);
  if (
    !sourceRoom ||
    sourceRoom.utilityId !== 'scrambler' ||
    sourceRoom.isDestroyed ||
    !sourceRoom.isPowered ||
    sourceRoom.abilityCooldown > 0
  ) {
    return false;
  }

  const tierStats = UTILITY_CATALOG.scrambler.tiers[sourceRoom.utilityTier];
  const targetFortress = getFortress(state, getOpposingSide(sourceRoom.side));

  for (const enemyRoom of targetFortress.rooms) {
    if (enemyRoom.weapon && !enemyRoom.isDestroyed) {
      const penaltyRatio = tierStats.abilityPower / Math.max(1, enemyRoom.weapon.reloadDuration);
      enemyRoom.weapon.reloadProgress = Math.max(0, enemyRoom.weapon.reloadProgress - penaltyRatio);
    }
  }

  sourceRoom.abilityCooldown = sourceRoom.abilityMaxCooldown;
  const center = getRoomCenter(sourceRoom);
  emitParticle(state, 'scrambler_wave', center.x, center.y, 180, '#8b5cf6', 1);
  emitSound(state, 'scrambler_pulse', center.x, 0.9);
  return true;
}

function launchAirshipInternal(state: BattleState, roomId: string, targetRoomId: string): boolean {
  const sourceRoom =
    state.playerFortress.rooms.find((room) => room.roomId === roomId) ??
    state.enemyFortress.rooms.find((room) => room.roomId === roomId);
  if (
    !sourceRoom ||
    sourceRoom.utilityId !== 'fleet_command' ||
    sourceRoom.isDestroyed ||
    !sourceRoom.isPowered ||
    sourceRoom.abilityCooldown > 0
  ) {
    return false;
  }

  const enemySide = getOpposingSide(sourceRoom.side);
  const targetFortress = getFortress(state, enemySide);
  const targetRoom = targetFortress.rooms.find((room) => room.roomId === targetRoomId) ?? targetFortress.rooms[0];
  if (!targetRoom) {
    return false;
  }

  const tierStats = UTILITY_CATALOG.fleet_command.tiers[sourceRoom.utilityTier];
  const startX = sourceRoom.side === 'player' ? 140 : WORLD_WIDTH - 140;
  const targetCenter = getRoomCenter(targetRoom);

  const airship: AirshipState = {
    airshipId: nextId(state, 'airship'),
    side: sourceRoom.side,
    x: startX,
    y: AIRSHIP_CRUISE_ALTITUDE_Y,
    startX,
    targetX: targetCenter.x,
    targetRoomId: targetRoom.roomId,
    hp: 95 + sourceRoom.utilityTier * 25,
    maxHp: 95 + sourceRoom.utilityTier * 25,
    speed: 145,
    boardingCount: Math.max(1, Math.round(tierStats.abilityPower)),
    state: 'approaching',
  };

  state.airships.push(airship);
  sourceRoom.abilityCooldown = sourceRoom.abilityMaxCooldown;
  emitSound(state, 'airship_launch', startX, 0.85);
  return true;
}

function spawnBoardingSoldiers(
  state: BattleState,
  attackerSide: Side,
  targetRoom: RoomState,
  requestedCount: number
): void {
  const attackerFortress = getFortress(state, attackerSide);
  const maxBoardersForSide = FORTRESS_LAYOUTS[attackerFortress.fortressId].crewCapacity;
  const activeBoarderCount = state.soldiers.filter(
    (soldier) =>
      soldier.hp > 0 &&
      soldier.side === attackerSide &&
      soldier.currentFortressSide !== attackerSide
  ).length;
  const spawnCount = Math.max(0, Math.min(requestedCount, maxBoardersForSide - activeBoarderCount));
  if (spawnCount <= 0) {
    return;
  }

  const anchor = getRoomFloorAnchor(targetRoom);
  for (let index = 0; index < spawnCount; index += 1) {
    const soldierId = nextId(state, `${attackerSide}_boarder`);
    const offset = (index - (spawnCount - 1) * 0.5) * SOLDIER_ROOM_SLOT_OFFSET;
    state.soldiers.push({
      soldierId,
      side: attackerSide,
      name: attackerSide === 'player' ? `Десантник-${index + 1}` : 'Штурмовик Крукс',
      hp: SOLDIER_BASE_HP,
      maxHp: SOLDIER_BASE_HP,
      baseArmor: BOARDER_BASE_ARMOR,
      armor: BOARDER_BASE_ARMOR,
      x: anchor.x + offset,
      y: anchor.y,
      currentFortressSide: targetRoom.side,
      currentRoomId: targetRoom.roomId,
      targetRoomId: null,
      pathRoomIds: [],
      activity: 'fighting',
      stunTimer: 0,
      attackCooldown: 0.3,
      facing: attackerSide === 'player' ? 1 : -1,
    });
  }

  positionStationarySoldiersInRooms(state);
  emitParticle(state, 'boarding_deploy', anchor.x, anchor.y, 44, '#c084fc', 1);
}

function applyRoomDestructionIfNeeded(
  state: BattleState,
  fortress: FortressState,
  room: RoomState
): void {
  if (room.hp > 0 || room.isDestroyed) {
    return;
  }

  room.hp = 0;
  room.isDestroyed = true;
  room.isPowered = false;
  const center = getRoomCenter(room);
  emitParticle(state, 'room_destroyed', center.x, center.y, 58, '#ef4444', 1);
  emitSound(state, 'room_destroyed', center.x, 0.95);

  if (room.kind === 'utility' && room.utilityId) {
    const utilityDef = UTILITY_CATALOG[room.utilityId];
    if (utilityDef.canExplode && !room.hasDetonated) {
      room.hasDetonated = true;
      const perks = getPerksForSide(state, fortress.side);
      const blastDoorReduction = hasPerk(perks, 'blast_doors')
        ? 1 - PERK_CATALOG.blast_doors.bonusValue
        : 1;
      const blastDamage = utilityDef.explosionDamage * blastDoorReduction;
      fortress.hp = Math.max(0, fortress.hp - blastDamage);

      const neighbors = fortress.adjacency[room.roomId] ?? [];
      for (const neighborId of neighbors) {
        const neighborRoom = fortress.rooms.find((candidate) => candidate.roomId === neighborId);
        if (neighborRoom && !neighborRoom.isDestroyed) {
          neighborRoom.hp = Math.max(0, neighborRoom.hp - blastDamage * 0.45);
          neighborRoom.fireLevel = Math.min(100, neighborRoom.fireLevel + utilityDef.explosionFire * 55);
          applyRoomDestructionIfNeeded(state, fortress, neighborRoom);
        }
      }

      if (utilityDef.isNuclear) {
        emitParticle(state, 'nuclear_blast', center.x, center.y, 175, '#4ade80', 1.5);
        emitSound(state, 'nuclear_explosion', center.x, 1);
      } else {
        emitParticle(state, 'explosion', center.x, center.y, 85, '#f97316', 1.2);
        emitSound(state, 'explosion', center.x, 0.95);
      }
    }
  }
}

function applyDamageToFortressRoom(
  state: BattleState,
  targetFortress: FortressState,
  targetRoom: RoomState,
  damageImpact: {
    roomDamage: number;
    structuralDamage: number;
    crewDamage: number;
    fireChance: number;
    toxinChance: number;
    empDuration: number;
    shieldDamageMultiplier: number;
    splashRadius?: number;
    isBoardingPod?: boolean;
    boardingCount?: number;
    attackerSide: Side;
  }
): void {
  const center = getRoomCenter(targetRoom);
  const defenderPerks = getPerksForSide(state, targetFortress.side);

  let passThroughRatio = 1;
  if (targetFortress.shieldHp > 0 && damageImpact.roomDamage > 0) {
    const shieldImpact = damageImpact.roomDamage * damageImpact.shieldDamageMultiplier;
    if (targetFortress.shieldHp >= shieldImpact) {
      targetFortress.shieldHp = Math.max(0, targetFortress.shieldHp - shieldImpact);
      targetFortress.shieldRegenDelay = 3.5;
      emitParticle(state, 'shield_hit', center.x, center.y, 52, '#38bdf8', 1);
      emitSound(state, 'shield_absorb', center.x, 0.8);
      return;
    }

    passThroughRatio = (shieldImpact - targetFortress.shieldHp) / Math.max(1, shieldImpact);
    targetFortress.shieldHp = 0;
    targetFortress.shieldRegenDelay = 6.5;
    emitParticle(state, 'shield_hit', center.x, center.y, 68, '#60a5fa', 1.3);
    emitSound(state, 'shield_absorb', center.x, 0.95);
  }

  const effectiveRoomDamage = damageImpact.roomDamage * passThroughRatio;
  const effectiveStructuralDamage = damageImpact.structuralDamage * passThroughRatio;
  const effectiveCrewDamage = damageImpact.crewDamage * passThroughRatio;

  targetRoom.hp = Math.max(0, targetRoom.hp - effectiveRoomDamage);
  targetFortress.hp = Math.max(0, targetFortress.hp - effectiveStructuralDamage);

  for (const soldier of state.soldiers) {
    if (
      soldier.hp > 0 &&
      soldier.currentFortressSide === targetFortress.side &&
      soldier.currentRoomId === targetRoom.roomId
    ) {
      const reducedDamage = effectiveCrewDamage * (1 - soldier.armor);
      soldier.hp = Math.max(0, soldier.hp - reducedDamage);
      if (damageImpact.empDuration > 0) {
        soldier.stunTimer = Math.max(soldier.stunTimer, damageImpact.empDuration * 0.65);
        soldier.activity = 'stunned';
      }
    }
  }

  if ((damageImpact.splashRadius ?? 0) >= NEIGHBOR_SPLASH_RADIUS_THRESHOLD) {
    const blastDoorReduction = hasPerk(defenderPerks, 'blast_doors')
      ? 1 - PERK_CATALOG.blast_doors.bonusValue
      : 1;
    const splashFactor = NEIGHBOR_SPLASH_DAMAGE_RATIO * blastDoorReduction;
    const neighborIds = targetFortress.adjacency[targetRoom.roomId] ?? [];
    for (const neighborId of neighborIds) {
      const neighborRoom = targetFortress.rooms.find(
        (candidate) => candidate.roomId === neighborId
      );
      if (!neighborRoom || neighborRoom.isDestroyed) {
        continue;
      }
      neighborRoom.hp = Math.max(0, neighborRoom.hp - effectiveRoomDamage * splashFactor);
      for (const soldier of state.soldiers) {
        if (
          soldier.hp > 0 &&
          soldier.currentFortressSide === targetFortress.side &&
          soldier.currentRoomId === neighborRoom.roomId
        ) {
          soldier.hp = Math.max(
            0,
            soldier.hp - effectiveCrewDamage * splashFactor * (1 - soldier.armor)
          );
        }
      }
      applyRoomDestructionIfNeeded(state, targetFortress, neighborRoom);
    }
  }

  if (damageImpact.fireChance > 0) {
    const asbestosFactor = hasPerk(defenderPerks, 'asbestos') ? 1 - PERK_CATALOG.asbestos.bonusValue : 1;
    if (nextRandom(state) <= damageImpact.fireChance * asbestosFactor) {
      targetRoom.fireLevel = Math.min(100, targetRoom.fireLevel + 45 * asbestosFactor);
      emitParticle(state, 'fire_ignite', center.x, center.y, 38, '#f97316', 1);
      emitSound(state, 'alarm_fire', center.x, 0.55);
    }
  }

  if (damageImpact.toxinChance > 0) {
    if (nextRandom(state) <= damageImpact.toxinChance) {
      targetRoom.toxinLevel = Math.min(100, targetRoom.toxinLevel + 65);
      emitParticle(state, 'toxin_cloud', center.x, center.y, 44, '#84cc16', 1);
    }
  }

  if (damageImpact.empDuration > 0) {
    targetRoom.empStunTimer = Math.max(targetRoom.empStunTimer, damageImpact.empDuration);
    targetRoom.isPowered = false;
    emitParticle(state, 'emp_pulse', center.x, center.y, 50, '#22d3ee', 1);
    emitSound(state, 'emp_hit', center.x, 0.85);
  } else {
    emitParticle(state, 'explosion', center.x, center.y, 42, '#fb923c', 1);
    emitSound(state, 'explosion', center.x, 0.85);
  }

  if (damageImpact.isBoardingPod && damageImpact.boardingCount && damageImpact.boardingCount > 0) {
    spawnBoardingSoldiers(state, damageImpact.attackerSide, targetRoom, damageImpact.boardingCount);
  }

  applyRoomDestructionIfNeeded(state, targetFortress, targetRoom);
}

function fireWeaponShot(
  state: BattleState,
  attackerFortress: FortressState,
  weaponRoom: RoomState
): void {
  if (!weaponRoom.weapon) {
    return;
  }

  const targetSide = getOpposingSide(attackerFortress.side);
  const targetFortress = getFortress(state, targetSide);
  const targetRoom =
    targetFortress.rooms.find((room) => room.roomId === weaponRoom.weapon?.targetRoomId) ??
    targetFortress.rooms.find((room) => !room.isDestroyed) ??
    targetFortress.rooms[0];

  if (!targetRoom) {
    return;
  }

  const weaponDef = WEAPON_CATALOG[weaponRoom.weapon.weaponId];
  const tierStats = weaponDef.tiers[weaponRoom.weapon.tier];
  const fireMode = getWeaponFireMode(weaponDef.id, weaponRoom.weapon.fireModeId);
  const attackerPerks = getPerksForSide(state, attackerFortress.side);
  const structuralPerkMult = hasPerk(attackerPerks, 'war_hammers')
    ? 1 + PERK_CATALOG.war_hammers.bonusValue
    : 1;

  const startCenter = getRoomCenter(weaponRoom);
  const targetCenter = getRoomCenter(targetRoom);
  const dx = targetCenter.x - startCenter.x;
  const dy = targetCenter.y - startCenter.y;
  weaponRoom.weapon.barrelAngle = Math.atan2(dy, dx);
  weaponRoom.weapon.recoilTimer = 0.32;

  emitParticle(state, 'muzzle_flash', startCenter.x, startCenter.y, 26, fireMode.projectileColor, 1);

  if (weaponDef.isBeam) {
    emitSound(state, 'laser_beam', startCenter.x, 0.9);
    const beamDuration = Math.max(0.5, weaponDef.beamDurationSeconds);
    const totalRoomDamage = tierStats.damage * fireMode.damageMultiplier;
    const totalStructuralDamage =
      tierStats.structuralDamage * fireMode.structuralMultiplier * structuralPerkMult;
    const totalCrewDamage = tierStats.crewDamage * fireMode.crewDamageMultiplier;
    const beam: BeamState = {
      beamId: nextId(state, 'beam'),
      side: attackerFortress.side,
      sourceRoomId: weaponRoom.roomId,
      targetRoomId: targetRoom.roomId,
      startX: startCenter.x,
      startY: startCenter.y,
      endX: targetCenter.x,
      endY: targetCenter.y,
      remainingDuration: weaponDef.beamDurationSeconds,
      totalDuration: weaponDef.beamDurationSeconds,
      damagePerSecond: totalRoomDamage / beamDuration,
      structuralDamagePerSecond: totalStructuralDamage / beamDuration,
      crewDamagePerSecond: totalCrewDamage / beamDuration,
      shieldDamageMultiplier: fireMode.shieldDamageMultiplier,
      firePerSecond: fireMode.fireChance * 32,
      color: fireMode.projectileColor,
      width: weaponDef.id === 'sirius' ? 10 : 6,
    };
    state.beams.push(beam);
    return;
  }

  const soundType: SoundEventType =
    weaponDef.category === 'mortar'
      ? 'mortar_fire'
      : weaponDef.category === 'missile'
        ? 'missile_launch'
        : weaponDef.isEnergy
          ? 'emp_fire'
          : tierStats.damage >= 75
            ? 'heavy_cannon_fire'
            : 'cannon_fire';
  emitSound(state, soundType, startCenter.x, 0.85);

  const isManned = weaponRoom.operatorIds.length > 0;
  const effectiveAccuracy = Math.min(
    1,
    tierStats.accuracy + attackerFortress.radarAccuracyBonus + (isManned ? 0.05 : 0)
  );
  const isMiss = !weaponDef.isEnergy && weaponDef.projectileKind !== 'boarding_icbm' && nextRandom(state) > effectiveAccuracy;
  const damageFactor = isMiss ? 0.25 : 1;

  const distance = Math.hypot(dx, dy);
  const flightDuration = Math.max(0.45, distance / weaponDef.flightSpeed);

  if (targetFortress.hasEarlyWarning) {
    targetRoom.incomingWarningTimer = Math.max(targetRoom.incomingWarningTimer, flightDuration);
  }

  const projectile: ProjectileState = {
    projectileId: nextId(state, 'proj'),
    side: attackerFortress.side,
    kind: weaponDef.projectileKind,
    sourceRoomId: weaponRoom.roomId,
    targetRoomId: targetRoom.roomId,
    startX: startCenter.x,
    startY: startCenter.y,
    targetX: targetCenter.x + (isMiss ? (nextRandom(state) - 0.5) * 60 : 0),
    targetY: targetCenter.y + (isMiss ? (nextRandom(state) - 0.5) * 30 : 0),
    x: startCenter.x,
    y: startCenter.y,
    vx: dx / flightDuration,
    vy: dy / flightDuration,
    arcHeight: weaponDef.arcHeight,
    progress: 0,
    flightDuration,
    damage: tierStats.damage * fireMode.damageMultiplier * damageFactor,
    structuralDamage: tierStats.structuralDamage * fireMode.structuralMultiplier * structuralPerkMult * damageFactor,
    crewDamage: tierStats.crewDamage * fireMode.crewDamageMultiplier * damageFactor,
    fireChance: isMiss ? 0 : fireMode.fireChance,
    toxinChance: isMiss ? 0 : fireMode.toxinChance,
    empDuration: isMiss ? 0 : fireMode.empDuration,
    shieldDamageMultiplier: fireMode.shieldDamageMultiplier,
    splashRadius: weaponDef.splashRadius,
    hp: weaponDef.projectileHp,
    isEnergy: weaponDef.isEnergy,
    isInterceptable: weaponDef.isInterceptable,
    isBoardingPod: weaponDef.projectileKind === 'boarding_icbm',
    boardingCount: fireMode.boardingCount ?? 0,
    color: fireMode.projectileColor,
  };

  state.projectiles.push(projectile);
}

function stepFortressWeapons(
  state: BattleState,
  fortress: FortressState,
  deltaSeconds: number
): void {
  const perks = getPerksForSide(state, fortress.side);
  const hasAutoloaders = hasPerk(perks, 'autoloaders');
  const hasLastStand = hasPerk(perks, 'last_stand') && fortress.hp / fortress.maxHp < 0.35;

  const syncedOperationalWeapons = fortress.rooms.filter(
    (room) =>
      room.kind === 'weapon' &&
      room.weapon &&
      room.weapon.isVolleySynced &&
      !room.isDestroyed &&
      room.isPowered &&
      room.empStunTimer <= 0 &&
      !room.weapon.isHoldFire &&
      room.weapon.targetRoomId !== null
  );
  const areAllSyncedReady =
    syncedOperationalWeapons.length > 0 &&
    syncedOperationalWeapons.every((room) => (room.weapon?.reloadProgress ?? 0) >= 1);

  for (const room of fortress.rooms) {
    if (room.incomingWarningTimer > 0) {
      room.incomingWarningTimer = Math.max(0, room.incomingWarningTimer - deltaSeconds);
    }
    if (room.abilityCooldown > 0) {
      room.abilityCooldown = Math.max(0, room.abilityCooldown - deltaSeconds);
    }
    if (room.empStunTimer > 0) {
      room.empStunTimer = Math.max(0, room.empStunTimer - deltaSeconds);
    }

    if (room.kind !== 'weapon' || !room.weapon) {
      continue;
    }

    if (room.weapon.recoilTimer > 0) {
      room.weapon.recoilTimer = Math.max(0, room.weapon.recoilTimer - deltaSeconds);
    }

    if (room.isDestroyed || !room.isPowered || room.empStunTimer > 0) {
      continue;
    }

    const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
    const tierStats = weaponDef.tiers[room.weapon.tier];
    const fireMode = getWeaponFireMode(weaponDef.id, room.weapon.fireModeId);

    if (room.weapon.burstRemaining > 0) {
      room.weapon.burstTimer -= deltaSeconds;
      if (room.weapon.burstTimer <= 0) {
        room.weapon.burstRemaining -= 1;
        room.weapon.burstTimer = tierStats.burstIntervalSeconds;
        fireWeaponShot(state, fortress, room);
      }
      continue;
    }

    let speedMultiplier = 1;
    if (room.operatorIds.length > 0) {
      speedMultiplier += OPERATOR_EFFICIENCY_BONUS;
    }
    if (hasAutoloaders && (weaponDef.category === 'cannon' || weaponDef.category === 'mortar')) {
      speedMultiplier += PERK_CATALOG.autoloaders.bonusValue;
    }
    if (hasLastStand) {
      speedMultiplier += PERK_CATALOG.last_stand.bonusValue;
    }
    if (!weaponDef.isEnergy) {
      speedMultiplier *= fortress.ammoReloadMultiplier;
    }

    const effectiveDuration = (tierStats.reloadSeconds * fireMode.reloadMultiplier) / Math.max(0.1, speedMultiplier);
    room.weapon.reloadDuration = effectiveDuration;
    room.weapon.reloadProgress = Math.min(1, room.weapon.reloadProgress + deltaSeconds / effectiveDuration);

    const canFireNow =
      room.weapon.reloadProgress >= 1 &&
      !room.weapon.isHoldFire &&
      room.weapon.targetRoomId !== null &&
      (!room.weapon.isVolleySynced || areAllSyncedReady);

    if (canFireNow) {
      const burstCount = fireMode.burstCountOverride ?? tierStats.burstCount;
      room.weapon.reloadProgress = 0;
      room.weapon.burstRemaining = Math.max(0, burstCount - 1);
      room.weapon.burstTimer = tierStats.burstIntervalSeconds;
      fireWeaponShot(state, fortress, room);
    }
  }
}

function stepFortressShield(
  state: BattleState,
  fortress: FortressState,
  deltaSeconds: number
): void {
  if (fortress.shieldMaxHp <= 0) {
    fortress.shieldHp = 0;
    return;
  }

  if (fortress.shieldRegenDelay > 0) {
    fortress.shieldRegenDelay = Math.max(0, fortress.shieldRegenDelay - deltaSeconds);
    return;
  }

  const perks = getPerksForSide(state, fortress.side);
  const perkMult = hasPerk(perks, 'hex_aegis') ? 1 + PERK_CATALOG.hex_aegis.bonusValue : 1;
  let totalRegenPerSecond = 0;

  for (const room of fortress.rooms) {
    if (room.utilityId === 'kinetic_shield' && room.isPowered && !room.isDestroyed) {
      const tierStats = UTILITY_CATALOG.kinetic_shield.tiers[room.utilityTier];
      const manningMult = room.operatorIds.length > 0 ? 1 + OPERATOR_EFFICIENCY_BONUS : 1;
      totalRegenPerSecond += tierStats.shieldRegenPerSecond * manningMult * perkMult;
    }
  }

  fortress.shieldHp = Math.min(fortress.shieldMaxHp, fortress.shieldHp + totalRegenPerSecond * deltaSeconds);
}

function stepDefenseTurrets(
  state: BattleState,
  fortress: FortressState,
  deltaSeconds: number
): void {
  for (const turret of fortress.defenseTurrets) {
    if (turret.muzzleFlashTimer > 0) {
      turret.muzzleFlashTimer = Math.max(0, turret.muzzleFlashTimer - deltaSeconds);
    }
    if (turret.cooldownTimer > 0) {
      turret.cooldownTimer = Math.max(0, turret.cooldownTimer - deltaSeconds);
    }
    if (turret.isDestroyed || !turret.isPowered || turret.cooldownTimer > 0) {
      continue;
    }

    const turretDef = DEFENSE_TURRET_CATALOG[turret.definitionId];
    const turretCenterX = turret.worldX + turret.worldWidth * 0.5;
    const turretCenterY = turret.worldY + turret.worldHeight * 0.5;

    if (turretDef.canTargetAirships) {
      const hostileAirship = state.airships.find(
        (airship) =>
          airship.side !== turret.side &&
          airship.state === 'approaching' &&
          Math.hypot(airship.x - turretCenterX, airship.y - turretCenterY) <= turretDef.interceptRadius * 1.45
      );
      if (hostileAirship) {
        turret.cooldownTimer = turretDef.cooldownSeconds;
        turret.muzzleFlashTimer = 0.22;
        turret.barrelAngle = Math.atan2(hostileAirship.y - turretCenterY, hostileAirship.x - turretCenterX);
        hostileAirship.hp -= turretDef.interceptDamage * turret.auraBoostMultiplier;
        emitParticle(
          state,
          turret.definitionId === 'laser_defense' ? 'laser_intercept' : 'flak_burst',
          turretCenterX,
          turretCenterY,
          28,
          turretDef.accentColor,
          1,
          hostileAirship.x,
          hostileAirship.y
        );
        emitSound(
          state,
          turret.definitionId === 'laser_defense'
            ? 'laser_intercept'
            : turret.definitionId === 'flak'
              ? 'flak_burst'
              : 'autocannon_burst',
          turretCenterX,
          0.7
        );
        if (hostileAirship.hp <= 0) {
          hostileAirship.state = 'destroyed';
          emitParticle(state, 'airship_crash', hostileAirship.x, hostileAirship.y, 65, '#f97316', 1.2);
          emitSound(state, 'explosion', hostileAirship.x, 0.95);
        }
        continue;
      }
    }

    const candidateProjectile = state.projectiles.find((projectile) => {
      if (
        projectile.side === turret.side ||
        projectile.isEnergy ||
        !projectile.isInterceptable ||
        projectile.hp <= 0
      ) {
        return false;
      }
      const distance = Math.hypot(projectile.x - turretCenterX, projectile.y - turretCenterY);
      return distance <= turretDef.interceptRadius || projectile.progress >= 0.72;
    });

    if (!candidateProjectile) {
      turret.targetProjectileId = null;
      continue;
    }

    turret.targetProjectileId = candidateProjectile.projectileId;
    turret.cooldownTimer = turretDef.cooldownSeconds;
    turret.muzzleFlashTimer = 0.22;
    turret.barrelAngle = Math.atan2(
      candidateProjectile.y - turretCenterY,
      candidateProjectile.x - turretCenterX
    );

    const effectiveChance = Math.min(0.96, turretDef.interceptChance * turret.auraBoostMultiplier);
    if (nextRandom(state) <= effectiveChance) {
      candidateProjectile.hp -= turretDef.interceptDamage * turret.auraBoostMultiplier;
    }

    emitParticle(
      state,
      turret.definitionId === 'laser_defense' ? 'laser_intercept' : 'flak_burst',
      turret.definitionId === 'laser_defense' ? turretCenterX : candidateProjectile.x,
      turret.definitionId === 'laser_defense' ? turretCenterY : candidateProjectile.y,
      32,
      turretDef.accentColor,
      1,
      candidateProjectile.x,
      candidateProjectile.y
    );
    emitSound(
      state,
      turret.definitionId === 'laser_defense'
        ? 'laser_intercept'
        : turret.definitionId === 'flak'
          ? 'flak_burst'
          : 'autocannon_burst',
      turretCenterX,
      0.65
    );
  }
}

function stepProjectilesAndBeams(state: BattleState, deltaSeconds: number): void {
  const remainingProjectiles: ProjectileState[] = [];

  for (const projectile of state.projectiles) {
    if (projectile.hp <= 0) {
      continue;
    }

    projectile.progress += deltaSeconds / projectile.flightDuration;
    const t = Math.min(1, projectile.progress);
    projectile.x = projectile.startX + (projectile.targetX - projectile.startX) * t;
    projectile.y =
      projectile.startY +
      (projectile.targetY - projectile.startY) * t -
      4 * projectile.arcHeight * t * (1 - t);
    projectile.vx = (projectile.targetX - projectile.startX) / projectile.flightDuration;
    projectile.vy =
      (projectile.targetY - projectile.startY) / projectile.flightDuration -
      (4 * projectile.arcHeight * (1 - 2 * t)) / projectile.flightDuration;

    if (projectile.progress >= 1) {
      const targetFortress = getFortress(state, getOpposingSide(projectile.side));
      const targetRoom =
        targetFortress.rooms.find((room) => room.roomId === projectile.targetRoomId) ??
        targetFortress.rooms[0];

      if (targetRoom) {
        applyDamageToFortressRoom(state, targetFortress, targetRoom, {
          roomDamage: projectile.damage,
          structuralDamage: projectile.structuralDamage,
          crewDamage: projectile.crewDamage,
          fireChance: projectile.fireChance,
          toxinChance: projectile.toxinChance,
          empDuration: projectile.empDuration,
          shieldDamageMultiplier: projectile.shieldDamageMultiplier,
          isBoardingPod: projectile.isBoardingPod,
          boardingCount: projectile.boardingCount,
          attackerSide: projectile.side,
        });
      }
      continue;
    }

    remainingProjectiles.push(projectile);
  }

  state.projectiles = remainingProjectiles;

  const remainingBeams: BeamState[] = [];
  for (const beam of state.beams) {
    beam.remainingDuration -= deltaSeconds;
    const targetFortress = getFortress(state, getOpposingSide(beam.side));
    const targetRoom = targetFortress.rooms.find((room) => room.roomId === beam.targetRoomId);

    if (targetRoom) {
      const tickDamage = beam.damagePerSecond * deltaSeconds;
      if (targetFortress.shieldHp > 0) {
        const shieldHit = tickDamage * 1.3;
        targetFortress.shieldHp = Math.max(0, targetFortress.shieldHp - shieldHit);
        targetFortress.shieldRegenDelay = 3.5;
      } else {
        targetRoom.hp = Math.max(0, targetRoom.hp - tickDamage);
        targetFortress.hp = Math.max(0, targetFortress.hp - tickDamage * 0.85);
        targetRoom.fireLevel = Math.min(100, targetRoom.fireLevel + beam.firePerSecond * deltaSeconds);
        for (const soldier of state.soldiers) {
          if (
            soldier.hp > 0 &&
            soldier.currentFortressSide === targetFortress.side &&
            soldier.currentRoomId === targetRoom.roomId
          ) {
            soldier.hp = Math.max(0, soldier.hp - tickDamage * 0.45 * (1 - soldier.armor));
          }
        }
        applyRoomDestructionIfNeeded(state, targetFortress, targetRoom);
      }
    }

    if (beam.remainingDuration > 0) {
      remainingBeams.push(beam);
    }
  }
  state.beams = remainingBeams;
}

function stepAirships(state: BattleState, deltaSeconds: number): void {
  const activeAirships: AirshipState[] = [];

  for (const airship of state.airships) {
    if (airship.state === 'destroyed') {
      continue;
    }

    const direction = airship.state === 'approaching'
      ? Math.sign(airship.targetX - airship.x)
      : Math.sign(airship.startX - airship.x);
    airship.x += direction * airship.speed * deltaSeconds;

    if (airship.state === 'approaching') {
      const reachedTarget =
        (direction >= 0 && airship.x >= airship.targetX) ||
        (direction <= 0 && airship.x <= airship.targetX);
      if (reachedTarget) {
        const targetFortress = getFortress(state, getOpposingSide(airship.side));
        const targetRoom =
          targetFortress.rooms.find((room) => room.roomId === airship.targetRoomId) ??
          targetFortress.rooms[0];
        if (targetRoom) {
          spawnBoardingSoldiers(state, airship.side, targetRoom, airship.boardingCount);
        }
        airship.state = 'returning';
      }
      activeAirships.push(airship);
    } else if (airship.state === 'returning') {
      const reachedHome =
        (direction >= 0 && airship.x >= airship.startX) ||
        (direction <= 0 && airship.x <= airship.startX);
      if (!reachedHome) {
        activeAirships.push(airship);
      }
    }
  }

  state.airships = activeAirships;
}

function stepHazards(
  state: BattleState,
  fortress: FortressState,
  deltaSeconds: number
): void {
  const perks = getPerksForSide(state, fortress.side);
  const asbestosFactor = hasPerk(perks, 'asbestos') ? 1 - PERK_CATALOG.asbestos.bonusValue : 1;
  const microfiltrationBonus = hasPerk(perks, 'microfiltration') ? PERK_CATALOG.microfiltration.bonusValue : 0;
  const blastDoorSpreadFactor = hasPerk(perks, 'blast_doors') ? 1 - PERK_CATALOG.blast_doors.bonusValue : 1;

  for (const room of fortress.rooms) {
    if (room.fireLevel > 0) {
      const intensity = room.fireLevel / 100;
      const roomFireDamage = 4.5 * intensity * asbestosFactor * deltaSeconds;
      room.hp = Math.max(0, room.hp - roomFireDamage);
      fortress.hp = Math.max(0, fortress.hp - 1.4 * intensity * asbestosFactor * deltaSeconds);
      room.fireLevel = Math.min(100, room.fireLevel + 2.2 * asbestosFactor * deltaSeconds);

      if (room.fireLevel >= 55 && nextRandom(state) < 0.08 * blastDoorSpreadFactor * deltaSeconds) {
        const neighbors = fortress.adjacency[room.roomId] ?? [];
        if (neighbors.length > 0) {
          const neighborId = neighbors[Math.floor(nextRandom(state) * neighbors.length)];
          const neighborRoom = fortress.rooms.find((candidate) => candidate.roomId === neighborId);
          if (neighborRoom && neighborRoom.fireLevel < 25) {
            neighborRoom.fireLevel = Math.min(100, neighborRoom.fireLevel + 22);
          }
        }
      }

      for (const soldier of state.soldiers) {
        if (
          soldier.hp > 0 &&
          soldier.currentFortressSide === fortress.side &&
          soldier.currentRoomId === room.roomId
        ) {
          soldier.hp = Math.max(
            0,
            soldier.hp - 5.5 * intensity * asbestosFactor * (1 - soldier.armor * 0.5) * deltaSeconds
          );
        }
      }

      applyRoomDestructionIfNeeded(state, fortress, room);
    }

    if (room.toxinLevel > 0) {
      const intensity = room.toxinLevel / 100;
      for (const soldier of state.soldiers) {
        if (
          soldier.hp > 0 &&
          soldier.currentFortressSide === fortress.side &&
          soldier.currentRoomId === room.roomId
        ) {
          const toxinDamage = 7.5 * intensity * (1 - microfiltrationBonus) * deltaSeconds;
          soldier.hp = Math.max(0, soldier.hp - toxinDamage);
        }
      }
      room.toxinLevel = Math.max(0, room.toxinLevel - 4.5 * (1 + microfiltrationBonus) * deltaSeconds);
    }
  }
}

function stepSoldiers(state: BattleState, deltaSeconds: number): void {
  for (const soldier of state.soldiers) {
    if (soldier.hp <= 0) {
      continue;
    }

    if (soldier.attackCooldown > 0) {
      soldier.attackCooldown = Math.max(0, soldier.attackCooldown - deltaSeconds);
    }

    if (soldier.stunTimer > 0) {
      soldier.stunTimer = Math.max(0, soldier.stunTimer - deltaSeconds);
      soldier.activity = 'stunned';
      continue;
    }

    const currentFortress = getFortress(state, soldier.currentFortressSide);
    const perks = getPerksForSide(state, soldier.side);
    const jackbootsMult = hasPerk(perks, 'jackboots') ? 1 + PERK_CATALOG.jackboots.bonusValue : 1;

    if (soldier.pathRoomIds.length > 0) {
      const nextRoomId = soldier.pathRoomIds[0];
      const nextRoom = currentFortress.rooms.find((room) => room.roomId === nextRoomId);
      if (!nextRoom) {
        soldier.pathRoomIds = [];
        soldier.targetRoomId = null;
        continue;
      }

      const destination = getRoomFloorAnchor(nextRoom);
      const dx = destination.x - soldier.x;
      const dy = destination.y - soldier.y;
      const distance = Math.hypot(dx, dy);
      const stepDistance = SOLDIER_MOVE_SPEED * jackbootsMult * deltaSeconds;

      soldier.activity = 'moving';
      if (Math.abs(dx) > 1) {
        soldier.facing = dx > 0 ? 1 : -1;
      }

      if (distance <= stepDistance) {
        soldier.x = destination.x;
        soldier.y = destination.y;
        soldier.currentRoomId = nextRoom.roomId;
        soldier.pathRoomIds.shift();
        if (soldier.pathRoomIds.length === 0) {
          soldier.targetRoomId = null;
        }
      } else {
        soldier.x += (dx / distance) * stepDistance;
        soldier.y += (dy / distance) * stepDistance;
      }
      continue;
    }

    const currentRoom = currentFortress.rooms.find((room) => room.roomId === soldier.currentRoomId);
    if (!currentRoom) {
      soldier.activity = 'idle';
      continue;
    }

    const hostilesInRoom = state.soldiers.filter(
      (other) =>
        other.hp > 0 &&
        other.side !== soldier.side &&
        other.currentFortressSide === soldier.currentFortressSide &&
        other.currentRoomId === soldier.currentRoomId
    );

    if (hostilesInRoom.length > 0) {
      soldier.activity = 'fighting';
      if (soldier.attackCooldown <= 0) {
        const targetSoldier = hostilesInRoom[0];
        const armoryAttackMult = soldier.armor > 0 ? 1.3 : 1;
        const hitDamage = SOLDIER_MELEE_DAMAGE * armoryAttackMult * (1 - targetSoldier.armor);
        targetSoldier.hp = Math.max(0, targetSoldier.hp - hitDamage);
        soldier.attackCooldown = SOLDIER_MELEE_COOLDOWN;
      }
      continue;
    }

    const toxinWorkPenalty = currentRoom.toxinLevel > 15 ? 0.6 : 1;

    if (soldier.currentFortressSide !== soldier.side) {
      soldier.activity = 'fighting';
      if (!currentRoom.isDestroyed) {
        currentRoom.hp = Math.max(0, currentRoom.hp - 14 * deltaSeconds);
        currentFortress.hp = Math.max(0, currentFortress.hp - 6 * deltaSeconds);
        applyRoomDestructionIfNeeded(state, currentFortress, currentRoom);
      } else {
        const nextIntactRoom = currentFortress.rooms.find((room) => !room.isDestroyed);
        if (nextIntactRoom) {
          orderSoldierToRoomInternal(state, soldier.soldierId, nextIntactRoom.roomId);
        } else {
          currentFortress.hp = Math.max(0, currentFortress.hp - 12 * deltaSeconds);
        }
      }
      continue;
    }

    if (currentRoom.fireLevel > 0) {
      soldier.activity = 'extinguishing';
      currentRoom.fireLevel = Math.max(
        0,
        currentRoom.fireLevel - SOLDIER_EXTINGUISH_RATE * toxinWorkPenalty * deltaSeconds
      );
      continue;
    }

    if (currentRoom.hp < currentRoom.maxHp || currentRoom.isDestroyed) {
      soldier.activity = 'repairing';
      currentRoom.hp = Math.min(
        currentRoom.maxHp,
        currentRoom.hp + SOLDIER_REPAIR_RATE * jackbootsMult * toxinWorkPenalty * deltaSeconds
      );
      if (currentRoom.isDestroyed && currentRoom.hp >= currentRoom.maxHp * 0.35) {
        currentRoom.isDestroyed = false;
      }
      continue;
    }

    if (
      currentRoom.utilityId === 'medbay' &&
      currentRoom.isPowered &&
      !currentRoom.isDestroyed &&
      soldier.hp < soldier.maxHp
    ) {
      soldier.activity = 'healing';
      const healRate = UTILITY_CATALOG.medbay.tiers[currentRoom.utilityTier].healPerSecond;
      soldier.hp = Math.min(soldier.maxHp, soldier.hp + healRate * deltaSeconds);
      continue;
    }

    soldier.activity = 'manning';
  }

  state.soldiers = state.soldiers.filter((soldier) => soldier.hp > 0);
}

function buildOutcome(
  state: BattleState,
  winner: Side,
  victoryType: VictoryType
): BattleOutcome {
  const playerCrewRemaining = state.soldiers.filter((soldier) => soldier.side === 'player' && soldier.hp > 0).length;
  const playerLayout = FORTRESS_LAYOUTS[state.playerFortress.fortressId];
  const baseCredits = 200 + state.missionNumber * 95;
  const baseXp = 110 + state.missionNumber * 60;
  const medals: string[] = [];

  if (winner === 'player') {
    if (victoryType === 'takeover') {
      medals.push('Абордажный захват');
    } else if (victoryType === 'attrition') {
      medals.push('Тотальное истощение');
    }
    if (state.playerFortress.hp >= state.playerFortress.maxHp * 0.8) {
      medals.push('Несокрушимый бастион');
    }
    if (playerCrewRemaining >= playerLayout.crewCapacity) {
      medals.push('Без потерь');
    }
    if (state.elapsedSeconds <= 95) {
      medals.push('Молниеносный штурм');
    }
  }

  const takeoverBonus = victoryType === 'takeover' ? 1.25 : 1;
  return {
    winner,
    victoryType,
    durationSeconds: Math.round(state.elapsedSeconds),
    playerHpRemaining: Math.round(state.playerFortress.hp),
    playerMaxHp: state.playerFortress.maxHp,
    playerCrewRemaining,
    playerCrewTotal: playerLayout.crewCapacity,
    enemyHpRemaining: Math.round(state.enemyFortress.hp),
    creditsEarned: Math.round(baseCredits * takeoverBonus + medals.length * 45),
    xpEarned: Math.round(baseXp * takeoverBonus + medals.length * 30),
    medals,
  };
}

function evaluateVictoryConditions(state: BattleState): void {
  if (state.outcome !== null) {
    return;
  }

  if (state.enemyFortress.hp <= 0) {
    state.outcome = buildOutcome(state, 'player', 'annihilation');
    emitSound(state, 'victory', WORLD_WIDTH * 0.5, 1);
    return;
  }

  if (state.playerFortress.hp <= 0) {
    state.outcome = buildOutcome(state, 'enemy', 'annihilation');
    emitSound(state, 'defeat', WORLD_WIDTH * 0.5, 1);
    return;
  }

  const aliveEnemyCrew = state.soldiers.filter((soldier) => soldier.side === 'enemy' && soldier.hp > 0);
  const alivePlayerCrew = state.soldiers.filter((soldier) => soldier.side === 'player' && soldier.hp > 0);

  if (aliveEnemyCrew.length === 0) {
    const hasPlayerBoarders = alivePlayerCrew.some((soldier) => soldier.currentFortressSide === 'enemy');
    state.outcome = buildOutcome(state, 'player', hasPlayerBoarders ? 'takeover' : 'attrition');
    emitSound(state, 'victory', WORLD_WIDTH * 0.5, 1);
    return;
  }

  if (alivePlayerCrew.length === 0) {
    const hasEnemyBoarders = aliveEnemyCrew.some((soldier) => soldier.currentFortressSide === 'player');
    state.outcome = buildOutcome(state, 'enemy', hasEnemyBoarders ? 'takeover' : 'attrition');
    emitSound(state, 'defeat', WORLD_WIDTH * 0.5, 1);
  }
}

export function stepBattleState(state: BattleState, rawDeltaSeconds: number): BattleState {
  if (state.isPaused || state.outcome !== null || rawDeltaSeconds <= 0) {
    return state;
  }

  const deltaSeconds = Math.min(MAX_STEP_DELTA, rawDeltaSeconds) * state.speed;
  state.elapsedSeconds += deltaSeconds;

  recalculateFortressEconomy(state.playerFortress, state.playerPerks, state.soldiers);
  recalculateFortressEconomy(state.enemyFortress, state.enemyPerks, state.soldiers);

  stepEnemyCommanderAi(state, deltaSeconds, {
    orderSoldierToRoom: orderSoldierToRoomInternal,
    activateScrambler: activateScramblerInternal,
    launchAirship: launchAirshipInternal,
    setRoomPowerRequested: (battleState, roomId, isRequested) => {
      const targetRoom = battleState.enemyFortress.rooms.find((room) => room.roomId === roomId);
      if (targetRoom) {
        targetRoom.isPowerRequested = isRequested;
      }
    },
  });

  stepFortressWeapons(state, state.playerFortress, deltaSeconds);
  stepFortressWeapons(state, state.enemyFortress, deltaSeconds);

  stepFortressShield(state, state.playerFortress, deltaSeconds);
  stepFortressShield(state, state.enemyFortress, deltaSeconds);

  stepDefenseTurrets(state, state.playerFortress, deltaSeconds);
  stepDefenseTurrets(state, state.enemyFortress, deltaSeconds);

  stepProjectilesAndBeams(state, deltaSeconds);
  stepAirships(state, deltaSeconds);

  stepHazards(state, state.playerFortress, deltaSeconds);
  stepHazards(state, state.enemyFortress, deltaSeconds);

  stepSoldiers(state, deltaSeconds);

  recalculateFortressEconomy(state.playerFortress, state.playerPerks, state.soldiers);
  recalculateFortressEconomy(state.enemyFortress, state.enemyPerks, state.soldiers);

  evaluateVictoryConditions(state);

  return state;
}

export function dispatchBattleAction(state: BattleState, action: BattleAction): BattleState {
  switch (action.type) {
    case 'toggle_pause':
      state.isPaused = !state.isPaused;
      emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.45);
      return state;

    case 'set_pause':
      state.isPaused = action.isPaused;
      return state;

    case 'set_speed':
      state.speed = action.speed;
      emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.45);
      return state;

    case 'select_weapon_room':
      state.selectedWeaponRoomId = action.roomId;
      return state;

    case 'set_weapon_target': {
      const room = state.playerFortress.rooms.find((candidate) => candidate.roomId === action.weaponRoomId);
      if (room?.weapon) {
        room.weapon.targetRoomId = action.targetRoomId;
        emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.45);
      }
      return state;
    }

    case 'focus_fire_all': {
      for (const room of state.playerFortress.rooms) {
        if (room.weapon && !room.isDestroyed) {
          room.weapon.targetRoomId = action.targetRoomId;
        }
      }
      emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.5);
      return state;
    }

    case 'toggle_weapon_hold_fire': {
      const room = state.playerFortress.rooms.find((candidate) => candidate.roomId === action.weaponRoomId);
      if (room?.weapon) {
        room.weapon.isHoldFire = !room.weapon.isHoldFire;
        emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.4);
      }
      return state;
    }

    case 'set_all_hold_fire': {
      for (const room of state.playerFortress.rooms) {
        if (room.weapon) {
          room.weapon.isHoldFire = action.isHoldFire;
        }
      }
      emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.45);
      return state;
    }

    case 'toggle_weapon_volley_sync': {
      const room = state.playerFortress.rooms.find((candidate) => candidate.roomId === action.weaponRoomId);
      if (room?.weapon) {
        room.weapon.isVolleySynced = !room.weapon.isVolleySynced;
        emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.4);
      }
      return state;
    }

    case 'fire_synced_volley': {
      for (const room of state.playerFortress.rooms) {
        if (
          room.weapon &&
          room.weapon.isVolleySynced &&
          room.weapon.reloadProgress >= 1 &&
          room.isPowered &&
          !room.isDestroyed &&
          room.weapon.targetRoomId
        ) {
          const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
          const tierStats = weaponDef.tiers[room.weapon.tier];
          const fireMode = getWeaponFireMode(weaponDef.id, room.weapon.fireModeId);
          const burstCount = fireMode.burstCountOverride ?? tierStats.burstCount;
          room.weapon.reloadProgress = 0;
          room.weapon.burstRemaining = Math.max(0, burstCount - 1);
          room.weapon.burstTimer = tierStats.burstIntervalSeconds;
          fireWeaponShot(state, state.playerFortress, room);
        }
      }
      return state;
    }

    case 'set_weapon_fire_mode': {
      const room = state.playerFortress.rooms.find((candidate) => candidate.roomId === action.weaponRoomId);
      if (room?.weapon) {
        const definition = WEAPON_CATALOG[room.weapon.weaponId];
        if (definition.fireModes.some((mode) => mode.id === action.fireModeId)) {
          room.weapon.fireModeId = action.fireModeId;
          recalculateFortressEconomy(state.playerFortress, state.playerPerks, state.soldiers);
          emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.4);
        }
      }
      return state;
    }

    case 'toggle_room_power': {
      const room = state.playerFortress.rooms.find((candidate) => candidate.roomId === action.roomId);
      if (room) {
        room.isPowerRequested = !room.isPowerRequested;
        recalculateFortressEconomy(state.playerFortress, state.playerPerks, state.soldiers);
        emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.4);
      }
      return state;
    }

    case 'select_soldiers':
      state.selectedSoldierIds = action.soldierIds.filter((soldierId) =>
        state.soldiers.some((soldier) => soldier.soldierId === soldierId && soldier.side === 'player')
      );
      return state;

    case 'order_soldiers_to_room': {
      for (const soldierId of action.soldierIds) {
        orderSoldierToRoomInternal(state, soldierId, action.targetRoomId);
      }
      emitSound(state, 'ui_click', WORLD_WIDTH * 0.5, 0.4);
      return state;
    }

    case 'activate_scrambler':
      activateScramblerInternal(state, action.roomId);
      return state;

    case 'launch_airship':
      launchAirshipInternal(state, action.roomId, action.targetRoomId);
      return state;

    case 'drain_events':
      state.visualEvents = [];
      state.soundEvents = [];
      return state;
  }
}

function buildFortressHudSummary(state: BattleState, fortress: FortressState): HudFortressSummary {
  const crewAlive = state.soldiers.filter((soldier) => soldier.side === fortress.side && soldier.hp > 0).length;
  const layout = FORTRESS_LAYOUTS[fortress.fortressId];

  return {
    name: fortress.name,
    hp: Math.round(fortress.hp),
    maxHp: fortress.maxHp,
    powerProduced: fortress.powerProduced,
    powerConsumed: fortress.powerConsumed,
    powerNet: fortress.powerNet,
    ammoProduced: fortress.ammoProduced,
    ammoConsumed: fortress.ammoConsumed,
    ammoDeficitLevel: fortress.ammoDeficitLevel,
    ammoReloadMultiplier: fortress.ammoReloadMultiplier,
    shieldHp: Math.round(fortress.shieldHp),
    shieldMaxHp: fortress.shieldMaxHp,
    crewAlive,
    crewTotal: Math.max(crewAlive, layout.crewCapacity),
  };
}

export function computeHudSnapshot(state: BattleState): HudSnapshot {
  const weapons: HudWeaponSummary[] = state.playerFortress.rooms
    .filter((room): room is RoomState & { weapon: NonNullable<RoomState['weapon']> } => Boolean(room.weapon))
    .map((room) => {
      const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
      return {
        roomId: room.roomId,
        slotId: room.slotId,
        weaponId: room.weapon.weaponId,
        name: weaponDef.name,
        shortName: weaponDef.shortName,
        tier: room.weapon.tier,
        reloadRatio: room.weapon.reloadProgress,
        isReady: room.weapon.reloadProgress >= 1,
        isPowered: room.isPowered,
        isDestroyed: room.isDestroyed,
        isHoldFire: room.weapon.isHoldFire,
        isVolleySynced: room.weapon.isVolleySynced,
        isManned: room.operatorIds.length > 0,
        fireModeId: room.weapon.fireModeId,
        targetRoomId: room.weapon.targetRoomId,
        empStunTimer: room.empStunTimer,
      };
    });

  const abilities: HudAbilitySummary[] = state.playerFortress.rooms
    .filter((room) => room.utilityId !== null && UTILITY_CATALOG[room.utilityId].hasActiveAbility)
    .map((room) => {
      const utilityDef = UTILITY_CATALOG[room.utilityId!];
      return {
        roomId: room.roomId,
        utilityId: room.utilityId!,
        name: utilityDef.abilityName ?? utilityDef.name,
        cooldownRemaining: Math.ceil(room.abilityCooldown),
        cooldownMax: room.abilityMaxCooldown,
        isReady: room.abilityCooldown <= 0 && room.isPowered && !room.isDestroyed,
        isPowered: room.isPowered,
        isDestroyed: room.isDestroyed,
      };
    });

  const soldiers: HudSoldierSummary[] = state.soldiers
    .filter((soldier) => soldier.side === 'player')
    .map((soldier) => ({
      soldierId: soldier.soldierId,
      name: soldier.name,
      hp: Math.round(soldier.hp),
      maxHp: soldier.maxHp,
      currentFortressSide: soldier.currentFortressSide,
      currentRoomId: soldier.currentRoomId,
      activity: soldier.activity,
      isSelected: state.selectedSoldierIds.includes(soldier.soldierId),
    }));

  return {
    missionNumber: state.missionNumber,
    missionTitle: state.missionTitle,
    enemyCommander: state.enemyCommander,
    elapsedSeconds: Math.floor(state.elapsedSeconds),
    isPaused: state.isPaused,
    speed: state.speed,
    player: buildFortressHudSummary(state, state.playerFortress),
    enemy: buildFortressHudSummary(state, state.enemyFortress),
    weapons,
    abilities,
    soldiers,
    selectedWeaponRoomId: state.selectedWeaponRoomId,
    outcome: state.outcome,
  };
}
