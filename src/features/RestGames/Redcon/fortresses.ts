import {
  FORTRESS_CELL_GAP_X,
  FORTRESS_CELL_GAP_Y,
  FORTRESS_CELL_HEIGHT,
  FORTRESS_CELL_WIDTH,
  WORLD_GROUND_Y,
  WORLD_WIDTH,
} from './types';
import type {
  FortressId,
  FortressLayoutDefinition,
  FortressLoadout,
  RoomSlotDefinition,
  Side,
  SlotKind,
} from './types';

const PLAYER_FORTRESS_ORIGIN_X = 88;

function createSlot(
  slotId: string,
  kind: SlotKind,
  col: number,
  row: number,
  widthUnits = 1,
  heightUnits = 1
): RoomSlotDefinition {
  const worldWidth = widthUnits * FORTRESS_CELL_WIDTH + (widthUnits - 1) * FORTRESS_CELL_GAP_X;
  const worldHeight = kind === 'defense'
    ? 44
    : heightUnits * FORTRESS_CELL_HEIGHT + (heightUnits - 1) * FORTRESS_CELL_GAP_Y;
  const worldX = PLAYER_FORTRESS_ORIGIN_X + col * (FORTRESS_CELL_WIDTH + FORTRESS_CELL_GAP_X);
  const worldY = kind === 'defense'
    ? WORLD_GROUND_Y - row * (FORTRESS_CELL_HEIGHT + FORTRESS_CELL_GAP_Y) - worldHeight - 4
    : WORLD_GROUND_Y - (row + heightUnits) * FORTRESS_CELL_HEIGHT - row * FORTRESS_CELL_GAP_Y;

  return {
    slotId,
    kind,
    col,
    row,
    widthUnits,
    heightUnits,
    worldX,
    worldY,
    worldWidth,
    worldHeight,
  };
}

function buildAdjacencyGraph(slots: RoomSlotDefinition[]): Record<string, string[]> {
  const walkableSlots = slots.filter((slot) => slot.kind !== 'defense');
  const adjacency: Record<string, string[]> = {};

  for (const slot of walkableSlots) {
    adjacency[slot.slotId] = [];
  }

  for (let i = 0; i < walkableSlots.length; i += 1) {
    const first = walkableSlots[i];
    for (let j = i + 1; j < walkableSlots.length; j += 1) {
      const second = walkableSlots[j];
      const sameRowAdjacent =
        first.row === second.row &&
        (first.col + first.widthUnits === second.col || second.col + second.widthUnits === first.col);
      const colOverlap =
        first.col < second.col + second.widthUnits && second.col < first.col + first.widthUnits;
      const verticalAdjacent =
        colOverlap &&
        (first.row + first.heightUnits === second.row || second.row + second.heightUnits === first.row);

      if (sameRowAdjacent || verticalAdjacent) {
        adjacency[first.slotId].push(second.slotId);
        adjacency[second.slotId].push(first.slotId);
      }
    }
  }

  return adjacency;
}

const RAPTOR_SLOTS: RoomSlotDefinition[] = [
  createSlot('u1', 'utility', 0, 0),
  createSlot('u2', 'utility', 1, 0),
  createSlot('u3', 'utility', 2, 0),
  createSlot('w1', 'weapon', 0, 1),
  createSlot('w2', 'weapon', 1, 1),
  createSlot('w3', 'weapon', 2, 1),
  createSlot('d1', 'defense', 2, 2),
];

const SYCAMORE_SLOTS: RoomSlotDefinition[] = [
  createSlot('u1', 'utility', 0, 0),
  createSlot('u2', 'utility', 1, 0),
  createSlot('u3', 'utility', 2, 0),
  createSlot('u4', 'utility', 3, 0),
  createSlot('w1', 'weapon', 0, 1),
  createSlot('w2', 'weapon', 1, 1),
  createSlot('w3', 'weapon', 2, 1),
  createSlot('w4', 'weapon', 3, 1),
  createSlot('d1', 'defense', 1, 2),
  createSlot('d2', 'defense', 3, 2),
];

const SPIRE_SLOTS: RoomSlotDefinition[] = [
  createSlot('u1', 'utility', 0, 0),
  createSlot('u2', 'utility', 1, 0),
  createSlot('u3', 'utility', 2, 0),
  createSlot('u4', 'utility', 3, 0),
  createSlot('u5', 'utility', 0, 1),
  createSlot('w1', 'weapon', 1, 1),
  createSlot('w2', 'weapon', 2, 1),
  createSlot('w3', 'weapon', 3, 1),
  createSlot('w4', 'weapon', 1, 2),
  createSlot('w5', 'weapon', 2, 2),
  createSlot('d1', 'defense', 0, 2),
  createSlot('d2', 'defense', 3, 2),
];

