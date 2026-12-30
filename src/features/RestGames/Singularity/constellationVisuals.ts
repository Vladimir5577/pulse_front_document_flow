import {
  CONSTELLATION_NODES,
  CONSTELLATION_NODE_BY_ID,
  EPOCH_CORES,
} from './balanceData';
import { clamp, formatBigNumber } from './formulas';
import type {
  ConstellationEffect,
  ConstellationNode,
  EpochCore,
} from './types';

export type ConstellationFamilyId =
  | 'stellar_core'
  | 'matter_stream'
  | 'cascade'
  | 'em_anomaly'
  | 'gravity_anomaly'
  | 'capture'
  | 'eruption'
  | 'cataclysm'
  | 'gold_diamond'
  | 'misc';

export interface FamilyVisualStyle {
  id: ConstellationFamilyId;
  label: string;
  shortLabel: string;
  darkAccent: string;
  lightAccent: string;
  darkGlow: string;
  lightFill: string;
  glyphPaths: ReadonlyArray<string>;
}

export interface EpochSectorVisual {
  epoch: number;
  darkNebulaCore: string;
  darkNebulaEdge: string;
  lightNebulaCore: string;
  lightNebulaEdge: string;
  darkRingStroke: string;
  lightRingStroke: string;
}

export interface ConstellationPointPosition {
  worldX: number;
  worldY: number;
  collisionRadius: number;
}

export interface ConstellationGraphLayout {
  positionsById: Record<string, ConstellationPointPosition>;
  childrenById: Record<string, string[]>;
  parentsById: Record<string, string[]>;
  minWorldX: number;
  maxWorldX: number;
  minWorldY: number;
  maxWorldY: number;
}

export const CONSTELLATION_GRID_SCALE_X = 58;
export const CONSTELLATION_GRID_SCALE_Y = 60;
export const EPOCH_CORE_RADIUS_PX = 27;

export const CONSTELLATION_FAMILY_ORDER: ReadonlyArray<ConstellationFamilyId> = [
  'stellar_core',
  'matter_stream',
  'cascade',
  'em_anomaly',
  'gravity_anomaly',
  'capture',
  'eruption',
  'cataclysm',
  'gold_diamond',
  'misc',
];

