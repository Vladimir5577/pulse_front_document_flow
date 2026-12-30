import {
  DEFENSE_TURRET_CATALOG,
  UTILITY_CATALOG,
  WEAPON_CATALOG,
} from './catalog';
import {
  WORLD_GROUND_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';
import type {
  AirshipState,
  BattleState,
  BeamState,
  DefenseTurretState,
  EquipmentTier,
  FortressState,
  ParticleEvent,
  ProjectileState,
  RoomState,
  Side,
  SoldierState,
  UtilityId,
  WeaponDefinition,
} from './types';

export type RedconRenderInteractionState = {
  selectedWeaponRoomId: string | null;
  selectedSoldierId: string | null;
  hoveredRoomId: string | null;
  pointerWorldX: number | null;
  pointerWorldY: number | null;
};

export type RedconRendererController = {
  render: (
    context: CanvasRenderingContext2D,
    state: BattleState,
    interaction: RedconRenderInteractionState,
    deltaSeconds: number,
    viewportWidth: number,
    viewportHeight: number
  ) => void;
  ingestVisualEvents: (events: readonly ParticleEvent[]) => void;
  resetEffects: () => void;
};

type ViewportTransform = {
  scale: number;
  offsetX: number;
  offsetY: number;
  drawnWidth: number;
  drawnHeight: number;
};

type FortressBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
};

type ActiveParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  age: number;
  lifetime: number;
  gravity: number;
  drag: number;
  kind: 'spark' | 'smoke' | 'ember' | 'toxin' | 'heal';
};

type ActiveShockwave = {
  x: number;
  y: number;
  startRadius: number;
  endRadius: number;
  color: string;
  lineWidth: number;
  age: number;
  lifetime: number;
  fillAlpha: number;
};

type ActiveInterceptRay = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  age: number;
  lifetime: number;
};

type AmbientEmber = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
};

type SkylineStructure = {
  x: number;
  width: number;
  height: number;
  stacks: number;
  hasBeacon: boolean;
};

const MAX_ACTIVE_PARTICLES = 420;
const SOLDIER_PICK_RADIUS = 24;
const SOLDIER_TORSO_OFFSET_Y = -4;
const VIEWPORT_WORLD_MIN_Y = 95;
const VIEWPORT_WORLD_MAX_Y = 845;
const VIEWPORT_WORLD_SPAN_Y = VIEWPORT_WORLD_MAX_Y - VIEWPORT_WORLD_MIN_Y;

const ROMAN_TIERS: Record<EquipmentTier, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
};

const SKYLINE_STRUCTURES: readonly SkylineStructure[] = [
  { x: 24, width: 110, height: 145, stacks: 2, hasBeacon: true },
  { x: 165, width: 92, height: 105, stacks: 1, hasBeacon: false },
  { x: 295, width: 138, height: 168, stacks: 3, hasBeacon: true },
  { x: 472, width: 115, height: 122, stacks: 1, hasBeacon: false },
  { x: 625, width: 148, height: 196, stacks: 2, hasBeacon: true },
  { x: 805, width: 128, height: 158, stacks: 2, hasBeacon: false },
  { x: 968, width: 152, height: 210, stacks: 3, hasBeacon: true },
  { x: 1155, width: 118, height: 132, stacks: 1, hasBeacon: false },
  { x: 1312, width: 135, height: 175, stacks: 2, hasBeacon: true },
  { x: 1472, width: 112, height: 128, stacks: 1, hasBeacon: false },
];

const SEARCHLIGHT_ANCHORS = [
  { x: 220, phaseOffset: 0.2, speed: 0.34, sweepSpan: 0.42 },
  { x: 690, phaseOffset: 1.9, speed: 0.26, sweepSpan: 0.5 },
  { x: 1040, phaseOffset: 3.4, speed: 0.31, sweepSpan: 0.46 },
  { x: 1420, phaseOffset: 4.8, speed: 0.29, sweepSpan: 0.38 },
];