const SCARABEUS_SLOTS: RoomSlotDefinition[] = [
  createSlot('u1', 'utility', 0, 0),
  createSlot('u2', 'utility', 1, 0),
  createSlot('u3', 'utility', 2, 0),
  createSlot('u4', 'utility', 3, 0),
  createSlot('u5', 'utility', 0, 1),
  createSlot('w1', 'weapon', 1, 1),
  createSlot('w2', 'weapon', 2, 1),
  createSlot('w3', 'weapon', 3, 1),
  createSlot('w4', 'weapon', 0, 2),
  createSlot('w5', 'weapon', 1, 2),
  createSlot('w6', 'weapon', 2, 2),
  createSlot('d1', 'defense', 0, 3),
  createSlot('d2', 'defense', 2, 3),
  createSlot('d3', 'defense', 3, 2),
];

const RUBICON_SLOTS: RoomSlotDefinition[] = [
  createSlot('u1', 'utility', 0, 0),
  createSlot('u2', 'utility', 1, 0),
  createSlot('u3', 'utility', 2, 0),
  createSlot('u4', 'utility', 3, 0),
  createSlot('u5', 'utility', 0, 1),
  createSlot('u6', 'utility', 1, 1),
  createSlot('w1', 'weapon', 2, 1),
  createSlot('w2', 'weapon', 3, 1),
  createSlot('w3', 'weapon', 0, 2),
  createSlot('w4', 'weapon', 1, 2),
  createSlot('w5', 'weapon', 2, 2),
  createSlot('w6', 'weapon', 3, 2),
  createSlot('w7', 'weapon', 1, 3),
  createSlot('d1', 'defense', 0, 3),
  createSlot('d2', 'defense', 2, 3),
  createSlot('d3', 'defense', 3, 3),
  createSlot('d4', 'defense', 1, 4),
];

export const FORTRESS_LAYOUTS: Record<FortressId, FortressLayoutDefinition> = {
  fort_raptor: {
    id: 'fort_raptor',
    name: 'Форт «Раптор»',
    subtitle: 'Передовой аванпост',
    description: 'Компактная двухъярусная батарея быстрого развёртывания. Надёжная основа для начала кампании.',
    baseHp: 750,
    basePower: 4,
    baseAmmo: 5,
    crewCapacity: 3,
    unlockCost: 0,
    unlockMission: 1,
    slots: RAPTOR_SLOTS,
    adjacency: buildAdjacencyGraph(RAPTOR_SLOTS),
  },
  fort_sycamore: {
    id: 'fort_sycamore',
    name: 'Форт «Сикомор»',
    subtitle: 'Укреплённый опорный пункт',
    description: 'Расширенный гарнизонный форт на четыре орудийные площадки и две турели ПВО.',
    baseHp: 1050,
    basePower: 9,
    baseAmmo: 8,
    crewCapacity: 4,
    unlockCost: 420,
    unlockMission: 3,
    slots: SYCAMORE_SLOTS,
    adjacency: buildAdjacencyGraph(SYCAMORE_SLOTS),
  },
  fort_spire: {
    id: 'fort_spire',
    name: 'Цитадель «Шпиль»',
    subtitle: 'Многоярусный артдивизион',
    description: 'Высотный бастион с пятью орудийными позициями и развитым тыловым обеспечением.',
    baseHp: 1350,
    basePower: 15,
    baseAmmo: 11,
    crewCapacity: 5,
    unlockCost: 820,
    unlockMission: 5,
    slots: SPIRE_SLOTS,
    adjacency: buildAdjacencyGraph(SPIRE_SLOTS),
  },
  fort_scarabeus: {
    id: 'fort_scarabeus',
    name: 'Бастион «Скарабей»',
    subtitle: 'Тяжёлый осадный панцирь',
    description: 'Бронированная крепость прорыва с шестью орудийными казематами и тройным кольцом ПРО.',
    baseHp: 1700,
    basePower: 22,
    baseAmmo: 14,
    crewCapacity: 6,
    unlockCost: 1300,
    unlockMission: 8,
    slots: SCARABEUS_SLOTS,
    adjacency: buildAdjacencyGraph(SCARABEUS_SLOTS),
  },
  fort_rubicon: {
    id: 'fort_rubicon',
    name: 'Твердыня «Рубикон»',
    subtitle: 'Верховная осадная цитадель',
    description: 'Вершина имперской фортификации: семь орудийных позиций, шесть технических отсеков и четыре турели.',
    baseHp: 2200,
    basePower: 32,
    baseAmmo: 19,
    crewCapacity: 7,
    unlockCost: 1900,
    unlockMission: 10,
    slots: RUBICON_SLOTS,
    adjacency: buildAdjacencyGraph(RUBICON_SLOTS),
  },
};

export const FORTRESS_ORDER: FortressId[] = [
  'fort_raptor',
  'fort_sycamore',
  'fort_spire',
  'fort_scarabeus',
  'fort_rubicon',
];

export function projectSlotToSide(slot: RoomSlotDefinition, side: Side): RoomSlotDefinition {
  if (side === 'player') {
    return { ...slot };
  }
  return {
    ...slot,
    worldX: WORLD_WIDTH - slot.worldX - slot.worldWidth,
  };
}