export const CONSTELLATION_FAMILY_STYLES: Record<ConstellationFamilyId, FamilyVisualStyle> = {
  stellar_core: {
    id: 'stellar_core',
    label: 'Параметры тела',
    shortLabel: 'База',
    darkAccent: '#93c5fd',
    lightAccent: '#2563eb',
    darkGlow: 'rgba(147, 197, 253, 0.36)',
    lightFill: 'rgba(37, 99, 235, 0.12)',
    glyphPaths: [
      'M 0 -5.6 L 1.5 -1.5 L 5.6 0 L 1.5 1.5 L 0 5.6 L -1.5 1.5 L -5.6 0 L -1.5 -1.5 Z',
    ],
  },
  matter_stream: {
    id: 'matter_stream',
    label: 'Потоки материи',
    shortLabel: 'Потоки',
    darkAccent: '#34d399',
    lightAccent: '#059669',
    darkGlow: 'rgba(52, 211, 153, 0.38)',
    lightFill: 'rgba(5, 150, 105, 0.13)',
    glyphPaths: [
      'M -5.4 -2.2 C -2.6 -4.6, 2.6 0.2, 5.4 -2.2',
      'M -5.4 2.2 C -2.6 -0.2, 2.6 4.6, 5.4 2.2',
      'M -1.8 0 L 2.2 0',
    ],
  },
  cascade: {
    id: 'cascade',
    label: 'Каскад осколков',
    shortLabel: 'Каскад',
    darkAccent: '#fb923c',
    lightAccent: '#c2410c',
    darkGlow: 'rgba(251, 146, 60, 0.38)',
    lightFill: 'rgba(194, 65, 12, 0.13)',
    glyphPaths: [
      'M -4.8 -4.2 L 0.4 -1.4 L -2.6 1.2 Z',
      'M 1.2 -4.8 L 5.0 -0.8 L 0.8 0.4 Z',
      'M -1.2 1.4 L 4.4 4.6 L -3.6 4.8 Z',
    ],
  },
  em_anomaly: {
    id: 'em_anomaly',
    label: 'Электродуги',
    shortLabel: 'Дуги',
    darkAccent: '#38bdf8',
    lightAccent: '#0284c7',
    darkGlow: 'rgba(56, 189, 248, 0.42)',
    lightFill: 'rgba(2, 132, 199, 0.14)',
    glyphPaths: [
      'M 1.4 -5.8 L -3.8 0.4 L 0.2 0.4 L -1.4 5.8 L 3.8 -0.6 L -0.2 -0.6 Z',
    ],
  },
  gravity_anomaly: {
    id: 'gravity_anomaly',
    label: 'Гравиволны',
    shortLabel: 'Гравитация',
    darkAccent: '#a78bfa',
    lightAccent: '#6d28d9',
    darkGlow: 'rgba(167, 139, 250, 0.4)',
    lightFill: 'rgba(109, 40, 217, 0.13)',
    glyphPaths: [
      'M -5.2 0 A 5.2 5.2 0 1 0 5.2 0 A 5.2 5.2 0 1 0 -5.2 0',
      'M -2.5 0 A 2.5 2.5 0 1 0 2.5 0 A 2.5 2.5 0 1 0 -2.5 0',
    ],
  },
  capture: {
    id: 'capture',
    label: 'Орбитальный захват',
    shortLabel: 'Захват',
    darkAccent: '#2dd4bf',
    lightAccent: '#0f766e',
    darkGlow: 'rgba(45, 212, 191, 0.38)',
    lightFill: 'rgba(15, 118, 110, 0.13)',
    glyphPaths: [
      'M -5.6 1.8 C -3.8 -3.4, 3.8 -3.4, 5.6 -1.8 C 3.8 3.4, -3.8 3.4, -5.6 1.8 Z',
      'M -1.8 0 A 1.8 1.8 0 1 0 1.8 0 A 1.8 1.8 0 1 0 -1.8 0',
    ],
  },
  eruption: {
    id: 'eruption',
    label: 'Звёздные выбросы',
    shortLabel: 'Выбросы',
    darkAccent: '#f59e0b',
    lightAccent: '#b45309',
    darkGlow: 'rgba(245, 158, 11, 0.42)',
    lightFill: 'rgba(180, 83, 9, 0.14)',
    glyphPaths: [
      'M 0 5.4 C -3.8 3.4, -4.6 -0.8, 0 -5.6 C 4.6 -0.8, 3.8 3.4, 0 5.4 Z',
      'M 0 3.2 C -1.6 2.0, -1.8 -0.2, 0 -2.4 C 1.8 -0.2, 1.6 2.0, 0 3.2 Z',
    ],
  },
  cataclysm: {
    id: 'cataclysm',
    label: 'Пульсары и джеты',
    shortLabel: 'Пульсары',
    darkAccent: '#fb7185',
    lightAccent: '#be123c',
    darkGlow: 'rgba(251, 113, 133, 0.42)',
    lightFill: 'rgba(190, 18, 60, 0.14)',
    glyphPaths: [
      'M -4.8 -4.8 L 4.8 4.8',
      'M -4.8 4.8 L 4.8 -4.8',
      'M -2.2 0 A 2.2 2.2 0 1 0 2.2 0 A 2.2 2.2 0 1 0 -2.2 0',
    ],
  },
  gold_diamond: {
    id: 'gold_diamond',
    label: 'Золото и алмазы',
    shortLabel: 'Редкие тела',
    darkAccent: '#facc15',
    lightAccent: '#a16207',
    darkGlow: 'rgba(250, 204, 21, 0.42)',
    lightFill: 'rgba(161, 98, 7, 0.14)',
    glyphPaths: [
      'M -2.8 -5.0 L 2.8 -5.0 L 5.4 -1.2 L 0 5.4 L -5.4 -1.2 Z',
      'M -5.2 -1.2 L 5.2 -1.2',
    ],
  },
  misc: {
    id: 'misc',
    label: 'Время и законы',
    shortLabel: 'Законы',
    darkAccent: '#c084fc',
    lightAccent: '#7e22ce',
    darkGlow: 'rgba(192, 132, 252, 0.4)',
    lightFill: 'rgba(126, 34, 206, 0.13)',
    glyphPaths: [
      'M -3.8 -5.0 L 3.8 -5.0 L 0 0 L 3.8 5.0 L -3.8 5.0 L 0 0 Z',
    ],
  },
};