function clampValue(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

function computeWorldViewportTransform(
  viewportWidth: number,
  viewportHeight: number
): ViewportTransform {
  const safeWidth = Math.max(1, viewportWidth);
  const safeHeight = Math.max(1, viewportHeight);
  const scale = Math.min(safeWidth / WORLD_WIDTH, safeHeight / VIEWPORT_WORLD_SPAN_Y);
  const drawnWidth = WORLD_WIDTH * scale;
  const drawnHeight = VIEWPORT_WORLD_SPAN_Y * scale;
  const offsetX = (safeWidth - drawnWidth) * 0.5;
  const offsetY = (safeHeight - drawnHeight) * 0.5 - VIEWPORT_WORLD_MIN_Y * scale;

  return {
    scale,
    offsetX,
    offsetY,
    drawnWidth,
    drawnHeight,
  };
}

export function screenPointToWorld(
  canvasRect: DOMRect,
  clientX: number,
  clientY: number
): { worldX: number; worldY: number } {
  const transform = computeWorldViewportTransform(canvasRect.width, canvasRect.height);
  const localX = clientX - canvasRect.left;
  const localY = clientY - canvasRect.top;

  return {
    worldX: (localX - transform.offsetX) / transform.scale,
    worldY: (localY - transform.offsetY) / transform.scale,
  };
}

export function pickRoomAtWorldPoint(
  state: BattleState,
  worldX: number,
  worldY: number
): { side: 'player' | 'enemy'; roomId: string } | null {
  const fortresses: readonly FortressState[] = [state.playerFortress, state.enemyFortress];

  for (const fortress of fortresses) {
    for (const room of fortress.rooms) {
      const withinX = worldX >= room.worldX && worldX <= room.worldX + room.worldWidth;
      const withinY = worldY >= room.worldY && worldY <= room.worldY + room.worldHeight;
      if (withinX && withinY) {
        return {
          side: fortress.side,
          roomId: room.roomId,
        };
      }
    }
  }

  return null;
}

export function pickSoldierAtWorldPoint(
  state: BattleState,
  worldX: number,
  worldY: number
): string | null {
  let closestSoldierId: string | null = null;
  let closestDistanceSq = SOLDIER_PICK_RADIUS * SOLDIER_PICK_RADIUS;

  for (const soldier of state.soldiers) {
    if (soldier.hp <= 0) {
      continue;
    }
    const deltaX = worldX - soldier.x;
    const deltaY = worldY - (soldier.y + SOLDIER_TORSO_OFFSET_Y);
    const distanceSq = deltaX * deltaX + deltaY * deltaY;
    if (distanceSq <= closestDistanceSq) {
      closestDistanceSq = distanceSq;
      closestSoldierId = soldier.soldierId;
    }
  }

  return closestSoldierId;
}

function createInitialAmbientEmbers(): AmbientEmber[] {
  const embers: AmbientEmber[] = [];
  for (let index = 0; index < 42; index += 1) {
    embers.push({
      x: (index * 173.3) % WORLD_WIDTH,
      y: (index * 97.7) % WORLD_GROUND_Y,
      vx: 10 + (index % 5) * 4,
      vy: -(12 + (index % 6) * 5),
      radius: 1 + (index % 3) * 0.65,
      phase: index * 0.71,
    });
  }
  return embers;
}

function computeFortressBounds(fortress: FortressState): FortressBounds | null {
  if (fortress.rooms.length === 0) {
    return null;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const room of fortress.rooms) {
    if (room.worldX < minX) {
      minX = room.worldX;
    }
    if (room.worldY < minY) {
      minY = room.worldY;
    }
    if (room.worldX + room.worldWidth > maxX) {
      maxX = room.worldX + room.worldWidth;
    }
    if (room.worldY + room.worldHeight > maxY) {
      maxY = room.worldY + room.worldHeight;
    }
  }

  for (const turret of fortress.defenseTurrets) {
    if (turret.worldX < minX) {
      minX = turret.worldX;
    }
    if (turret.worldY < minY) {
      minY = turret.worldY;
    }
    if (turret.worldX + turret.worldWidth > maxX) {
      maxX = turret.worldX + turret.worldWidth;
    }
    if (turret.worldY + turret.worldHeight > maxY) {
      maxY = turret.worldY + turret.worldHeight;
    }
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    centerX: (minX + maxX) * 0.5,
    centerY: (minY + maxY) * 0.5,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function findRoomById(state: BattleState, roomId: string | null): RoomState | null {
  if (!roomId) {
    return null;
  }
  for (const room of state.playerFortress.rooms) {
    if (room.roomId === roomId) {
      return room;
    }
  }
  for (const room of state.enemyFortress.rooms) {
    if (room.roomId === roomId) {
      return room;
    }
  }
  return null;
}

function drawRoundedRectPath(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const safeRadius = Math.min(radius, width * 0.5, height * 0.5);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.lineTo(x + width - safeRadius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  context.lineTo(x + width, y + height - safeRadius);
  context.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  context.lineTo(x + safeRadius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  context.lineTo(x, y + safeRadius);
  context.quadraticCurveTo(x, y, x + safeRadius, y);
  context.closePath();
}

function drawBackdrop(
  context: CanvasRenderingContext2D,
  elapsedTime: number,
  embers: readonly AmbientEmber[]
): void {
  const skyGradient = context.createLinearGradient(0, 0, 0, WORLD_GROUND_Y);
  skyGradient.addColorStop(0, '#080c12');
  skyGradient.addColorStop(0.42, '#121923');
  skyGradient.addColorStop(0.76, '#1f232b');
  skyGradient.addColorStop(1, '#312621');
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, WORLD_WIDTH, WORLD_GROUND_Y);

  const horizonGlow = context.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_GROUND_Y + 30,
    40,
    WORLD_WIDTH * 0.5,
    WORLD_GROUND_Y,
    720
  );
  horizonGlow.addColorStop(0, 'rgba(217, 119, 6, 0.16)');
  horizonGlow.addColorStop(0.55, 'rgba(180, 83, 9, 0.06)');
  horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = horizonGlow;
  context.fillRect(0, 120, WORLD_WIDTH, WORLD_GROUND_Y - 120);

  for (const anchor of SEARCHLIGHT_ANCHORS) {
    const angle = -Math.PI * 0.5 + Math.sin(elapsedTime * anchor.speed + anchor.phaseOffset) * anchor.sweepSpan;
    const beamLength = 780;
    const spread = 0.085;
    const tipLeftX = anchor.x + Math.cos(angle - spread) * beamLength;
    const tipLeftY = WORLD_GROUND_Y + Math.sin(angle - spread) * beamLength;
    const tipRightX = anchor.x + Math.cos(angle + spread) * beamLength;
    const tipRightY = WORLD_GROUND_Y + Math.sin(angle + spread) * beamLength;

    const beamGradient = context.createLinearGradient(
      anchor.x,
      WORLD_GROUND_Y,
      anchor.x + Math.cos(angle) * beamLength,
      WORLD_GROUND_Y + Math.sin(angle) * beamLength
    );
    beamGradient.addColorStop(0, 'rgba(226, 232, 240, 0.12)');
    beamGradient.addColorStop(0.55, 'rgba(148, 163, 184, 0.04)');
    beamGradient.addColorStop(1, 'rgba(148, 163, 184, 0)');

    context.fillStyle = beamGradient;
    context.beginPath();
    context.moveTo(anchor.x - 6, WORLD_GROUND_Y);
    context.lineTo(tipLeftX, tipLeftY);
    context.lineTo(tipRightX, tipRightY);
    context.lineTo(anchor.x + 6, WORLD_GROUND_Y);
    context.closePath();
    context.fill();
  }

  for (const structure of SKYLINE_STRUCTURES) {
    const baseTopY = WORLD_GROUND_Y - structure.height;
    context.fillStyle = '#0d1118';
    context.fillRect(structure.x, baseTopY, structure.width, structure.height);

    context.fillStyle = '#151b24';
    context.fillRect(structure.x + 6, baseTopY + 14, structure.width - 12, structure.height - 14);

    for (let stackIndex = 0; stackIndex < structure.stacks; stackIndex += 1) {
      const stackX = structure.x + 14 + stackIndex * 28;
      const stackHeight = 36 + (stackIndex % 2) * 22;
      context.fillStyle = '#0b0f15';
      context.fillRect(stackX, baseTopY - stackHeight, 12, stackHeight);

      const smokeDrift = Math.sin(elapsedTime * 0.7 + stackIndex + structure.x * 0.01) * 14;
      context.fillStyle = 'rgba(30, 41, 59, 0.28)';
      context.beginPath();
      context.arc(stackX + 10 + smokeDrift, baseTopY - stackHeight - 16, 16, 0, Math.PI * 2);
      context.arc(stackX + 26 + smokeDrift * 1.4, baseTopY - stackHeight - 30, 22, 0, Math.PI * 2);
      context.fill();
    }

    if (structure.hasBeacon) {
      const pulse = 0.45 + 0.55 * Math.sin(elapsedTime * 3.1 + structure.x * 0.03);
      context.fillStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
      context.beginPath();
      context.arc(structure.x + structure.width - 10, baseTopY - 6, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  for (const ember of embers) {
    const flicker = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedTime * 4.5 + ember.phase));
    context.fillStyle = `rgba(251, 146, 60, ${flicker.toFixed(2)})`;
    context.beginPath();
    context.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
    context.fill();
  }

  const groundGradient = context.createLinearGradient(0, WORLD_GROUND_Y, 0, WORLD_HEIGHT);
  groundGradient.addColorStop(0, '#2a241f');
  groundGradient.addColorStop(0.28, '#1a191a');
  groundGradient.addColorStop(1, '#0c0d10');
  context.fillStyle = groundGradient;
  context.fillRect(0, WORLD_GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - WORLD_GROUND_Y);

  context.strokeStyle = '#443c35';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, WORLD_GROUND_Y);
  for (let groundX = 0; groundX <= WORLD_WIDTH; groundX += 40) {
    const ridgeOffset = Math.sin(groundX * 0.025) * 2.5 + Math.cos(groundX * 0.06) * 1.5;
    context.lineTo(groundX, WORLD_GROUND_Y + ridgeOffset);
  }
  context.stroke();

  context.fillStyle = '#151417';
  const craterCenters = [585, 710, 865, 1005];
  for (const craterX of craterCenters) {
    context.beginPath();
    context.ellipse(craterX, WORLD_GROUND_Y + 10, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
  }

  context.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  context.lineWidth = 1.2;
  for (let postX = 540; postX <= 1060; postX += 52) {
    context.beginPath();
    context.moveTo(postX, WORLD_GROUND_Y + 2);
    context.lineTo(postX - 4, WORLD_GROUND_Y - 10);
    context.moveTo(postX, WORLD_GROUND_Y + 2);
    context.lineTo(postX + 4, WORLD_GROUND_Y - 10);
    context.stroke();
  }
}

function drawFortressSuperstructure(
  context: CanvasRenderingContext2D,
  fortress: FortressState,
  bounds: FortressBounds
): void {
  const hullPaddingX = 14;
  const hullPaddingTop = 12;
  const hullLeft = bounds.minX - hullPaddingX;
  const hullRight = bounds.maxX + hullPaddingX;
  const hullTop = bounds.minY - hullPaddingTop;
  const hullWidth = hullRight - hullLeft;
  const foundationHeight = 32;

  context.fillStyle = '#171c22';
  context.strokeStyle = '#39424e';
  context.lineWidth = 2.5;

  context.beginPath();
  if (fortress.side === 'player') {
    context.moveTo(hullLeft - 14, WORLD_GROUND_Y + 4);
    context.lineTo(hullLeft, hullTop + 14);
    context.lineTo(hullLeft + 12, hullTop);
    context.lineTo(hullRight - 8, hullTop);
    context.lineTo(hullRight + 10, hullTop + 20);
    context.lineTo(hullRight + 18, WORLD_GROUND_Y + 4);
  } else {
    context.moveTo(hullLeft - 18, WORLD_GROUND_Y + 4);
    context.lineTo(hullLeft - 10, hullTop + 20);
    context.lineTo(hullLeft + 8, hullTop);
    context.lineTo(hullRight - 12, hullTop);
    context.lineTo(hullRight, hullTop + 14);
    context.lineTo(hullRight + 14, WORLD_GROUND_Y + 4);
  }
  context.closePath();
  context.fill();
  context.stroke();

  const slabGradient = context.createLinearGradient(0, WORLD_GROUND_Y, 0, WORLD_GROUND_Y + foundationHeight);
  slabGradient.addColorStop(0, '#333a44');
  slabGradient.addColorStop(1, '#14181e');
  context.fillStyle = slabGradient;
  context.fillRect(hullLeft - 22, WORLD_GROUND_Y, hullWidth + 44, foundationHeight);
  context.strokeStyle = '#475569';
  context.lineWidth = 1.5;
  context.strokeRect(hullLeft - 22, WORLD_GROUND_Y, hullWidth + 44, foundationHeight);

  context.fillStyle = '#64748b';
  for (let rivetX = hullLeft - 12; rivetX <= hullRight + 12; rivetX += 26) {
    context.beginPath();
    context.arc(rivetX, WORLD_GROUND_Y + 10, 2, 0, Math.PI * 2);
    context.fill();
  }

  const hullRatio = fortress.maxHp > 0 ? clampValue(fortress.hp / fortress.maxHp, 0, 1) : 0;
  const barWidth = hullWidth;
  const barHeight = 8;
  const barX = hullLeft;
  const barY = WORLD_GROUND_Y + foundationHeight + 10;

  context.fillStyle = '#0f172a';
  context.fillRect(barX, barY, barWidth, barHeight);
  context.fillStyle = fortress.side === 'player' ? '#38bdf8' : '#ef4444';
  context.fillRect(barX + 1, barY + 1, Math.max(0, (barWidth - 2) * hullRatio), barHeight - 2);
  context.strokeStyle = '#475569';
  context.lineWidth = 1;
  context.strokeRect(barX, barY, barWidth, barHeight);

  context.fillStyle = '#cbd5e1';
  context.font = 'bold 11px monospace';
  context.textAlign = fortress.side === 'player' ? 'left' : 'right';
  const labelX = fortress.side === 'player' ? barX : barX + barWidth;
  context.fillText(
    `${fortress.name.toUpperCase()}  ${Math.ceil(fortress.hp)}/${fortress.maxHp}`,
    labelX,
    barY + 22
  );
  context.textAlign = 'left';
}

function drawUtilityInterior(
  context: CanvasRenderingContext2D,
  room: RoomState,
  utilityId: UtilityId,
  elapsedTime: number
): void {
  const centerX = room.worldX + room.worldWidth * 0.5;
  const centerY = room.worldY + room.worldHeight * 0.52;
  const utilityDef = UTILITY_CATALOG[utilityId];
  const isOperational = room.isPowered && !room.isDestroyed;
  const accent = isOperational ? utilityDef.accentColor : '#475569';

  context.save();
  context.strokeStyle = accent;
  context.fillStyle = accent;

  switch (utilityId) {
    case 'blast_engine': {
      const pistonOffset = isOperational ? Math.sin(elapsedTime * 7) * 5 : 0;
      context.fillStyle = '#27303d';
      context.fillRect(centerX - 24, centerY - 12, 48, 24);
      context.strokeStyle = accent;
      context.lineWidth = 2;
      context.strokeRect(centerX - 24, centerY - 12, 48, 24);
      context.fillStyle = accent;
      context.fillRect(centerX - 18, centerY - 6 + pistonOffset, 12, 12);
      context.fillRect(centerX + 6, centerY - 6 - pistonOffset, 12, 12);
      break;
    }
    case 'nuclear_reactor': {
      const pulse = isOperational ? 0.55 + 0.45 * Math.sin(elapsedTime * 4.5) : 0.15;
      context.fillStyle = `rgba(34, 197, 94, ${pulse.toFixed(2)})`;
      context.beginPath();
      context.arc(centerX, centerY, 16, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#86efac';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(centerX, centerY, 21, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#dcfce7';
      context.beginPath();
      context.arc(centerX, centerY, 6, 0, Math.PI * 2);
      context.fill();
      break;
    }
    case 'munitions_depot': {
      for (let stackIndex = -1; stackIndex <= 1; stackIndex += 1) {
        const shellX = centerX + stackIndex * 14;
        context.fillStyle = '#334155';
        context.fillRect(shellX - 4, centerY - 8, 8, 18);
        context.fillStyle = accent;
        context.beginPath();
        context.moveTo(shellX - 4, centerY - 8);
        context.lineTo(shellX, centerY - 17);
        context.lineTo(shellX + 4, centerY - 8);
        context.closePath();
        context.fill();
      }
      break;
    }
    case 'ballistic_radar':
    case 'active_defense': {
      const sweepAngle = isOperational ? elapsedTime * 2.4 : 0.4;
      context.strokeStyle = accent;
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(centerX, centerY, 16, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(centerX, centerY);
      context.lineTo(
        centerX + Math.cos(sweepAngle) * 15,
        centerY + Math.sin(sweepAngle) * 15
      );
      context.stroke();
      break;
    }
    case 'medbay': {
      context.fillStyle = '#1e293b';
      context.fillRect(centerX - 18, centerY - 12, 36, 24);
      context.fillStyle = accent;
      context.fillRect(centerX - 3, centerY - 9, 6, 18);
      context.fillRect(centerX - 9, centerY - 3, 18, 6);
      break;
    }
    case 'kinetic_shield': {
      const ringRadius = isOperational ? 12 + Math.sin(elapsedTime * 5) * 3 : 12;
      context.strokeStyle = accent;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(centerX, centerY, 6, 0, Math.PI * 2);
      context.fill();
      break;
    }
    case 'scrambler': {
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(centerX, centerY + 14);
      context.lineTo(centerX, centerY - 14);
      context.stroke();
      const waveAlpha = isOperational ? 0.5 + 0.4 * Math.sin(elapsedTime * 6) : 0.2;
      context.strokeStyle = `rgba(139, 92, 246, ${waveAlpha.toFixed(2)})`;
      context.beginPath();
      context.arc(centerX, centerY - 8, 9, -Math.PI * 0.8, -Math.PI * 0.2);
      context.stroke();
      context.beginPath();
      context.arc(centerX, centerY - 8, 16, -Math.PI * 0.85, -Math.PI * 0.15);
      context.stroke();
      break;
    }
    case 'fleet_command': {
      context.fillStyle = '#334155';
      context.beginPath();
      context.ellipse(centerX, centerY - 2, 24, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = accent;
      context.lineWidth = 1.6;
      context.stroke();
      context.fillStyle = accent;
      context.fillRect(centerX - 10, centerY + 7, 20, 5);
      break;
    }
    case 'armory': {
      context.fillStyle = '#334155';
      context.fillRect(centerX - 20, centerY - 12, 40, 24);
      context.strokeStyle = '#94a3b8';
      context.lineWidth = 1.5;
      context.strokeRect(centerX - 20, centerY - 12, 40, 24);
      context.beginPath();
      context.moveTo(centerX - 12, centerY - 4);
      context.lineTo(centerX + 12, centerY - 4);
      context.moveTo(centerX - 12, centerY + 4);
      context.lineTo(centerX + 12, centerY + 4);
      context.stroke();
      break;
    }
  }

  context.restore();
}

function drawWeaponSilhouette(
  context: CanvasRenderingContext2D,
  room: RoomState,
  weaponDef: WeaponDefinition,
  elapsedTime: number
): void {
  const weaponState = room.weapon;
  if (!weaponState) {
    return;
  }

  const facing = room.side === 'player' ? 1 : -1;
  const pivotX = room.worldX + room.worldWidth * (room.side === 'player' ? 0.44 : 0.56);
  const pivotY = room.worldY + room.worldHeight * 0.54;
  const recoilShift = weaponState.recoilTimer > 0 ? clampValue(weaponState.recoilTimer / 0.28, 0, 1) * 9 : 0;
  const isOperational = room.isPowered && !room.isDestroyed;
  const accent = isOperational ? weaponDef.accentColor : '#64748b';

  context.save();
  context.translate(pivotX, pivotY);

  context.fillStyle = '#27313d';
  context.strokeStyle = '#475569';
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(0, 8, 16, Math.PI, 0);
  context.lineTo(18, 18);
  context.lineTo(-18, 18);
  context.closePath();
  context.fill();
  context.stroke();

  if (weaponDef.category === 'cannon') {
    context.rotate(weaponState.barrelAngle);
    context.translate(-recoilShift, 0);
    const isHeavy = weaponDef.id === 'typhon' || weaponDef.id === 'omega' || weaponDef.id === 'alastor';
    const barrelLength = isHeavy ? 44 : 34;
    const barrelHalfThickness = isHeavy ? 6.5 : 4.2;

    context.fillStyle = '#475569';
    context.fillRect(-10, -barrelHalfThickness - 2, 18, (barrelHalfThickness + 2) * 2);

    if (weaponDef.id === 'hydra') {
      context.fillStyle = '#94a3b8';
      context.fillRect(4, -7, barrelLength - 6, 3.2);
      context.fillRect(4, -1.6, barrelLength - 4, 3.2);
      context.fillRect(4, 3.8, barrelLength - 6, 3.2);
    } else {
      context.fillStyle = '#94a3b8';
      context.fillRect(4, -barrelHalfThickness, barrelLength, barrelHalfThickness * 2);
      context.fillStyle = accent;
      context.fillRect(barrelLength - 6, -barrelHalfThickness - 1.5, 6, (barrelHalfThickness + 1.5) * 2);
    }
  } else if (weaponDef.category === 'mortar') {
    const mortarAngle = facing === 1 ? -0.92 : -Math.PI + 0.92;
    context.rotate(mortarAngle);
    context.translate(-recoilShift * 0.85, 0);
    context.fillStyle = '#64748b';
    context.fillRect(-6, -8, 30, 16);
    context.fillStyle = accent;
    context.fillRect(19, -9.5, 6, 19);
  } else if (weaponDef.category === 'missile') {
    const siloAngle = facing === 1 ? -1.18 : -Math.PI + 1.18;
    context.rotate(siloAngle);
    context.fillStyle = '#334155';
    context.fillRect(-8, -11, 28, 22);
    context.strokeStyle = '#64748b';
    context.lineWidth = 1.5;
    context.strokeRect(-8, -11, 28, 22);
    const reloadRatio = clampValue(weaponState.reloadProgress, 0, 1);
    if (reloadRatio > 0.72) {
      context.fillStyle = accent;
      context.beginPath();
      context.moveTo(20, -6);
      context.lineTo(30, 0);
      context.lineTo(20, 6);
      context.closePath();
      context.fill();
    }
  } else {
    context.rotate(weaponState.barrelAngle);
    context.translate(-recoilShift * 0.5, 0);
    context.fillStyle = '#334155';
    context.fillRect(-8, -8, 22, 16);
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(14, -7);
    context.lineTo(32, -3);
    context.moveTo(14, 7);
    context.lineTo(32, 3);
    context.stroke();
    if (isOperational) {
      const glow = 0.5 + 0.5 * Math.sin(elapsedTime * 8);
      context.fillStyle = weaponDef.isBeam
        ? `rgba(249, 115, 22, ${glow.toFixed(2)})`
        : `rgba(56, 189, 248, ${glow.toFixed(2)})`;
      context.beginPath();
      context.arc(32, 0, 5.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.restore();
}

function drawRoom(
  context: CanvasRenderingContext2D,
  room: RoomState,
  elapsedTime: number,
  isSelectedWeapon: boolean,
  isHovered: boolean,
  hasEarlyWarning: boolean
): void {
  const { worldX, worldY, worldWidth, worldHeight } = room;
  const hpRatio = room.maxHp > 0 ? clampValue(room.hp / room.maxHp, 0, 1) : 0;

  const interiorGradient = context.createLinearGradient(worldX, worldY, worldX, worldY + worldHeight);
  if (room.isDestroyed) {
    interiorGradient.addColorStop(0, '#171516');
    interiorGradient.addColorStop(1, '#0e0d0e');
  } else if (room.isPowered) {
    interiorGradient.addColorStop(0, room.side === 'player' ? '#242e3b' : '#2f2428');
    interiorGradient.addColorStop(1, '#141920');
  } else {
    interiorGradient.addColorStop(0, '#161b22');
    interiorGradient.addColorStop(1, '#0d1117');
  }

  context.fillStyle = interiorGradient;
  context.fillRect(worldX, worldY, worldWidth, worldHeight);

  context.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(worldX + 4, worldY + 4);
  context.lineTo(worldX + worldWidth - 4, worldY + worldHeight - 4);
  context.moveTo(worldX + worldWidth - 4, worldY + 4);
  context.lineTo(worldX + 4, worldY + worldHeight - 4);
  context.stroke();

  if (room.isPowered && !room.isDestroyed) {
    const lampGlow = context.createRadialGradient(
      worldX + worldWidth * 0.5,
      worldY + 10,
      2,
      worldX + worldWidth * 0.5,
      worldY + 26,
      worldWidth * 0.55
    );
    lampGlow.addColorStop(0, 'rgba(251, 191, 36, 0.18)');
    lampGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    context.fillStyle = lampGlow;
    context.fillRect(worldX, worldY, worldWidth, worldHeight);
  }

  if (room.kind === 'weapon' && room.weapon) {
    const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
    drawWeaponSilhouette(context, room, weaponDef, elapsedTime);
  } else if (room.kind === 'utility' && room.utilityId) {
    drawUtilityInterior(context, room, room.utilityId, elapsedTime);
  }

  if (hpRatio < 0.72) {
    const damageSeverity = 1 - hpRatio;
    context.strokeStyle = `rgba(15, 23, 42, ${(0.55 + damageSeverity * 0.4).toFixed(2)})`;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(worldX + 12, worldY + 10);
    context.lineTo(worldX + 26, worldY + 26);
    context.lineTo(worldX + 20, worldY + 42);
    if (hpRatio < 0.42) {
      context.moveTo(worldX + worldWidth - 14, worldY + 16);
      context.lineTo(worldX + worldWidth - 30, worldY + 34);
      context.lineTo(worldX + worldWidth - 18, worldY + 54);
    }
    context.stroke();

    context.fillStyle = `rgba(12, 10, 9, ${(damageSeverity * 0.35).toFixed(2)})`;
    context.beginPath();
    context.arc(worldX + worldWidth * 0.32, worldY + worldHeight * 0.4, 18 * damageSeverity, 0, Math.PI * 2);
    context.fill();
  }

  if (room.isDestroyed) {
    context.fillStyle = 'rgba(10, 10, 12, 0.62)';
    context.fillRect(worldX, worldY, worldWidth, worldHeight);
    context.strokeStyle = '#7f1d1d';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(worldX + 10, worldY + 10);
    context.lineTo(worldX + worldWidth - 10, worldY + worldHeight - 10);
    context.moveTo(worldX + worldWidth - 10, worldY + 10);
    context.lineTo(worldX + 10, worldY + worldHeight - 10);
    context.stroke();
  }

  if (!room.isPowered && !room.isDestroyed) {
    context.fillStyle = 'rgba(2, 6, 23, 0.48)';
    context.fillRect(worldX, worldY, worldWidth, worldHeight);
  }

  if (room.empStunTimer > 0) {
    const empPulse = 0.22 + 0.14 * Math.sin(elapsedTime * 18);
    context.fillStyle = `rgba(56, 189, 248, ${empPulse.toFixed(2)})`;
    context.fillRect(worldX, worldY, worldWidth, worldHeight);
    context.strokeStyle = '#7dd3fc';
    context.lineWidth = 1.4;
    context.beginPath();
    const arcY = worldY + 18 + ((elapsedTime * 90) % (worldHeight - 28));
    context.moveTo(worldX + 6, arcY);
    context.lineTo(worldX + worldWidth * 0.35, arcY - 6);
    context.lineTo(worldX + worldWidth * 0.65, arcY + 7);
    context.lineTo(worldX + worldWidth - 6, arcY - 2);
    context.stroke();
  }

  if (room.toxinLevel > 0) {
    const toxinStrength = clampValue(room.toxinLevel / 100, 0.15, 1);
    context.fillStyle = `rgba(74, 222, 128, ${(toxinStrength * 0.28).toFixed(2)})`;
    context.fillRect(worldX, worldY, worldWidth, worldHeight);
    for (let cloudIndex = 0; cloudIndex < 3; cloudIndex += 1) {
      const bubbleX = worldX + 20 + cloudIndex * (worldWidth * 0.28) + Math.sin(elapsedTime * 2 + cloudIndex) * 6;
      const bubbleY = worldY + worldHeight - 16 - ((elapsedTime * 18 + cloudIndex * 19) % (worldHeight - 24));
      context.fillStyle = `rgba(134, 239, 172, ${(toxinStrength * 0.45).toFixed(2)})`;
      context.beginPath();
      context.arc(bubbleX, bubbleY, 6 + cloudIndex * 2, 0, Math.PI * 2);
      context.fill();
    }
  }

  if (room.fireLevel > 0) {
    const fireStrength = clampValue(room.fireLevel / 100, 0.2, 1);
    const flameCount = Math.max(2, Math.round(fireStrength * 5));
    for (let flameIndex = 0; flameIndex < flameCount; flameIndex += 1) {
      const flameX = worldX + 14 + ((worldWidth - 28) / Math.max(1, flameCount - 1)) * flameIndex;
      const flameHeight = (14 + fireStrength * 24) * (0.75 + 0.25 * Math.sin(elapsedTime * 14 + flameIndex * 2.1));
      const baseY = worldY + worldHeight - 6;

      context.fillStyle = 'rgba(239, 68, 68, 0.8)';
      context.beginPath();
      context.moveTo(flameX - 8, baseY);
      context.quadraticCurveTo(flameX - 2, baseY - flameHeight * 0.7, flameX + Math.sin(elapsedTime * 11 + flameIndex) * 4, baseY - flameHeight);
      context.quadraticCurveTo(flameX + 5, baseY - flameHeight * 0.6, flameX + 8, baseY);
      context.closePath();
      context.fill();

      context.fillStyle = 'rgba(251, 191, 36, 0.88)';
      context.beginPath();
      context.moveTo(flameX - 4, baseY);
      context.lineTo(flameX, baseY - flameHeight * 0.58);
      context.lineTo(flameX + 4, baseY);
      context.closePath();
      context.fill();
    }
  }

  context.strokeStyle = isSelectedWeapon
    ? '#f59e0b'
    : isHovered
      ? (room.side === 'player' ? '#7dd3fc' : '#f87171')
      : '#475569';
  context.lineWidth = isSelectedWeapon ? 2.6 : isHovered ? 2 : 1.5;
  context.strokeRect(worldX, worldY, worldWidth, worldHeight);

  const labelText = room.kind === 'weapon' && room.weapon
    ? WEAPON_CATALOG[room.weapon.weaponId].shortName
    : room.utilityId
      ? UTILITY_CATALOG[room.utilityId].shortName
      : room.slotId.toUpperCase();
  const tier = room.kind === 'weapon' && room.weapon ? room.weapon.tier : room.utilityTier;

  context.fillStyle = 'rgba(15, 23, 42, 0.8)';
  context.fillRect(worldX + 2, worldY + 2, Math.min(worldWidth - 4, 72), 13);
  context.fillStyle = '#e2e8f0';
  context.font = 'bold 9px monospace';
  context.fillText(labelText, worldX + 5, worldY + 11.5);

  context.fillStyle = 'rgba(30, 41, 59, 0.92)';
  drawRoundedRectPath(context, worldX + worldWidth - 26, worldY + 3, 23, 12, 2);
  context.fill();
  context.fillStyle = '#fbbf24';
  context.font = 'bold 8.5px monospace';
  context.fillText(`M${ROMAN_TIERS[tier]}`, worldX + worldWidth - 23, worldY + 11.5);

  if (!room.isPowered && !room.isDestroyed) {
    context.fillStyle = 'rgba(15, 23, 42, 0.92)';
    drawRoundedRectPath(context, worldX + worldWidth - 26, worldY + 17, 23, 11, 2);
    context.fill();
    context.fillStyle = '#f59e0b';
    context.font = 'bold 8.5px monospace';
    context.fillText('OFF', worldX + worldWidth - 23, worldY + 25.5);
  }

  if (room.kind === 'weapon' && room.weapon && !room.isDestroyed) {
    const reloadRatio = clampValue(room.weapon.reloadProgress, 0, 1);
    const arcCenterX = worldX + 13;
    const arcCenterY = worldY + worldHeight - 17;
    context.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    context.lineWidth = 3.2;
    context.beginPath();
    context.arc(arcCenterX, arcCenterY, 7.5, 0, Math.PI * 2);
    context.stroke();

    context.strokeStyle = reloadRatio >= 1 ? '#22c55e' : '#f59e0b';
    context.lineWidth = 2.6;
    context.beginPath();
    context.arc(
      arcCenterX,
      arcCenterY,
      7.5,
      -Math.PI * 0.5,
      -Math.PI * 0.5 + Math.PI * 2 * reloadRatio
    );
    context.stroke();

    if (room.weapon.isHoldFire) {
      context.fillStyle = '#ef4444';
      context.font = 'bold 8px monospace';
      context.fillText('HOLD', worldX + 24, worldY + worldHeight - 13);
    } else if (room.weapon.isVolleySynced) {
      context.fillStyle = '#38bdf8';
      context.font = 'bold 8px monospace';
      context.fillText('SYNC', worldX + 24, worldY + worldHeight - 13);
    }
  }

  const hpStripHeight = 4;
  context.fillStyle = '#090d14';
  context.fillRect(worldX + 2, worldY + worldHeight - hpStripHeight - 2, worldWidth - 4, hpStripHeight);
  const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
  context.fillStyle = hpColor;
  context.fillRect(
    worldX + 2,
    worldY + worldHeight - hpStripHeight - 2,
    Math.max(0, (worldWidth - 4) * hpRatio),
    hpStripHeight
  );

  if (hasEarlyWarning && room.incomingWarningTimer > 0) {
    const flash = 0.45 + 0.55 * Math.abs(Math.sin(elapsedTime * 12));
    const centerX = worldX + worldWidth * 0.5;
    const centerY = worldY + worldHeight * 0.5;
    context.save();
    context.strokeStyle = `rgba(239, 68, 68, ${flash.toFixed(2)})`;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(centerX, centerY, 18, 0, Math.PI * 2);
    context.moveTo(centerX - 24, centerY);
    context.lineTo(centerX - 11, centerY);
    context.moveTo(centerX + 11, centerY);
    context.lineTo(centerX + 24, centerY);
    context.moveTo(centerX, centerY - 24);
    context.lineTo(centerX, centerY - 11);
    context.moveTo(centerX, centerY + 11);
    context.lineTo(centerX, centerY + 24);
    context.stroke();
    context.restore();
  }
}

function drawDefenseTurret(
  context: CanvasRenderingContext2D,
  turret: DefenseTurretState,
  elapsedTime: number
): void {
  const { worldX, worldY, worldWidth, worldHeight } = turret;
  const centerX = worldX + worldWidth * 0.5;
  const baseY = worldY + worldHeight - 4;
  const turretDef = DEFENSE_TURRET_CATALOG[turret.definitionId];
  const hpRatio = turret.maxHp > 0 ? clampValue(turret.hp / turret.maxHp, 0, 1) : 0;

  context.save();
  context.fillStyle = turret.isDestroyed ? '#1c1917' : '#26303d';
  context.strokeStyle = turret.isDestroyed ? '#7f1d1d' : '#475569';
  context.lineWidth = 1.5;

  context.beginPath();
  context.moveTo(centerX - 22, baseY);
  context.lineTo(centerX - 15, baseY - 16);
  context.lineTo(centerX + 15, baseY - 16);
  context.lineTo(centerX + 22, baseY);
  context.closePath();
  context.fill();
  context.stroke();

  if (!turret.isDestroyed) {
    context.save();
    context.translate(centerX, baseY - 16);
    context.rotate(turret.barrelAngle);

    if (turret.definitionId === 'autocannon') {
      context.fillStyle = '#94a3b8';
      context.fillRect(0, -4.5, 22, 3);
      context.fillRect(0, 1.5, 22, 3);
    } else if (turret.definitionId === 'flak') {
      context.fillStyle = '#64748b';
      context.fillRect(-4, -6, 12, 12);
      context.fillStyle = '#fb923c';
      context.fillRect(8, -5, 16, 4);
      context.fillRect(8, 1, 16, 4);
    } else {
      context.fillStyle = '#0ea5e9';
      context.beginPath();
      context.arc(0, 0, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#bae6fd';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(4, 0);
      context.lineTo(18, 0);
      context.stroke();
    }

    if (turret.muzzleFlashTimer > 0) {
      context.fillStyle = turret.definitionId === 'laser_defense' ? '#7dd3fc' : '#fef08a';
      context.beginPath();
      context.arc(24, 0, 6, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();

    if (turret.isPowered && turret.auraBoostMultiplier > 1) {
      const auraPulse = 0.25 + 0.2 * Math.sin(elapsedTime * 5);
      context.strokeStyle = `rgba(56, 189, 248, ${auraPulse.toFixed(2)})`;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(centerX, baseY - 14, 18, Math.PI, 0);
      context.stroke();
    }
  }

  context.fillStyle = '#0f172a';
  context.fillRect(centerX - 18, baseY - 2, 36, 3.5);
  context.fillStyle = turret.isPowered ? turretDef.accentColor : '#64748b';
  context.fillRect(centerX - 18, baseY - 2, 36 * hpRatio, 3.5);
  context.restore();
}

function drawKineticShieldDome(
  context: CanvasRenderingContext2D,
  fortress: FortressState,
  bounds: FortressBounds,
  elapsedTime: number
): void {
  if (fortress.shieldHp <= 0 || fortress.shieldMaxHp <= 0) {
    return;
  }

  const shieldRatio = clampValue(fortress.shieldHp / fortress.shieldMaxHp, 0, 1);
  const radiusX = bounds.width * 0.62 + 28;
  const radiusY = bounds.height * 0.66 + 34;
  const centerX = bounds.centerX;
  const centerY = WORLD_GROUND_Y - bounds.height * 0.36;
  const pulse = 0.72 + 0.28 * Math.sin(elapsedTime * 3.4);

  context.save();
  context.beginPath();
  context.ellipse(centerX, centerY, radiusX, radiusY, 0, Math.PI, 0, false);
  context.lineTo(centerX + radiusX, WORLD_GROUND_Y);
  context.lineTo(centerX - radiusX, WORLD_GROUND_Y);
  context.closePath();

  const fillGradient = context.createRadialGradient(
    centerX,
    centerY,
    radiusX * 0.25,
    centerX,
    centerY,
    Math.max(radiusX, radiusY)
  );
  fillGradient.addColorStop(0, `rgba(56, 189, 248, ${(0.03 * shieldRatio).toFixed(3)})`);
  fillGradient.addColorStop(0.8, `rgba(59, 130, 246, ${(0.12 * shieldRatio * pulse).toFixed(3)})`);
  fillGradient.addColorStop(1, `rgba(125, 211, 252, ${(0.28 * shieldRatio * pulse).toFixed(3)})`);
  context.fillStyle = fillGradient;
  context.fill();

  context.clip();
  context.strokeStyle = `rgba(125, 211, 252, ${(0.16 * shieldRatio).toFixed(3)})`;
  context.lineWidth = 1;
  const hexSize = 24;
  const hexStepX = hexSize * 1.5;
  const hexStepY = hexSize * Math.sqrt(3);
  const startCol = Math.floor((centerX - radiusX) / hexStepX) - 1;
  const endCol = Math.ceil((centerX + radiusX) / hexStepX) + 1;
  const startRow = Math.floor((centerY - radiusY) / hexStepY) - 1;
  const endRow = Math.ceil(WORLD_GROUND_Y / hexStepY) + 1;

  context.beginPath();
  for (let col = startCol; col <= endCol; col += 1) {
    for (let row = startRow; row <= endRow; row += 1) {
      const hexCenterX = col * hexStepX;
      const hexCenterY = row * hexStepY + (col % 2 === 0 ? 0 : hexStepY * 0.5);
      for (let corner = 0; corner < 6; corner += 1) {
        const cornerAngle = (Math.PI / 3) * corner;
        const px = hexCenterX + Math.cos(cornerAngle) * (hexSize * 0.52);
        const py = hexCenterY + Math.sin(cornerAngle) * (hexSize * 0.52);
        if (corner === 0) {
          context.moveTo(px, py);
        } else {
          context.lineTo(px, py);
        }
      }
      context.closePath();
    }
  }
  context.stroke();
  context.restore();

  context.save();
  context.strokeStyle = `rgba(125, 211, 252, ${(0.55 + 0.35 * shieldRatio * pulse).toFixed(2)})`;
  context.lineWidth = 2.5;
  context.beginPath();
  context.ellipse(centerX, centerY, radiusX, radiusY, 0, Math.PI, 0, false);
  context.stroke();
  context.restore();
}

function drawSoldier(
  context: CanvasRenderingContext2D,
  soldier: SoldierState,
  elapsedTime: number,
  isSelected: boolean
): void {
  if (soldier.hp <= 0) {
    return;
  }

  const primaryColor = soldier.side === 'player' ? '#38bdf8' : '#ef4444';
  const accentColor = soldier.side === 'player' ? '#fbbf24' : '#334155';
  const walkSwing = soldier.activity === 'moving' ? Math.sin(elapsedTime * 14) * 3.5 : 0;

  context.save();
  context.translate(soldier.x, soldier.y);

  if (isSelected) {
    const ringPulse = 14 + Math.sin(elapsedTime * 6) * 1.8;
    context.strokeStyle = '#fbbf24';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, SOLDIER_TORSO_OFFSET_Y, ringPulse, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = '#fbbf24';
    context.beginPath();
    context.moveTo(0, -24);
    context.lineTo(-4.5, -30);
    context.lineTo(4.5, -30);
    context.closePath();
    context.fill();
  }

  context.strokeStyle = '#0f172a';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-2.5, 2);
  context.lineTo(-3 - walkSwing, 10);
  context.moveTo(2.5, 2);
  context.lineTo(3 + walkSwing, 10);
  context.stroke();

  context.fillStyle = primaryColor;
  drawRoundedRectPath(context, -5, -8, 10, 11, 2);
  context.fill();
  context.strokeStyle = '#0f172a';
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = accentColor;
  context.fillRect(-4.5, -6, 9, 3);

  context.fillStyle = '#1e293b';
  context.beginPath();
  context.arc(0, -12, 4.5, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = primaryColor;
  context.fillRect(soldier.facing === 1 ? 0.5 : -4, -13.5, 3.5, 2.2);

  if (soldier.activity === 'repairing') {
    const sparkPhase = Math.sin(elapsedTime * 22);
    context.strokeStyle = '#94a3b8';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(soldier.facing * 4, -4);
    context.lineTo(soldier.facing * 11, -7 + sparkPhase * 2);
    context.stroke();
    if (sparkPhase > 0.2) {
      context.fillStyle = '#fbbf24';
      context.beginPath();
      context.arc(soldier.facing * 12, -8, 2.8, 0, Math.PI * 2);
      context.fill();
    }
  } else if (soldier.activity === 'extinguishing') {
    context.fillStyle = 'rgba(224, 242, 254, 0.55)';
    context.beginPath();
    context.moveTo(soldier.facing * 5, -4);
    context.lineTo(soldier.facing * 19, -10);
    context.lineTo(soldier.facing * 19, 2);
    context.closePath();
    context.fill();
  } else if (soldier.activity === 'fighting') {
    context.strokeStyle = '#475569';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(soldier.facing * 3, -4);
    context.lineTo(soldier.facing * 13, -4);
    context.stroke();
    if (Math.sin(elapsedTime * 26) > 0.35) {
      context.fillStyle = '#fef08a';
      context.beginPath();
      context.arc(soldier.facing * 15, -4, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  } else if (soldier.activity === 'healing') {
    const glowAlpha = 0.35 + 0.35 * Math.sin(elapsedTime * 6);
    context.strokeStyle = `rgba(34, 197, 94, ${glowAlpha.toFixed(2)})`;
    context.lineWidth = 1.8;
    context.beginPath();
    context.arc(0, -4, 10, 0, Math.PI * 2);
    context.stroke();
  } else if (soldier.activity === 'stunned' || soldier.stunTimer > 0) {
    context.fillStyle = '#fef08a';
    for (let starIndex = 0; starIndex < 2; starIndex += 1) {
      const orbitAngle = elapsedTime * 6 + starIndex * Math.PI;
      context.beginPath();
      context.arc(Math.cos(orbitAngle) * 6, -19 + Math.sin(orbitAngle) * 2, 1.8, 0, Math.PI * 2);
      context.fill();
    }
  }

  const hpRatio = soldier.maxHp > 0 ? clampValue(soldier.hp / soldier.maxHp, 0, 1) : 0;
  if (hpRatio < 1 || isSelected) {
    context.fillStyle = '#090d14';
    context.fillRect(-10, -21, 20, 3);
    context.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
    context.fillRect(-10, -21, 20 * hpRatio, 3);
  }

  context.restore();
}

function drawProjectile(context: CanvasRenderingContext2D, projectile: ProjectileState): void {
  const speed = Math.hypot(projectile.vx, projectile.vy);
  const angle = speed > 0.001 ? Math.atan2(projectile.vy, projectile.vx) : 0;
  const tailLength = projectile.kind === 'missile' || projectile.kind === 'boarding_icbm'
    ? 34
    : projectile.kind === 'mortar'
      ? 24
      : 28;

  const tailX = projectile.x - Math.cos(angle) * tailLength;
  const tailY = projectile.y - Math.sin(angle) * tailLength;

  context.save();
  const trailGradient = context.createLinearGradient(tailX, tailY, projectile.x, projectile.y);
  trailGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
  trailGradient.addColorStop(1, projectile.color);
  context.strokeStyle = trailGradient;
  context.lineWidth = projectile.kind === 'mortar' ? 4 : 2.6;
  context.beginPath();
  context.moveTo(tailX, tailY);
  context.lineTo(projectile.x, projectile.y);
  context.stroke();

  context.translate(projectile.x, projectile.y);
  context.rotate(angle);

  if (projectile.kind === 'emp') {
    context.fillStyle = 'rgba(56, 189, 248, 0.35)';
    context.beginPath();
    context.arc(0, 0, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e0f2fe';
    context.beginPath();
    context.arc(0, 0, 4.2, 0, Math.PI * 2);
    context.fill();
  } else if (projectile.kind === 'missile' || projectile.kind === 'boarding_icbm') {
    context.fillStyle = '#cbd5e1';
    context.fillRect(-10, -2.8, 15, 5.6);
    context.fillStyle = projectile.color;
    context.beginPath();
    context.moveTo(5, -3);
    context.lineTo(12, 0);
    context.lineTo(5, 3);
    context.closePath();
    context.fill();
    context.fillStyle = '#fb923c';
    context.beginPath();
    context.moveTo(-10, -2.5);
    context.lineTo(-17, 0);
    context.lineTo(-10, 2.5);
    context.closePath();
    context.fill();
  } else if (projectile.kind === 'mortar') {
    context.fillStyle = '#94a3b8';
    context.beginPath();
    context.ellipse(0, 0, 7, 4.2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = projectile.color;
    context.beginPath();
    context.arc(4, 0, 2.6, 0, Math.PI * 2);
    context.fill();
  } else {
    context.fillStyle = '#fef3c7';
    context.beginPath();
    context.ellipse(0, 0, 6.5, 2.4, 0, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();
}

function drawBeam(
  context: CanvasRenderingContext2D,
  beam: BeamState,
  elapsedTime: number
): void {
  const intensity = beam.totalDuration > 0
    ? clampValue(beam.remainingDuration / beam.totalDuration, 0.2, 1)
    : 1;
  const shimmer = 0.85 + 0.15 * Math.sin(elapsedTime * 36);
  const outerWidth = Math.max(8, beam.width * 2.4) * shimmer;
  const innerWidth = Math.max(2.5, beam.width * 0.75);

  context.save();
  context.lineCap = 'round';

  context.strokeStyle = beam.color;
  context.globalAlpha = 0.32 * intensity;
  context.lineWidth = outerWidth;
  context.beginPath();
  context.moveTo(beam.startX, beam.startY);
  context.lineTo(beam.endX, beam.endY);
  context.stroke();

  context.globalAlpha = 0.92 * intensity;
  context.lineWidth = innerWidth * 1.4;
  context.beginPath();
  context.moveTo(beam.startX, beam.startY);
  context.lineTo(beam.endX, beam.endY);
  context.stroke();

  context.strokeStyle = '#fffbeb';
  context.globalAlpha = intensity;
  context.lineWidth = innerWidth * 0.55;
  context.beginPath();
  context.moveTo(beam.startX, beam.startY);
  context.lineTo(beam.endX, beam.endY);
  context.stroke();

  context.fillStyle = '#fef08a';
  context.beginPath();
  context.arc(beam.endX, beam.endY, 8 * shimmer, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawAirship(
  context: CanvasRenderingContext2D,
  airship: AirshipState,
  elapsedTime: number
): void {
  if (airship.state === 'destroyed') {
    return;
  }

  const facing = airship.targetX >= airship.startX ? 1 : -1;
  const accentColor = airship.side === 'player' ? '#38bdf8' : '#ef4444';
  const bobOffset = Math.sin(elapsedTime * 3.8 + airship.x * 0.02) * 3;
  const rotorSpan = 7 + Math.abs(Math.sin(elapsedTime * 28)) * 8;
  const hpRatio = airship.maxHp > 0 ? clampValue(airship.hp / airship.maxHp, 0, 1) : 0;

  context.save();
  context.translate(airship.x, airship.y + bobOffset);

  context.fillStyle = '#1e293b';
  context.fillRect(-16, 11, 32, 9);
  context.strokeStyle = '#64748b';
  context.lineWidth = 1.2;
  context.strokeRect(-16, 11, 32, 9);

  context.fillStyle = '#334155';
  context.beginPath();
  context.ellipse(0, -2, 42, 16, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#64748b';
  context.lineWidth = 1.8;
  context.stroke();

  context.fillStyle = accentColor;
  context.fillRect(-26, -5, 52, 4);

  context.fillStyle = '#475569';
  context.beginPath();
  context.moveTo(-facing * 32, -8);
  context.lineTo(-facing * 48, -18);
  context.lineTo(-facing * 42, -2);
  context.lineTo(-facing * 48, 12);
  context.lineTo(-facing * 32, 5);
  context.closePath();
  context.fill();

  context.strokeStyle = '#cbd5e1';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-18 - rotorSpan, 15);
  context.lineTo(-18 + rotorSpan, 15);
  context.moveTo(18 - rotorSpan, 15);
  context.lineTo(18 + rotorSpan, 15);
  context.stroke();

  context.fillStyle = '#090d14';
  context.fillRect(-28, -28, 56, 5);
  context.fillStyle = accentColor;
  context.fillRect(-28, -28, 56 * hpRatio, 5);

  context.restore();
}

function drawTacticalOverlays(
  context: CanvasRenderingContext2D,
  state: BattleState,
  interaction: RedconRenderInteractionState,
  elapsedTime: number
): void {
  const activeWeaponRoomId = interaction.selectedWeaponRoomId ?? state.selectedWeaponRoomId;
  const selectedWeaponRoom = findRoomById(state, activeWeaponRoomId);

  if (
    selectedWeaponRoom &&
    selectedWeaponRoom.side === 'player' &&
    selectedWeaponRoom.kind === 'weapon' &&
    selectedWeaponRoom.weapon &&
    !selectedWeaponRoom.isDestroyed
  ) {
    const originX = selectedWeaponRoom.worldX + selectedWeaponRoom.worldWidth * 0.5;
    const originY = selectedWeaponRoom.worldY + selectedWeaponRoom.worldHeight * 0.5;

    const assignedTargetRoom = findRoomById(state, selectedWeaponRoom.weapon.targetRoomId);
    if (assignedTargetRoom) {
      const targetX = assignedTargetRoom.worldX + assignedTargetRoom.worldWidth * 0.5;
      const targetY = assignedTargetRoom.worldY + assignedTargetRoom.worldHeight * 0.5;

      context.save();
      context.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      context.lineWidth = 2;
      context.setLineDash([8, 6]);
      context.lineDashOffset = -elapsedTime * 36;
      context.beginPath();
      context.moveTo(originX, originY);
      context.lineTo(targetX, targetY);
      context.stroke();
      context.setLineDash([]);

      context.strokeStyle = '#ef4444';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(targetX, targetY, 14, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    const hoveredRoom = findRoomById(state, interaction.hoveredRoomId);
    if (
      hoveredRoom &&
      hoveredRoom.side === 'enemy' &&
      hoveredRoom.roomId !== selectedWeaponRoom.weapon.targetRoomId
    ) {
      const hoverX = hoveredRoom.worldX + hoveredRoom.worldWidth * 0.5;
      const hoverY = hoveredRoom.worldY + hoveredRoom.worldHeight * 0.5;
      context.save();
      context.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      context.lineWidth = 1.6;
      context.setLineDash([5, 5]);
      context.lineDashOffset = -elapsedTime * 28;
      context.beginPath();
      context.moveTo(originX, originY);
      context.lineTo(hoverX, hoverY);
      context.stroke();
      context.restore();
    }
  }

  for (const room of state.playerFortress.rooms) {
    if (!room.weapon || !room.weapon.targetRoomId || room.isDestroyed) {
      continue;
    }
    const targetRoom = findRoomById(state, room.weapon.targetRoomId);
    if (!targetRoom) {
      continue;
    }
    const centerX = targetRoom.worldX + targetRoom.worldWidth * 0.5;
    const centerY = targetRoom.worldY + targetRoom.worldHeight * 0.5;
    context.save();
    context.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(centerX - 7, centerY);
    context.lineTo(centerX + 7, centerY);
    context.moveTo(centerX, centerY - 7);
    context.lineTo(centerX, centerY + 7);
    context.stroke();
    context.restore();
  }
}

export function createRedconRenderer(): RedconRendererController {
  let elapsedTime = 0;
  let shakeIntensity = 0;
  let rngState = 2463534242;
  const ambientEmbers = createInitialAmbientEmbers();
  const activeParticles: ActiveParticle[] = [];
  const activeShockwaves: ActiveShockwave[] = [];
  const activeInterceptRays: ActiveInterceptRay[] = [];

  function nextRandom(): number {
    rngState ^= rngState << 13;
    rngState ^= rngState >>> 17;
    rngState ^= rngState << 5;
    return ((rngState >>> 0) % 10000) / 10000;
  }

  function pushParticle(particle: ActiveParticle): void {
    if (activeParticles.length >= MAX_ACTIVE_PARTICLES) {
      activeParticles.shift();
    }
    activeParticles.push(particle);
  }

  function spawnRadialBurst(
    x: number,
    y: number,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    color: string,
    kind: ActiveParticle['kind'],
    baseSize: number,
    lifetime: number,
    gravity: number
  ): void {
    for (let index = 0; index < count; index += 1) {
      const angle = nextRandom() * Math.PI * 2;
      const speed = minSpeed + nextRandom() * (maxSpeed - minSpeed);
      pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: baseSize * (0.65 + nextRandom() * 0.75),
        color,
        alpha: 1,
        age: 0,
        lifetime: lifetime * (0.65 + nextRandom() * 0.6),
        gravity,
        drag: 0.94,
        kind,
      });
    }
  }

  function ingestVisualEvents(events: readonly ParticleEvent[]): void {
    for (const visualEvent of events) {
      const intensity = clampValue(visualEvent.intensity || 1, 0.25, 3);
      switch (visualEvent.type) {
        case 'muzzle_flash':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            7,
            40,
            135,
            visualEvent.color || '#fef08a',
            'spark',
            3,
            0.22,
            20
          );
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 4,
            endRadius: Math.max(16, visualEvent.radius),
            color: visualEvent.color || '#fbbf24',
            lineWidth: 2,
            age: 0,
            lifetime: 0.18,
            fillAlpha: 0.24,
          });
          shakeIntensity = Math.max(shakeIntensity, 2 * intensity);
          break;
        case 'explosion':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            Math.round(18 * intensity),
            65,
            230,
            visualEvent.color || '#f97316',
            'spark',
            4.2,
            0.55,
            180
          );
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            Math.round(10 * intensity),
            18,
            85,
            '#334155',
            'smoke',
            12,
            0.95,
            -25
          );
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 6,
            endRadius: Math.max(36, visualEvent.radius * 1.4),
            color: '#fbbf24',
            lineWidth: 3,
            age: 0,
            lifetime: 0.36,
            fillAlpha: 0.22,
          });
          shakeIntensity = Math.max(shakeIntensity, 7 * intensity);
          break;
        case 'nuclear_blast':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            42,
            90,
            340,
            '#86efac',
            'spark',
            5.5,
            1.1,
            60
          );
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            24,
            30,
            140,
            '#22c55e',
            'smoke',
            22,
            1.5,
            -40
          );
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 12,
            endRadius: Math.max(150, visualEvent.radius * 2.2),
            color: '#bbf7d0',
            lineWidth: 5,
            age: 0,
            lifetime: 0.78,
            fillAlpha: 0.35,
          });
          shakeIntensity = Math.max(shakeIntensity, 18);
          break;
        case 'flak_burst':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            12,
            35,
            120,
            '#475569',
            'smoke',
            10,
            0.65,
            -10
          );
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            10,
            70,
            180,
            '#fb923c',
            'spark',
            2.6,
            0.3,
            90
          );
          break;
        case 'laser_intercept':
          if (visualEvent.targetX !== undefined && visualEvent.targetY !== undefined) {
            activeInterceptRays.push({
              startX: visualEvent.x,
              startY: visualEvent.y,
              endX: visualEvent.targetX,
              endY: visualEvent.targetY,
              color: visualEvent.color || '#38bdf8',
              age: 0,
              lifetime: 0.2,
            });
            spawnRadialBurst(
              visualEvent.targetX,
              visualEvent.targetY,
              8,
              30,
              110,
              '#7dd3fc',
              'spark',
              2.5,
              0.24,
              20
            );
          }
          break;
        case 'shield_hit':
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 6,
            endRadius: Math.max(38, visualEvent.radius * 1.3),
            color: '#7dd3fc',
            lineWidth: 3,
            age: 0,
            lifetime: 0.32,
            fillAlpha: 0.25,
          });
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            10,
            40,
            130,
            '#bae6fd',
            'spark',
            2.6,
            0.28,
            10
          );
          break;
        case 'emp_pulse':
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 8,
            endRadius: Math.max(64, visualEvent.radius * 1.5),
            color: '#38bdf8',
            lineWidth: 3.5,
            age: 0,
            lifetime: 0.45,
            fillAlpha: 0.18,
          });
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            14,
            50,
            160,
            '#7dd3fc',
            'spark',
            3,
            0.38,
            0
          );
          break;
        case 'fire_ignite':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            10,
            20,
            80,
            '#ef4444',
            'ember',
            3.2,
            0.55,
            -55
          );
          break;
        case 'toxin_cloud':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            12,
            15,
            65,
            '#4ade80',
            'toxin',
            11,
            0.95,
            -18
          );
          break;
        case 'scrambler_wave':
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 16,
            endRadius: Math.max(240, visualEvent.radius * 2),
            color: '#a78bfa',
            lineWidth: 4,
            age: 0,
            lifetime: 0.65,
            fillAlpha: 0.12,
          });
          break;
        case 'boarding_deploy':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            10,
            25,
            90,
            '#f472b6',
            'spark',
            3,
            0.42,
            40
          );
          break;
        case 'airship_crash':
        case 'room_destroyed':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            26,
            60,
            250,
            '#f97316',
            'spark',
            4.5,
            0.72,
            190
          );
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            14,
            25,
            100,
            '#1e293b',
            'smoke',
            15,
            1.1,
            -30
          );
          activeShockwaves.push({
            x: visualEvent.x,
            y: visualEvent.y,
            startRadius: 10,
            endRadius: Math.max(56, visualEvent.radius * 1.6),
            color: '#ef4444',
            lineWidth: 3.5,
            age: 0,
            lifetime: 0.48,
            fillAlpha: 0.2,
          });
          shakeIntensity = Math.max(shakeIntensity, 12);
          break;
        case 'heal_pulse':
          spawnRadialBurst(
            visualEvent.x,
            visualEvent.y,
            8,
            15,
            55,
            '#34d399',
            'heal',
            3.5,
            0.65,
            -35
          );
          break;
      }
    }
  }

  function resetEffects(): void {
    elapsedTime = 0;
    shakeIntensity = 0;
    activeParticles.length = 0;
    activeShockwaves.length = 0;
    activeInterceptRays.length = 0;
  }

  function stepTransientEffects(deltaSeconds: number): void {
    const safeDelta = clampValue(deltaSeconds, 0, 0.1);
    elapsedTime += safeDelta;
    shakeIntensity = Math.max(0, shakeIntensity - safeDelta * 26);

    for (const ember of ambientEmbers) {
      ember.x += ember.vx * safeDelta;
      ember.y += ember.vy * safeDelta;
      if (ember.x > WORLD_WIDTH + 10) {
        ember.x = -10;
      }
      if (ember.y < -10) {
        ember.y = WORLD_GROUND_Y - 4;
      }
    }

    for (let index = activeParticles.length - 1; index >= 0; index -= 1) {
      const particle = activeParticles[index];
      particle.age += safeDelta;
      if (particle.age >= particle.lifetime) {
        activeParticles.splice(index, 1);
        continue;
      }
      particle.vx *= Math.pow(particle.drag, safeDelta * 60);
      particle.vy = particle.vy * Math.pow(particle.drag, safeDelta * 60) + particle.gravity * safeDelta;
      particle.x += particle.vx * safeDelta;
      particle.y += particle.vy * safeDelta;
      particle.alpha = 1 - particle.age / particle.lifetime;
    }

    for (let index = activeShockwaves.length - 1; index >= 0; index -= 1) {
      const shockwave = activeShockwaves[index];
      shockwave.age += safeDelta;
      if (shockwave.age >= shockwave.lifetime) {
        activeShockwaves.splice(index, 1);
      }
    }

    for (let index = activeInterceptRays.length - 1; index >= 0; index -= 1) {
      const ray = activeInterceptRays[index];
      ray.age += safeDelta;
      if (ray.age >= ray.lifetime) {
        activeInterceptRays.splice(index, 1);
      }
    }
  }

  function drawTransientEffects(context: CanvasRenderingContext2D): void {
    for (const ray of activeInterceptRays) {
      const alpha = clampValue(1 - ray.age / ray.lifetime, 0, 1);
      context.save();
      context.strokeStyle = ray.color;
      context.globalAlpha = alpha;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(ray.startX, ray.startY);
      context.lineTo(ray.endX, ray.endY);
      context.stroke();
      context.strokeStyle = '#ffffff';
      context.lineWidth = 1.2;
      context.beginPath();
      context.moveTo(ray.startX, ray.startY);
      context.lineTo(ray.endX, ray.endY);
      context.stroke();
      context.restore();
    }

    for (const shockwave of activeShockwaves) {
      const progress = clampValue(shockwave.age / shockwave.lifetime, 0, 1);
      const currentRadius =
        shockwave.startRadius + (shockwave.endRadius - shockwave.startRadius) * progress;
      const alpha = 1 - progress;
      context.save();
      context.beginPath();
      context.arc(shockwave.x, shockwave.y, currentRadius, 0, Math.PI * 2);
      if (shockwave.fillAlpha > 0) {
        context.fillStyle = shockwave.color;
        context.globalAlpha = shockwave.fillAlpha * alpha;
        context.fill();
      }
      context.strokeStyle = shockwave.color;
      context.globalAlpha = alpha;
      context.lineWidth = shockwave.lineWidth * (1 - progress * 0.45);
      context.stroke();
      context.restore();
    }

    for (const particle of activeParticles) {
      context.save();
      context.globalAlpha = clampValue(particle.alpha, 0, 1);
      context.fillStyle = particle.color;
      const drawnSize = particle.kind === 'smoke' || particle.kind === 'toxin'
        ? particle.size * (1 + (particle.age / particle.lifetime) * 0.85)
        : particle.size;
      context.beginPath();
      context.arc(particle.x, particle.y, drawnSize, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function render(
    context: CanvasRenderingContext2D,
    state: BattleState,
    interaction: RedconRenderInteractionState,
    deltaSeconds: number,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    stepTransientEffects(deltaSeconds);

    context.save();
    context.fillStyle = '#070a0f';
    context.fillRect(0, 0, viewportWidth, viewportHeight);

    const transform = computeWorldViewportTransform(viewportWidth, viewportHeight);
    const shakeX = shakeIntensity > 0.1 ? (nextRandom() * 2 - 1) * shakeIntensity : 0;
    const shakeY = shakeIntensity > 0.1 ? (nextRandom() * 2 - 1) * shakeIntensity : 0;

    context.translate(transform.offsetX + shakeX * transform.scale, transform.offsetY + shakeY * transform.scale);
    context.scale(transform.scale, transform.scale);
    context.beginPath();
    context.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    context.clip();

    drawBackdrop(context, elapsedTime, ambientEmbers);

    const fortresses: readonly FortressState[] = [state.playerFortress, state.enemyFortress];
    const boundsBySide: Partial<Record<Side, FortressBounds>> = {};

    for (const fortress of fortresses) {
      const bounds = computeFortressBounds(fortress);
      if (bounds) {
        boundsBySide[fortress.side] = bounds;
        drawFortressSuperstructure(context, fortress, bounds);
      }
    }

    const activeWeaponRoomId = interaction.selectedWeaponRoomId ?? state.selectedWeaponRoomId;

    for (const fortress of fortresses) {
      for (const room of fortress.rooms) {
        drawRoom(
          context,
          room,
          elapsedTime,
          room.roomId === activeWeaponRoomId,
          room.roomId === interaction.hoveredRoomId,
          fortress.hasEarlyWarning
        );
      }

      for (const turret of fortress.defenseTurrets) {
        drawDefenseTurret(context, turret, elapsedTime);
      }
    }

    for (const soldier of state.soldiers) {
      const isSelected =
        interaction.selectedSoldierId === soldier.soldierId ||
        state.selectedSoldierIds.includes(soldier.soldierId);
      drawSoldier(context, soldier, elapsedTime, isSelected);
    }

    for (const fortress of fortresses) {
      const bounds = boundsBySide[fortress.side];
      if (bounds) {
        drawKineticShieldDome(context, fortress, bounds, elapsedTime);
      }
    }

    for (const airship of state.airships) {
      drawAirship(context, airship, elapsedTime);
    }

    for (const beam of state.beams) {
      drawBeam(context, beam, elapsedTime);
    }

    for (const projectile of state.projectiles) {
      drawProjectile(context, projectile);
    }

    drawTransientEffects(context);
    drawTacticalOverlays(context, state, interaction, elapsedTime);

    context.restore();
  }

  return {
    render,
    ingestVisualEvents,
    resetEffects,
  };
}