export function createDefaultLoadout(fortressId: FortressId): FortressLoadout {
  switch (fortressId) {
    case 'fort_raptor':
      return {
        fortressId,
        weapons: [
          { slotId: 'w1', weaponId: 'basilisk', tier: 1 },
          { slotId: 'w2', weaponId: 'talos', tier: 1 },
          { slotId: 'w3', weaponId: 'hydra', tier: 1 },
        ],
        utilities: [
          { slotId: 'u1', utilityId: 'blast_engine', tier: 1 },
          { slotId: 'u2', utilityId: 'munitions_depot', tier: 1 },
          { slotId: 'u3', utilityId: 'active_defense', tier: 1 },
        ],
        defenses: [
          { slotId: 'd1', turretId: 'autocannon' },
        ],
      };
    case 'fort_sycamore':
      return {
        fortressId,
        weapons: [
          { slotId: 'w1', weaponId: 'alastor', tier: 1 },
          { slotId: 'w2', weaponId: 'archon', tier: 1 },
          { slotId: 'w3', weaponId: 'talos', tier: 2 },
          { slotId: 'w4', weaponId: 'basilisk', tier: 2 },
        ],
        utilities: [
          { slotId: 'u1', utilityId: 'blast_engine', tier: 2 },
          { slotId: 'u2', utilityId: 'munitions_depot', tier: 2 },
          { slotId: 'u3', utilityId: 'kinetic_shield', tier: 1 },
          { slotId: 'u4', utilityId: 'medbay', tier: 1 },
        ],
        defenses: [
          { slotId: 'd1', turretId: 'autocannon' },
          { slotId: 'd2', turretId: 'flak' },
        ],
      };
    case 'fort_spire':
      return {
        fortressId,
        weapons: [
          { slotId: 'w1', weaponId: 'typhon', tier: 1 },
          { slotId: 'w2', weaponId: 'alastor', tier: 2 },
          { slotId: 'w3', weaponId: 'orion', tier: 1 },
          { slotId: 'w4', weaponId: 'python', tier: 1 },
          { slotId: 'w5', weaponId: 'hydra', tier: 2 },
        ],
        utilities: [
          { slotId: 'u1', utilityId: 'nuclear_reactor', tier: 1 },
          { slotId: 'u2', utilityId: 'munitions_depot', tier: 2 },
          { slotId: 'u3', utilityId: 'kinetic_shield', tier: 2 },
          { slotId: 'u4', utilityId: 'active_defense', tier: 2 },
          { slotId: 'u5', utilityId: 'ballistic_radar', tier: 1 },
        ],
        defenses: [
          { slotId: 'd1', turretId: 'laser_defense' },
          { slotId: 'd2', turretId: 'flak' },
        ],
      };
    case 'fort_scarabeus':
      return {
        fortressId,
        weapons: [
          { slotId: 'w1', weaponId: 'omega', tier: 1 },
          { slotId: 'w2', weaponId: 'typhon', tier: 2 },
          { slotId: 'w3', weaponId: 'hyperion', tier: 1 },
          { slotId: 'w4', weaponId: 'solaris', tier: 2 },
          { slotId: 'w5', weaponId: 'tartarus', tier: 2 },
          { slotId: 'w6', weaponId: 'archon', tier: 2 },
        ],
        utilities: [
          { slotId: 'u1', utilityId: 'nuclear_reactor', tier: 2 },
          { slotId: 'u2', utilityId: 'munitions_depot', tier: 3 },
          { slotId: 'u3', utilityId: 'kinetic_shield', tier: 2 },
          { slotId: 'u4', utilityId: 'active_defense', tier: 2 },
          { slotId: 'u5', utilityId: 'fleet_command', tier: 2 },
        ],
        defenses: [
          { slotId: 'd1', turretId: 'laser_defense' },
          { slotId: 'd2', turretId: 'flak' },
          { slotId: 'd3', turretId: 'autocannon' },
        ],
      };
    case 'fort_rubicon':
      return {
        fortressId,
        weapons: [
          { slotId: 'w1', weaponId: 'omega', tier: 2 },
          { slotId: 'w2', weaponId: 'typhon', tier: 2 },
          { slotId: 'w3', weaponId: 'sirius', tier: 2 },
          { slotId: 'w4', weaponId: 'hyperion', tier: 2 },
          { slotId: 'w5', weaponId: 'charon', tier: 2 },
          { slotId: 'w6', weaponId: 'tartarus', tier: 2 },
          { slotId: 'w7', weaponId: 'archon', tier: 3 },
        ],
        utilities: [
          { slotId: 'u1', utilityId: 'nuclear_reactor', tier: 3 },
          { slotId: 'u2', utilityId: 'munitions_depot', tier: 3 },
          { slotId: 'u3', utilityId: 'kinetic_shield', tier: 3 },
          { slotId: 'u4', utilityId: 'active_defense', tier: 3 },
          { slotId: 'u5', utilityId: 'scrambler', tier: 2 },
          { slotId: 'u6', utilityId: 'fleet_command', tier: 2 },
        ],
        defenses: [
          { slotId: 'd1', turretId: 'laser_defense' },
          { slotId: 'd2', turretId: 'flak' },
          { slotId: 'd3', turretId: 'flak' },
          { slotId: 'd4', turretId: 'autocannon' },
        ],
      };
  }
}