export const EPOCH_SECTOR_VISUALS: ReadonlyArray<EpochSectorVisual> = [
  {
    epoch: 0,
    darkNebulaCore: 'rgba(78, 127, 199, 0.22)',
    darkNebulaEdge: 'rgba(78, 127, 199, 0)',
    lightNebulaCore: 'rgba(78, 127, 199, 0.13)',
    lightNebulaEdge: 'rgba(78, 127, 199, 0)',
    darkRingStroke: '#60a5fa',
    lightRingStroke: '#2563eb',
  },
  {
    epoch: 1,
    darkNebulaCore: 'rgba(179, 118, 62, 0.21)',
    darkNebulaEdge: 'rgba(179, 118, 62, 0)',
    lightNebulaCore: 'rgba(179, 118, 62, 0.12)',
    lightNebulaEdge: 'rgba(179, 118, 62, 0)',
    darkRingStroke: '#d99b66',
    lightRingStroke: '#b45309',
  },
  {
    epoch: 2,
    darkNebulaCore: 'rgba(81, 103, 143, 0.24)',
    darkNebulaEdge: 'rgba(81, 103, 143, 0)',
    lightNebulaCore: 'rgba(81, 103, 143, 0.13)',
    lightNebulaEdge: 'rgba(81, 103, 143, 0)',
    darkRingStroke: '#7dd3fc',
    lightRingStroke: '#0369a1',
  },
  {
    epoch: 3,
    darkNebulaCore: 'rgba(133, 128, 168, 0.22)',
    darkNebulaEdge: 'rgba(133, 128, 168, 0)',
    lightNebulaCore: 'rgba(122, 122, 140, 0.13)',
    lightNebulaEdge: 'rgba(122, 122, 140, 0)',
    darkRingStroke: '#cbd5e1',
    lightRingStroke: '#475569',
  },
  {
    epoch: 4,
    darkNebulaCore: 'rgba(120, 151, 168, 0.24)',
    darkNebulaEdge: 'rgba(120, 151, 168, 0)',
    lightNebulaCore: 'rgba(122, 90, 156, 0.13)',
    lightNebulaEdge: 'rgba(122, 90, 156, 0)',
    darkRingStroke: '#67e8f9',
    lightRingStroke: '#0891b2',
  },
  {
    epoch: 5,
    darkNebulaCore: 'rgba(63, 122, 94, 0.25)',
    darkNebulaEdge: 'rgba(63, 122, 94, 0)',
    lightNebulaCore: 'rgba(63, 122, 94, 0.14)',
    lightNebulaEdge: 'rgba(63, 122, 94, 0)',
    darkRingStroke: '#34d399',
    lightRingStroke: '#059669',
  },
  {
    epoch: 6,
    darkNebulaCore: 'rgba(212, 156, 69, 0.25)',
    darkNebulaEdge: 'rgba(212, 156, 69, 0)',
    lightNebulaCore: 'rgba(194, 128, 58, 0.14)',
    lightNebulaEdge: 'rgba(194, 128, 58, 0)',
    darkRingStroke: '#fbbf24',
    lightRingStroke: '#d97706',
  },
  {
    epoch: 7,
    darkNebulaCore: 'rgba(194, 92, 51, 0.25)',
    darkNebulaEdge: 'rgba(194, 92, 51, 0)',
    lightNebulaCore: 'rgba(194, 92, 51, 0.14)',
    lightNebulaEdge: 'rgba(194, 92, 51, 0)',
    darkRingStroke: '#fb923c',
    lightRingStroke: '#ea580c',
  },
  {
    epoch: 8,
    darkNebulaCore: 'rgba(142, 59, 94, 0.27)',
    darkNebulaEdge: 'rgba(142, 59, 94, 0)',
    lightNebulaCore: 'rgba(142, 59, 94, 0.14)',
    lightNebulaEdge: 'rgba(142, 59, 94, 0)',
    darkRingStroke: '#fb7185',
    lightRingStroke: '#be123c',
  },
  {
    epoch: 9,
    darkNebulaCore: 'rgba(143, 122, 201, 0.3)',
    darkNebulaEdge: 'rgba(143, 122, 201, 0)',
    lightNebulaCore: 'rgba(143, 122, 201, 0.16)',
    lightNebulaEdge: 'rgba(143, 122, 201, 0)',
    darkRingStroke: '#c084fc',
    lightRingStroke: '#7c3aed',
  },
];

const KNOWN_FAMILY_SET = new Set<string>(CONSTELLATION_FAMILY_ORDER);

export function resolveConstellationFamilyId(node: ConstellationNode): ConstellationFamilyId {
  if (node.primaryFamily && KNOWN_FAMILY_SET.has(node.primaryFamily)) {
    return node.primaryFamily as ConstellationFamilyId;
  }
  for (const effect of node.effects) {
    if (effect.family && KNOWN_FAMILY_SET.has(effect.family)) {
      return effect.family as ConstellationFamilyId;
    }
    if (effect.type === 'unlock_event' && effect.id && KNOWN_FAMILY_SET.has(effect.id)) {
      return effect.id as ConstellationFamilyId;
    }
    if (effect.type === 'unlock_affix') {
      if (effect.id === 'rare_gold' || effect.id === 'rare_diamond') {
        return 'gold_diamond';
      }
      if (effect.id === 'captured') {
        return 'capture';
      }
    }
  }
  if (node.diamondCost > 0 || node.goldCost > 0) {
    return 'gold_diamond';
  }
  return 'stellar_core';
}

export function computeNodeVisualRadius(node: ConstellationNode): number {
  if (node.category === 'big_node') return 17.5;
  if (node.bridgeEpochs) return 15;
  if (node.category === 'synergy') return 14;
  if (node.category === 'direct_mechanic') return 13.5;
  return 12;
}

export function buildRegularPolygonPoints(
  sidesCount: number,
  radiusPx: number,
  rotationRadians = 0,
): string {
  const coordinates: string[] = [];
  for (let vertexIndex = 0; vertexIndex < sidesCount; vertexIndex += 1) {
    const angle = rotationRadians + (vertexIndex * Math.PI * 2) / sidesCount;
    const pointX = Math.cos(angle) * radiusPx;
    const pointY = Math.sin(angle) * radiusPx;
    coordinates.push(`${pointX.toFixed(2)},${pointY.toFixed(2)}`);
  }
  return coordinates.join(' ');
}

export function buildStarPolygonPoints(
  pointsCount: number,
  outerRadiusPx: number,
  innerRadiusPx: number,
  rotationRadians = -Math.PI / 2,
): string {
  const coordinates: string[] = [];
  const totalVertices = pointsCount * 2;
  for (let vertexIndex = 0; vertexIndex < totalVertices; vertexIndex += 1) {
    const angle = rotationRadians + (vertexIndex * Math.PI) / pointsCount;
    const radius = vertexIndex % 2 === 0 ? outerRadiusPx : innerRadiusPx;
    const pointX = Math.cos(angle) * radius;
    const pointY = Math.sin(angle) * radius;
    coordinates.push(`${pointX.toFixed(2)},${pointY.toFixed(2)}`);
  }
  return coordinates.join(' ');
}

export function describeCircularArcPath(
  radiusPx: number,
  startAngleDeg: number,
  endAngleDeg: number,
): string {
  const clampedSpan = clamp(endAngleDeg - startAngleDeg, 0.1, 359.8);
  const startRadians = ((startAngleDeg - 90) * Math.PI) / 180;
  const endRadians = ((startAngleDeg + clampedSpan - 90) * Math.PI) / 180;
  const startX = Math.cos(startRadians) * radiusPx;
  const startY = Math.sin(startRadians) * radiusPx;
  const endX = Math.cos(endRadians) * radiusPx;
  const endY = Math.sin(endRadians) * radiusPx;
  const largeArcFlag = clampedSpan > 180 ? 1 : 0;
  return `M ${startX.toFixed(2)} ${startY.toFixed(2)} A ${radiusPx.toFixed(2)} ${radiusPx.toFixed(2)} 0 ${largeArcFlag} 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
}

export function createBezierConnectionPath(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  isBridgeConnection: boolean,
): string {
  const deltaX = targetX - sourceX;
  const deltaY = targetY - sourceY;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < 1) {
    return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  }
  if (isBridgeConnection && Math.abs(deltaX) > 260) {
    const midX = (sourceX + targetX) * 0.5;
    const archDirection = targetY < 0 ? -1 : 1;
    const archOffset = archDirection * clamp(Math.abs(deltaX) * 0.14, 38, 120);
    const controlY = (sourceY + targetY) * 0.5 + archOffset;
    return `M ${sourceX.toFixed(1)} ${sourceY.toFixed(1)} Q ${midX.toFixed(1)} ${controlY.toFixed(1)} ${targetX.toFixed(1)} ${targetY.toFixed(1)}`;
  }
  const horizontalBend = clamp(Math.abs(deltaX) * 0.44, 24, 150);
  const directionSign = deltaX >= 0 ? 1 : -1;
  const firstControlX = sourceX + horizontalBend * directionSign;
  const secondControlX = targetX - horizontalBend * directionSign;
  return `M ${sourceX.toFixed(1)} ${sourceY.toFixed(1)} C ${firstControlX.toFixed(1)} ${sourceY.toFixed(1)}, ${secondControlX.toFixed(1)} ${targetY.toFixed(1)}, ${targetX.toFixed(1)} ${targetY.toFixed(1)}`;
}

interface MutableLayoutBody {
  id: string;
  isEpochCore: boolean;
  worldX: number;
  worldY: number;
  collisionRadius: number;
}

function buildConstellationGraphLayoutInternal(): ConstellationGraphLayout {
  const mutableBodies: MutableLayoutBody[] = [];

  for (const core of EPOCH_CORES) {
    mutableBodies.push({
      id: core.id,
      isEpochCore: true,
      worldX: core.position[0] * CONSTELLATION_GRID_SCALE_X,
      worldY: core.position[1] * CONSTELLATION_GRID_SCALE_Y,
      collisionRadius: EPOCH_CORE_RADIUS_PX,
    });
  }

  for (const node of CONSTELLATION_NODES) {
    let adjustedGridX = node.position[0];
    let adjustedGridY = node.position[1];

    if (/^E\dV[01]$/.test(node.id) && node.position[1] === 0) {
      adjustedGridY = 3.05;
    } else if (node.id === 'E8A4') {
      adjustedGridX = 70.95;
      adjustedGridY = -2.55;
    } else if (node.id === 'E2K3') {
      adjustedGridX = 22.95;
      adjustedGridY = -0.15;
    } else if (node.id === 'E3K2') {
      adjustedGridX = 30.95;
      adjustedGridY = -0.15;
    }

    mutableBodies.push({
      id: node.id,
      isEpochCore: false,
      worldX: adjustedGridX * CONSTELLATION_GRID_SCALE_X,
      worldY: adjustedGridY * CONSTELLATION_GRID_SCALE_Y,
      collisionRadius: computeNodeVisualRadius(node),
    });
  }

  const minimumClearancePx = 18;
  for (let iteration = 0; iteration < 36; iteration += 1) {
    for (let firstIndex = 0; firstIndex < mutableBodies.length; firstIndex += 1) {
      const firstBody = mutableBodies[firstIndex];
      for (let secondIndex = firstIndex + 1; secondIndex < mutableBodies.length; secondIndex += 1) {
        const secondBody = mutableBodies[secondIndex];
        const deltaX = secondBody.worldX - firstBody.worldX;
        const deltaY = secondBody.worldY - firstBody.worldY;
        const distance = Math.hypot(deltaX, deltaY);
        const requiredDistance =
          firstBody.collisionRadius + secondBody.collisionRadius + minimumClearancePx;
        if (distance >= requiredDistance) continue;

        const unitX = distance > 0.01 ? deltaX / distance : 1;
        const unitY = distance > 0.01 ? deltaY / distance : 0;
        const overlapAmount = (requiredDistance - distance) * 0.52;

        if (firstBody.isEpochCore && !secondBody.isEpochCore) {
          secondBody.worldX += unitX * overlapAmount * 2;
          secondBody.worldY += unitY * overlapAmount * 2;
        } else if (secondBody.isEpochCore && !firstBody.isEpochCore) {
          firstBody.worldX -= unitX * overlapAmount * 2;
          firstBody.worldY -= unitY * overlapAmount * 2;
        } else if (!firstBody.isEpochCore && !secondBody.isEpochCore) {
          firstBody.worldX -= unitX * overlapAmount;
          firstBody.worldY -= unitY * overlapAmount;
          secondBody.worldX += unitX * overlapAmount;
          secondBody.worldY += unitY * overlapAmount;
        }
      }
    }
  }

  const positionsById: Record<string, ConstellationPointPosition> = {};
  let minWorldX = Number.POSITIVE_INFINITY;
  let maxWorldX = Number.NEGATIVE_INFINITY;
  let minWorldY = Number.POSITIVE_INFINITY;
  let maxWorldY = Number.NEGATIVE_INFINITY;

  for (const body of mutableBodies) {
    positionsById[body.id] = {
      worldX: body.worldX,
      worldY: body.worldY,
      collisionRadius: body.collisionRadius,
    };
    minWorldX = Math.min(minWorldX, body.worldX - 60);
    maxWorldX = Math.max(maxWorldX, body.worldX + 60);
    minWorldY = Math.min(minWorldY, body.worldY - 80);
    maxWorldY = Math.max(maxWorldY, body.worldY + 80);
  }

  const parentsById: Record<string, string[]> = {};
  const childrenById: Record<string, string[]> = {};

  for (const node of CONSTELLATION_NODES) {
    const parentIds = Array.from(new Set([...node.requiresAny, ...node.requiresPurchased]));
    parentsById[node.id] = parentIds;
    for (const parentId of parentIds) {
      if (!childrenById[parentId]) {
        childrenById[parentId] = [];
      }
      if (!childrenById[parentId].includes(node.id)) {
        childrenById[parentId].push(node.id);
      }
    }
  }

  return {
    positionsById,
    childrenById,
    parentsById,
    minWorldX,
    maxWorldX,
    minWorldY,
    maxWorldY,
  };
}

export const SHARED_CONSTELLATION_LAYOUT = buildConstellationGraphLayoutInternal();

export function computeLineageHighlightIds(
  focusTargetId: string | null,
): { ancestorIds: Set<string>; childIds: Set<string>; edgeKeys: Set<string> } {
  const ancestorIds = new Set<string>();
  const childIds = new Set<string>();
  const edgeKeys = new Set<string>();

  if (!focusTargetId) {
    return { ancestorIds, childIds, edgeKeys };
  }

  const pendingAncestors: string[] = [focusTargetId];
  const visitedAncestors = new Set<string>([focusTargetId]);

  while (pendingAncestors.length > 0) {
    const currentId = pendingAncestors.pop();
    if (!currentId) continue;
    const directParents = SHARED_CONSTELLATION_LAYOUT.parentsById[currentId] ?? [];
    for (const parentId of directParents) {
      edgeKeys.add(`${parentId}->${currentId}`);
      ancestorIds.add(parentId);
      if (!visitedAncestors.has(parentId)) {
        visitedAncestors.add(parentId);
        pendingAncestors.push(parentId);
      }
    }
  }

  const directChildren = SHARED_CONSTELLATION_LAYOUT.childrenById[focusTargetId] ?? [];
  for (const childId of directChildren) {
    childIds.add(childId);
    edgeKeys.add(`${focusTargetId}->${childId}`);
  }

  return { ancestorIds, childIds, edgeKeys };
}

export interface BackgroundStarSpec {
  id: number;
  baseX: number;
  baseY: number;
  radiusPx: number;
  opacity: number;
  tintIndex: number;
}

function createDeterministicStarLayer(
  starCount: number,
  seedOffset: number,
  minRadius: number,
  maxRadius: number,
): BackgroundStarSpec[] {
  const stars: BackgroundStarSpec[] = [];
  for (let index = 0; index < starCount; index += 1) {
    const rawA = Math.sin(index * 127.1 + seedOffset * 31.7) * 43758.5453;
    const rawB = Math.sin(index * 269.5 + seedOffset * 73.1) * 29431.8123;
    const rawC = Math.sin(index * 419.3 + seedOffset * 19.9) * 18273.4917;
    const fracA = rawA - Math.floor(rawA);
    const fracB = rawB - Math.floor(rawB);
    const fracC = rawC - Math.floor(rawC);
    stars.push({
      id: index,
      baseX: -420 + fracA * 5600,
      baseY: -620 + fracB * 1440,
      radiusPx: minRadius + fracC * (maxRadius - minRadius),
      opacity: 0.25 + (fracB * 0.75),
      tintIndex: index % 4,
    });
  }
  return stars;
}

export const PARALLAX_FAR_STARS = createDeterministicStarLayer(135, 1, 0.75, 1.55);
export const PARALLAX_NEAR_STARS = createDeterministicStarLayer(68, 2, 1.25, 2.35);

const STAT_EFFECT_LABELS: Record<
  string,
  { label: string; unit: 'percent' | 'flat' | 'seconds' }
> = {
  impact_power_add: { label: 'Сила удара', unit: 'flat' },
  impact_power_mult_add: { label: 'Сила удара', unit: 'percent' },
  secondary_damage_add: { label: 'Непрямой урон механик', unit: 'percent' },
  max_speed_add: { label: 'Максимальная скорость', unit: 'percent' },
  accel_add: { label: 'Ускорение', unit: 'percent' },
  turn_response_add: { label: 'Отклик поворота', unit: 'percent' },
  speed_retention_add: { label: 'Сохранение скорости при ударе', unit: 'percent' },
  absorb_radius_add: { label: 'Радиус притяжения осколков', unit: 'percent' },
  pull_strength_add: { label: 'Сила притяжения осколков', unit: 'percent' },
  mass_gain_add: { label: 'Прирост массы', unit: 'percent' },
  stardust_gain_add: { label: 'Доход звёздной пыли', unit: 'percent' },
  base_time_add: { label: 'Длительность забега', unit: 'seconds' },
  chain_stardust_per_count_add: { label: 'Бонус пыли за шаг серии', unit: 'percent' },
  chain_stardust_cap_add: { label: 'Потолок бонуса пыли от серии', unit: 'percent' },
  chain_impact_per_count_add: { label: 'Бонус удара за шаг серии', unit: 'percent' },
  chain_impact_cap_add: { label: 'Потолок бонуса удара от серии', unit: 'percent' },
  target_cap_add: { label: 'Плотность целей на арене', unit: 'percent' },
  chain_window_add: { label: 'Длительность окна серии', unit: 'seconds' },
  horizon_radius_add: { label: 'Радиус горизонта событий', unit: 'percent' },
  crit_chance_add: { label: 'Шанс критического удара', unit: 'percent' },
  size_cap_add: { label: 'Лимит размера целей эпохи', unit: 'flat' },
};

const EVENT_UNLOCK_LABELS: Record<string, string> = {
  matter_stream: 'Открывает событие: Потоки материи',
  comet: 'Открывает событие: Метеоры',
  em_anomaly: 'Открывает механику: Электромагнитные дуги',
  gravity_anomaly: 'Открывает механику: Гравитационные волны',
  eruption: 'Открывает механику: Звёздные выбросы',
  cataclysm: 'Открывает механику: Сверхновые пульсары',
};

const AFFIX_UNLOCK_LABELS: Record<string, string> = {
  rare_gold: 'Открывает редкие золотые тела',
  rare_diamond: 'Открывает редкие алмазные тела',
  captured: 'Открывает орбитальный захват спутников',
};

function formatSignedNumericValue(
  rawValue: number,
  unit: 'percent' | 'flat' | 'seconds',
): string {
  const prefix = rawValue >= 0 ? '+' : '';
  if (unit === 'percent') {
    const percentValue = rawValue * 100;
    const rounded =
      Math.abs(percentValue - Math.round(percentValue)) < 0.05
        ? Math.round(percentValue).toString()
        : percentValue.toFixed(1).replace('.', ',');
    return `${prefix}${rounded}%`;
  }
  if (unit === 'seconds') {
    const formatted = Number.isInteger(rawValue)
      ? rawValue.toString()
      : rawValue.toFixed(1).replace('.', ',');
    return `${prefix}${formatted} с`;
  }
  return `${prefix}${formatBigNumber(rawValue)}`;
}

export function formatConstellationNodeEffects(
  node: ConstellationNode,
  currentRank: number,
): string[] {
  const formattedLines: string[] = [];
  for (const effect of node.effects) {
    const line = formatSingleConstellationEffect(effect, currentRank, node.maxRank);
    if (line && !formattedLines.includes(line)) {
      formattedLines.push(line);
    }
  }
  return formattedLines;
}

function formatSingleConstellationEffect(
  effect: ConstellationEffect,
  currentRank: number,
  maxRank: number,
): string | null {
  if (effect.type === 'stat' && effect.key && effect.value !== undefined) {
    const descriptor = STAT_EFFECT_LABELS[effect.key];
    if (!descriptor) return null;
    if (maxRank > 1 && effect.perRank !== false && currentRank > 0) {
      const activeTotal = effect.value * currentRank;
      return `${descriptor.label} (суммарно): ${formatSignedNumericValue(activeTotal, descriptor.unit)}`;
    }
    return null;
  }
  if (
    effect.type === 'param' &&
    effect.key &&
    effect.value !== undefined &&
    maxRank > 1 &&
    effect.perRank !== false &&
    currentRank > 0
  ) {
    const isFractionalRatio = Math.abs(effect.value) < 1;
    const unit: 'percent' | 'flat' = isFractionalRatio ? 'percent' : 'flat';
    return `Суммарный бонус ранга: ${formatSignedNumericValue(effect.value * currentRank, unit)}`;
  }
  return null;
}

export function formatEpochCoreGrants(core: EpochCore): string[] {
  const grantLines: string[] = [];
  for (const [grantKey, grantValue] of Object.entries(core.grants)) {
    if (grantKey === 'base_time_add') {
      grantLines.push(`Базовое время забега: +${grantValue} с`);
    } else if (grantKey === 'magnetic_comets') {
      grantLines.push('Разблокирует синие магнитные метеоры');
    } else if (grantKey === 'danger_comets') {
      grantLines.push('Активирует опасные красные метеоры');
    } else if (grantKey === 'unlock_event') {
      const text = EVENT_UNLOCK_LABELS[String(grantValue)];
      if (text) grantLines.push(text);
    } else if (grantKey === 'unlock_affix' || grantKey === 'unlock_affix2') {
      const text = AFFIX_UNLOCK_LABELS[String(grantValue)];
      if (text) grantLines.push(text);
    }
  }
  return grantLines;
}

export function resolvePrerequisiteDisplayTitle(targetId: string): string {
  const node = CONSTELLATION_NODE_BY_ID[targetId];
  if (node) return node.displayName;
  const core = EPOCH_CORES.find((candidate) => candidate.id === targetId);
  if (core) return `E${core.epoch}: ${core.displayName}`;
  return targetId;
}
