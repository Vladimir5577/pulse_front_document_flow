import { getBiomeSpec } from './biomes';
import { getBonusSpec } from './bonuses';
import {
  REPAIR_BLOCK_GOLD_COST,
  getFortificationSpec,
} from './fortifications';
import {
  blockWorldCenter,
  blockWorldRect,
  canPlaceFortification,
  worldToBlockGrid,
} from './fortress';
import { getMechanismSpec } from './mechanisms';
import type { BastionSimulation } from './simulation';
import type { DestructibleTerrain } from './terrain';
import {
  type BiomeId,
  type BiomeSpec,
  type BonusPickup,
  type BuildPlacementAction,
  type CastleBlock,
  type ExplosionParticle,
  type FloatingCallout,
  type FortificationId,
  type FortressState,
  type HazardZoneEntity,
  type KingEntity,
  type MechanismInstance,
  type PlacedMineEntity,
  type ProjectileEntity,
  type TeamSide,
  type TurretMount,
  type WeaponId,
} from './types';
import { getWeaponSpec } from './weapons';

export interface BastionCameraState {
  centerX: number;
  centerY: number;
  zoom: number;
  targetCenterX: number;
  targetCenterY: number;
  targetZoom: number;
  isManualPan: boolean;
}

export interface BastionRenderOverlay {
  viewerTeam: TeamSide;
  activeTurretId: string | null;
  aimAngleDeg: number;
  aimPower: number;
  selectedWeaponId: WeaponId;
  targetPoint: { x: number; y: number } | null;
  trajectoryPoints: ReadonlyArray<{ x: number; y: number }>;
  isAimDragging: boolean;
  buildFortressId: number | null;
  buildToolMode: 'place' | 'repair' | 'ally_supply';
  buildFortificationId: FortificationId | null;
  buildHoverCell: { gx: number; gy: number } | null;
  pendingPlacements: ReadonlyArray<BuildPlacementAction>;
  availableGold: number;
  isReducedMotion: boolean;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface LightSource {
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
}

const SIN_TABLE_SIZE = 256;
const SIN_LUT = new Float32Array(SIN_TABLE_SIZE);
for (let index = 0; index < SIN_TABLE_SIZE; index += 1) {
  SIN_LUT[index] = Math.sin((index / SIN_TABLE_SIZE) * Math.PI * 2);
}

const RGB_CACHE = new Map<string, RgbColor>();

function clampValue(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, value));
}

function clampByte(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 255) {
    return 255;
  }
  return value | 0;
}

function parseHexRgb(hex: string): RgbColor {
  const cached = RGB_CACHE.get(hex);
  if (cached) {
    return cached;
  }
  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  const parsed = Number.parseInt(normalized, 16);
  const rgb: RgbColor = normalized.length === 3
    ? {
      r: ((parsed >> 8) & 0xf) * 17,
      g: ((parsed >> 4) & 0xf) * 17,
      b: (parsed & 0xf) * 17,
    }
    : {
      r: (parsed >> 16) & 0xff,
      g: (parsed >> 8) & 0xff,
      b: parsed & 0xff,
    };
  RGB_CACHE.set(hex, rgb);
  return rgb;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clampValue(alpha, 0, 1).toFixed(3)})`;
}

function shadeHex(hex: string, multiplier: number): string {
  const rgb = parseHexRgb(hex);
  return `rgb(${clampByte(rgb.r * multiplier)}, ${clampByte(rgb.g * multiplier)}, ${clampByte(rgb.b * multiplier)})`;
}

function hashGridCoords(x: number, y: number): number {
  let mixed = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

function fastSinIndex(phase: number): number {
  return SIN_LUT[(Math.floor(phase) & 255)];
}

function isSolidOrOutOfBoundsSides(
  materials: Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
): boolean {
  if (y < 0) {
    return false;
  }
  if (x < 0 || x >= width || y >= height) {
    return true;
  }
  return materials[y * width + x] !== 0;
}

function paintTerrainRegion(
  terrain: DestructibleTerrain,
  biome: BiomeSpec,
  imageData: ImageData,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): void {
  const { width, height, materials } = terrain;
  const pixelBytes = imageData.data;
  const surfaceRgb = parseHexRgb(biome.terrainSurfaceColor);
  const soilRgb = parseHexRgb(biome.terrainSoilColor);
  const rockRgb = parseHexRgb(biome.terrainRockColor);
  const contourRgb = parseHexRgb(biome.terrainContourColor);

  const isSnowBiome = biome.id === 'frost_fjord';
  const isLavaBiome = biome.id === 'obsidian_crater';
  const isGoldCitadel = biome.id === 'eternal_citadel';
  const isIronBiome = biome.id === 'iron_mines';
  const isMarshBiome = biome.id === 'alchemist_marsh';

  for (let y = minY; y <= maxY; y += 1) {
    const rowOffset = y * width;
    for (let x = minX; x <= maxX; x += 1) {
      const cellIndex = rowOffset + x;
      const byteOffset = cellIndex << 2;
      const material = materials[cellIndex];

      if (material === 0) {
        pixelBytes[byteOffset] = 0;
        pixelBytes[byteOffset + 1] = 0;
        pixelBytes[byteOffset + 2] = 0;
        pixelBytes[byteOffset + 3] = 0;
        continue;
      }

      const emptyLeft = !isSolidOrOutOfBoundsSides(materials, width, height, x - 1, y);
      const emptyRight = !isSolidOrOutOfBoundsSides(materials, width, height, x + 1, y);
      const emptyUp = !isSolidOrOutOfBoundsSides(materials, width, height, x, y - 1);
      const emptyDown = !isSolidOrOutOfBoundsSides(materials, width, height, x, y + 1);

      if (emptyLeft || emptyRight || emptyUp || emptyDown) {
        pixelBytes[byteOffset] = contourRgb.r;
        pixelBytes[byteOffset + 1] = contourRgb.g;
        pixelBytes[byteOffset + 2] = contourRgb.b;
        pixelBytes[byteOffset + 3] = 255;
        continue;
      }

      const emptyDistTwo =
        !isSolidOrOutOfBoundsSides(materials, width, height, x - 2, y)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x + 2, y)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x, y - 2)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x, y + 2)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x - 1, y - 1)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x + 1, y - 1)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x - 1, y + 1)
        || !isSolidOrOutOfBoundsSides(materials, width, height, x + 1, y + 1);

      const grainHash = hashGridCoords(x, y);
      const coarseHash = hashGridCoords(x >> 2, y >> 2);
      const fineNoise = ((grainHash & 31) - 16) * 0.9;
      const coarseNoise = ((coarseHash & 31) - 16) * 0.65;

      let r = 0;
      let g = 0;
      let b = 0;

      if (material === 1) {
        const bladeWave = fastSinIndex(x * 9 + (y >> 1) * 5) * 11;
        const topHighlight = !isSolidOrOutOfBoundsSides(materials, width, height, x, y - 3) ? 18 : 0;
        const shadeDelta = fineNoise * 0.7 + bladeWave + topHighlight;
        r = surfaceRgb.r + shadeDelta;
        g = surfaceRgb.g + shadeDelta * (isMarshBiome ? 1.15 : 1.05);
        b = surfaceRgb.b + shadeDelta * (isSnowBiome ? 1.15 : 0.85);
        if (isSnowBiome && (grainHash & 63) === 0) {
          r += 28;
          g += 32;
          b += 38;
        }
      } else if (material === 2) {
        const strataWave = fastSinIndex(y * 7 + fastSinIndex(x * 2) * 12) * 14;
        const pebbleMask = (coarseHash & 15) === 0 ? -16 : (coarseHash & 31) === 7 ? 12 : 0;
        const shadeDelta = strataWave + fineNoise * 0.75 + coarseNoise * 0.5 + pebbleMask;
        r = soilRgb.r + shadeDelta;
        g = soilRgb.g + shadeDelta * 0.92;
        b = soilRgb.b + shadeDelta * 0.85;
      } else {
        const brickRow = (y >> 3);
        const brickX = (x + (brickRow & 1) * 9) % 18;
        const brickY = y & 7;
        const isMortarSeam = brickY === 0 || brickX === 0;
        const veinWave = fastSinIndex(x * 3 + y * 5) * 10;
        const slabShade = (((hashGridCoords((x + (brickRow & 1) * 9) / 18 | 0, brickRow) & 15) - 8) * 2.1);
        const seamDarken = isMortarSeam ? -14 : 0;
        const shadeDelta = veinWave + slabShade + fineNoise * 0.55 + seamDarken;
        r = rockRgb.r + shadeDelta;
        g = rockRgb.g + shadeDelta;
        b = rockRgb.b + shadeDelta * 1.04;

        if (isLavaBiome && isMortarSeam && (coarseHash & 7) === 0 && y > terrain.waterLevelY - 190) {
          r += 95;
          g += 32;
          b += 8;
        } else if (isGoldCitadel && (grainHash & 127) === 0) {
          r += 65;
          g += 48;
          b += 12;
        } else if (isIronBiome && (grainHash & 63) === 0) {
          r += 26;
          g += 30;
          b += 36;
        }
      }

      if (emptyDistTwo) {
        r = r * 0.25 + contourRgb.r * 0.75;
        g = g * 0.25 + contourRgb.g * 0.75;
        b = b * 0.25 + contourRgb.b * 0.75;
      }

      pixelBytes[byteOffset] = clampByte(r);
      pixelBytes[byteOffset + 1] = clampByte(g);
      pixelBytes[byteOffset + 2] = clampByte(b);
      pixelBytes[byteOffset + 3] = 255;
    }
  }
}

function drawStarfield(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  elapsedSec: number,
  opacityScale: number,
  isReducedMotion: boolean,
): void {
  const starCount = 68;
  ctx.save();
  for (let index = 0; index < starCount; index += 1) {
    const hashA = hashGridCoords(index + 17, 91);
    const hashB = hashGridCoords(index + 43, 197);
    const starX = (hashA % 10000) / 10000 * viewportWidth;
    const starY = (hashB % 10000) / 10000 * viewportHeight * 0.58;
    const twinkle = isReducedMotion
      ? 0.75
      : 0.45 + 0.55 * Math.sin(elapsedSec * (1.2 + (hashA % 5) * 0.35) + index);
    const radius = (hashB % 3 === 0) ? 1.7 : 1.1;
    ctx.fillStyle = `rgba(241, 245, 255, ${(twinkle * opacityScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(starX, starY, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAuroraRibbons(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const phase = isReducedMotion ? 0 : elapsedSec * 0.45;
  ctx.save();
  const ribbonColors = [
    'rgba(52, 211, 153, 0.22)',
    'rgba(56, 189, 248, 0.18)',
    'rgba(167, 139, 250, 0.14)',
  ];
  for (let band = 0; band < ribbonColors.length; band += 1) {
    const baseY = viewportHeight * (0.14 + band * 0.065);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= viewportWidth; x += 48) {
      const waveY = baseY
        + Math.sin(x * 0.0045 + phase + band * 1.4) * 28
        + Math.cos(x * 0.011 - phase * 0.7 + band) * 14;
      ctx.lineTo(x, waveY);
    }
    ctx.lineTo(viewportWidth, baseY + 86);
    for (let x = viewportWidth; x >= 0; x -= 48) {
      const waveY = baseY + 62
        + Math.sin(x * 0.0045 + phase + band * 1.4 + 0.5) * 22;
      ctx.lineTo(x, waveY);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 95);
    grad.addColorStop(0, 'rgba(52, 211, 153, 0)');
    grad.addColorStop(0.45, ribbonColors[band]);
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}

function drawCelestialBody(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  biome: BiomeSpec,
  isNightSiege: boolean,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const cx = viewportWidth * 0.76;
  const cy = viewportHeight * 0.19;
  const pulse = isReducedMotion ? 1 : 1 + Math.sin(elapsedSec * 1.4) * 0.04;

  ctx.save();
  if (biome.id === 'eternal_citadel') {
    const outerRadius = 115 * pulse;
    const corona = ctx.createRadialGradient(cx, cy, 24, cx, cy, outerRadius);
    corona.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    corona.addColorStop(0.28, 'rgba(245, 158, 11, 0.52)');
    corona.addColorStop(0.62, 'rgba(168, 85, 247, 0.22)');
    corona.addColorStop(1, 'rgba(21, 25, 54, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(254, 243, 199, 0.48)';
    ctx.lineWidth = 2;
    for (let ray = 0; ray < 12; ray += 1) {
      const rayAngle = (ray / 12) * Math.PI * 2 + (isReducedMotion ? 0 : elapsedSec * 0.08);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rayAngle) * 31, cy + Math.sin(rayAngle) * 31);
      ctx.lineTo(cx + Math.cos(rayAngle) * (54 + (ray % 2) * 18), cy + Math.sin(rayAngle) * (54 + (ray % 2) * 18));
      ctx.stroke();
    }

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(cx, cy, 31, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#151936';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 1, 27, 0, Math.PI * 2);
    ctx.fill();
  } else if (biome.id === 'mirror_ruins' || isNightSiege) {
    const moonGlow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 96 * pulse);
    moonGlow.addColorStop(0, 'rgba(248, 250, 252, 0.65)');
    moonGlow.addColorStop(0.45, 'rgba(216, 180, 254, 0.25)');
    moonGlow.addColorStop(1, 'rgba(38, 24, 68, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, 96 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isNightSiege ? '#141936' : biome.skyTopColor;
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 5, 23, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const isVolcanic = biome.id === 'obsidian_crater' || biome.id === 'iron_mines';
    const isStorm = biome.id === 'storm_ridge';
    const sunRadius = isVolcanic ? 34 : isStorm ? 22 : 28;
    const haloRadius = (isVolcanic ? 128 : 108) * pulse;
    const sunGlow = ctx.createRadialGradient(cx, cy, sunRadius * 0.4, cx, cy, haloRadius);
    if (isVolcanic) {
      sunGlow.addColorStop(0, 'rgba(255, 198, 102, 0.92)');
      sunGlow.addColorStop(0.4, 'rgba(234, 88, 12, 0.42)');
      sunGlow.addColorStop(1, 'rgba(89, 28, 24, 0)');
    } else if (isStorm) {
      sunGlow.addColorStop(0, 'rgba(203, 213, 225, 0.42)');
      sunGlow.addColorStop(0.5, 'rgba(100, 116, 139, 0.16)');
      sunGlow.addColorStop(1, 'rgba(19, 22, 43, 0)');
    } else {
      sunGlow.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
      sunGlow.addColorStop(0.38, 'rgba(253, 224, 71, 0.36)');
      sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    }
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isVolcanic ? '#ffb74d' : isStorm ? '#cbd5e1' : '#fffbe0';
    ctx.beginPath();
    ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDriftingClouds(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  biome: BiomeSpec,
  wind: number,
  elapsedSec: number,
  isNightSiege: boolean,
  isReducedMotion: boolean,
): void {
  const cloudCount = 8;
  const wrapWidth = viewportWidth + 320;
  const driftVelocity = isReducedMotion ? 0 : (Math.abs(wind) < 4 ? 10 : wind * 1.15);
  const cloudFill = isNightSiege
    ? 'rgba(30, 41, 74, 0.42)'
    : biome.id === 'obsidian_crater' || biome.id === 'iron_mines'
      ? 'rgba(148, 86, 68, 0.28)'
      : biome.id === 'storm_ridge'
        ? 'rgba(51, 65, 85, 0.52)'
        : 'rgba(255, 255, 255, 0.34)';

  ctx.save();
  ctx.fillStyle = cloudFill;
  for (let index = 0; index < cloudCount; index += 1) {
    const seed = hashGridCoords(index + 5, 313);
    const baseOffset = ((seed % 1000) / 1000) * wrapWidth;
    const speedFactor = 0.55 + (index % 3) * 0.28;
    const rawX = (baseOffset + elapsedSec * driftVelocity * speedFactor) % wrapWidth;
    const cloudX = (rawX < 0 ? rawX + wrapWidth : rawX) - 160;
    const cloudY = viewportHeight * (0.09 + ((seed >> 4) % 100) / 360);
    const scale = 0.72 + ((seed >> 8) % 10) * 0.08;

    ctx.beginPath();
    ctx.ellipse(cloudX, cloudY, 54 * scale, 18 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX - 30 * scale, cloudY + 4 * scale, 34 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX + 34 * scale, cloudY + 5 * scale, 38 * scale, 15 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX + 6 * scale, cloudY - 10 * scale, 32 * scale, 15 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDistantCastleSpire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const keepWidth = 28 * scale;
  const keepHeight = 24 * scale;
  ctx.fillRect(x - keepWidth * 0.5, y - keepHeight, keepWidth, keepHeight + 12 * scale);

  ctx.fillRect(x - keepWidth * 0.65, y - keepHeight * 1.45, 9 * scale, keepHeight * 1.45);
  ctx.beginPath();
  ctx.moveTo(x - keepWidth * 0.7, y - keepHeight * 1.45);
  ctx.lineTo(x - keepWidth * 0.65 + 4.5 * scale, y - keepHeight * 2.05);
  ctx.lineTo(x - keepWidth * 0.65 + 10 * scale, y - keepHeight * 1.45);
  ctx.closePath();
  ctx.fill();

  ctx.fillRect(x + keepWidth * 0.32, y - keepHeight * 1.65, 10 * scale, keepHeight * 1.65);
  ctx.beginPath();
  ctx.moveTo(x + keepWidth * 0.28, y - keepHeight * 1.65);
  ctx.lineTo(x + keepWidth * 0.32 + 5 * scale, y - keepHeight * 2.35);
  ctx.lineTo(x + keepWidth * 0.32 + 11 * scale, y - keepHeight * 1.65);
  ctx.closePath();
  ctx.fill();

  ctx.fillRect(x - 3 * scale, y - keepHeight * 1.9, 6 * scale, keepHeight * 0.9);
  ctx.beginPath();
  ctx.moveTo(x - 4 * scale, y - keepHeight * 1.9);
  ctx.lineTo(x, y - keepHeight * 2.4);
  ctx.lineTo(x + 4 * scale, y - keepHeight * 1.9);
  ctx.closePath();
  ctx.fill();
}

function drawParallaxMountainRange(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  baseY: number,
  amplitude: number,
  parallaxOffset: number,
  color: string,
  freqA: number,
  freqB: number,
  phaseShift: number,
  spireSpacing: number,
  spireScale: number,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, viewportHeight);
  const stepPx = 18;
  for (let screenX = 0; screenX <= viewportWidth + stepPx; screenX += stepPx) {
    const sampleX = screenX + parallaxOffset;
    const ridgeY = baseY
      - Math.abs(Math.sin(sampleX * freqA + phaseShift)) * amplitude
      - Math.sin(sampleX * freqB + phaseShift * 1.7) * amplitude * 0.36
      - Math.cos(sampleX * freqB * 2.3) * amplitude * 0.12;
    ctx.lineTo(screenX, ridgeY);
  }
  ctx.lineTo(viewportWidth, viewportHeight);
  ctx.closePath();
  ctx.fill();

  const firstSpireIndex = Math.floor(parallaxOffset / spireSpacing);
  const lastSpireIndex = Math.ceil((parallaxOffset + viewportWidth) / spireSpacing);
  for (let spireIndex = firstSpireIndex; spireIndex <= lastSpireIndex; spireIndex += 1) {
    const spireWorldX = spireIndex * spireSpacing + ((hashGridCoords(spireIndex, 77) % 120) - 60);
    const spireScreenX = spireWorldX - parallaxOffset;
    if (spireScreenX < -60 || spireScreenX > viewportWidth + 60) {
      continue;
    }
    const peakY = baseY
      - Math.abs(Math.sin(spireWorldX * freqA + phaseShift)) * amplitude
      - Math.sin(spireWorldX * freqB + phaseShift * 1.7) * amplitude * 0.36;
    drawDistantCastleSpire(ctx, spireScreenX, peakY + 4, spireScale, color);
  }
  ctx.restore();
}

function drawAtmosphericBackdrop(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  sim: BastionSimulation,
  camera: BastionCameraState,
  biome: BiomeSpec,
  isReducedMotion: boolean,
): void {
  const isNightSiege = sim.worldRules.includes('night_siege');
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewportHeight);
  if (isNightSiege) {
    skyGrad.addColorStop(0, '#0a0f24');
    skyGrad.addColorStop(0.55, '#192244');
    skyGrad.addColorStop(1, '#2f3659');
  } else {
    skyGrad.addColorStop(0, biome.skyTopColor);
    skyGrad.addColorStop(0.56, biome.skyMidColor);
    skyGrad.addColorStop(1, biome.skyBottomColor);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);

  const starOpacity = isNightSiege
    ? 0.9
    : biome.id === 'mirror_ruins' || biome.id === 'eternal_citadel'
      ? 0.65
      : biome.id === 'frost_fjord' || biome.id === 'storm_ridge' || biome.id === 'obsidian_crater'
        ? 0.38
        : 0;
  if (starOpacity > 0) {
    drawStarfield(ctx, viewportWidth, viewportHeight, sim.elapsedSec, starOpacity, isReducedMotion);
  }

  if (biome.id === 'frost_fjord') {
    drawAuroraRibbons(ctx, viewportWidth, viewportHeight, sim.elapsedSec, isReducedMotion);
  }

  drawCelestialBody(
    ctx,
    viewportWidth,
    viewportHeight,
    biome,
    isNightSiege,
    sim.elapsedSec,
    isReducedMotion,
  );

  drawDriftingClouds(
    ctx,
    viewportWidth,
    viewportHeight,
    biome,
    sim.wind,
    sim.elapsedSec,
    isNightSiege,
    isReducedMotion,
  );

  const farParallaxX = camera.centerX * 0.16;
  const nearParallaxX = camera.centerX * 0.32;
  const farColor = isNightSiege ? shadeHex(biome.farMountainColor, 0.52) : biome.farMountainColor;
  const nearColor = isNightSiege ? shadeHex(biome.nearMountainColor, 0.5) : biome.nearMountainColor;

  drawParallaxMountainRange(
    ctx,
    viewportWidth,
    viewportHeight,
    viewportHeight * 0.68,
    viewportHeight * 0.18,
    farParallaxX,
    farColor,
    0.0028,
    0.0067,
    1.1,
    440,
    0.85,
  );

  drawParallaxMountainRange(
    ctx,
    viewportWidth,
    viewportHeight,
    viewportHeight * 0.77,
    viewportHeight * 0.14,
    nearParallaxX,
    nearColor,
    0.0041,
    0.0093,
    2.7,
    560,
    1.05,
  );

  const horizonMist = ctx.createLinearGradient(0, viewportHeight * 0.62, 0, viewportHeight);
  horizonMist.addColorStop(0, 'rgba(255, 255, 255, 0)');
  horizonMist.addColorStop(
    1,
    isNightSiege
      ? 'rgba(15, 23, 42, 0.35)'
      : rgbaFromHex(biome.skyBottomColor, 0.24),
  );
  ctx.fillStyle = horizonMist;
  ctx.fillRect(0, viewportHeight * 0.62, viewportWidth, viewportHeight * 0.38);
}

function drawAmbientParticles(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  sim: BastionSimulation,
  biome: BiomeSpec,
  isReducedMotion: boolean,
): void {
  const isAcidRain = sim.worldRules.includes('acid_rain');
  const isStorm = biome.id === 'storm_ridge' || sim.worldRules.includes('storm_gusts');
  const isEmbers = biome.id === 'obsidian_crater' || biome.id === 'iron_mines' || sim.worldRules.includes('lava_moat');
  const isSnow = biome.id === 'frost_fjord';
  const count = isReducedMotion ? 16 : 42;
  const timeSec = isReducedMotion ? 0 : sim.elapsedSec;
  const windDriftX = sim.wind * 2.4 + (isStorm ? 45 : 8);

  ctx.save();
  for (let index = 0; index < count; index += 1) {
    const seedA = hashGridCoords(index + 11, 509);
    const seedB = hashGridCoords(index + 29, 823);
    const baseX = (seedA % 10000) / 10000 * viewportWidth;
    const baseY = (seedB % 10000) / 10000 * viewportHeight;
    const verticalVelocity = isAcidRain || isStorm
      ? 210 + (seedA % 90)
      : isEmbers
        ? -(28 + (seedA % 36))
        : isSnow
          ? 38 + (seedA % 28)
          : 12 + (seedA % 18);

    const rawX = (baseX + timeSec * windDriftX * (0.6 + (index % 3) * 0.25)) % viewportWidth;
    const rawY = (baseY + timeSec * verticalVelocity) % viewportHeight;
    const px = rawX < 0 ? rawX + viewportWidth : rawX;
    const py = rawY < 0 ? rawY + viewportHeight : rawY;

    if (isAcidRain || isStorm) {
      ctx.strokeStyle = isAcidRain
        ? 'rgba(163, 230, 53, 0.45)'
        : 'rgba(199, 216, 255, 0.34)';
      ctx.lineWidth = isAcidRain ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + windDriftX * 0.045, py + 11);
      ctx.stroke();
    } else {
      const size = isSnow ? 1.6 + (seedB % 3) * 0.8 : 1.4 + (seedB % 3) * 0.7;
      ctx.fillStyle = rgbaFromHex(
        isEmbers ? '#fb923c' : biome.ambientParticleColor,
        0.35 + (index % 4) * 0.14,
      );
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWaterOrLavaMoat(
  ctx: CanvasRenderingContext2D,
  sim: BastionSimulation,
  biome: BiomeSpec,
  isReducedMotion: boolean,
): void {
  const { width, height, waterLevelY } = sim.terrain;
  const isLava = biome.isLavaWater || sim.worldRules.includes('lava_moat');
  const topColor = isLava ? '#ff771c' : biome.waterTopColor;
  const deepColor = isLava ? '#7f1108' : biome.waterDeepColor;
  const phase = isReducedMotion ? 0 : sim.elapsedSec;
  const windPush = sim.wind * 0.03;

  ctx.save();
  const baseGrad = ctx.createLinearGradient(0, waterLevelY - 8, 0, height);
  baseGrad.addColorStop(0, rgbaFromHex(topColor, isLava ? 0.94 : 0.74));
  baseGrad.addColorStop(0.42, rgbaFromHex(topColor, isLava ? 0.98 : 0.84));
  baseGrad.addColorStop(1, rgbaFromHex(deepColor, 0.96));

  ctx.beginPath();
  ctx.moveTo(0, height + 20);
  ctx.lineTo(0, waterLevelY);
  for (let x = 0; x <= width; x += 24) {
    const waveY = waterLevelY
      + Math.sin(x * 0.022 + phase * 2.2 + windPush * x * 0.01) * (isLava ? 2.8 : 4.2)
      + Math.cos(x * 0.048 - phase * 1.6) * 2;
    ctx.lineTo(x, waveY);
  }
  ctx.lineTo(width, height + 20);
  ctx.closePath();
  ctx.fillStyle = baseGrad;
  ctx.fill();

  ctx.beginPath();
  for (let x = 0; x <= width; x += 18) {
    const crestY = waterLevelY
      + Math.sin(x * 0.022 + phase * 2.2 + windPush * x * 0.01) * (isLava ? 2.8 : 4.2)
      + Math.cos(x * 0.048 - phase * 1.6) * 2;
    if (x === 0) {
      ctx.moveTo(x, crestY);
    } else {
      ctx.lineTo(x, crestY);
    }
  }
  ctx.strokeStyle = isLava ? 'rgba(254, 240, 138, 0.88)' : 'rgba(224, 242, 254, 0.72)';
  ctx.lineWidth = isLava ? 3 : 2.2;
  ctx.stroke();

  if (isLava) {
    ctx.strokeStyle = 'rgba(254, 215, 102, 0.52)';
    ctx.lineWidth = 2;
    for (let x = 35; x < width; x += 85) {
      const crackY = waterLevelY + 18 + ((hashGridCoords(x, 19) % 45));
      const wobble = Math.sin(phase * 1.8 + x * 0.05) * 6;
      ctx.beginPath();
      ctx.moveTo(x - 18, crackY);
      ctx.quadraticCurveTo(x + wobble, crackY + 7, x + 22, crackY - 3);
      ctx.stroke();
    }
    for (let ember = 0; ember < 28; ember += 1) {
      const ex = (hashGridCoords(ember, 613) % width);
      const lift = isReducedMotion ? 16 : ((phase * 28 + ember * 17) % 48);
      const ey = waterLevelY - lift;
      const alpha = clampValue(1 - lift / 48, 0, 1);
      ctx.fillStyle = `rgba(254, 215, 102, ${(alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ex + Math.sin(phase * 3 + ember) * 5, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.34)';
    ctx.lineWidth = 1.6;
    for (let layer = 1; layer <= 3; layer += 1) {
      const bandY = waterLevelY + layer * 17;
      for (let x = 20; x < width; x += 110) {
        const shift = isReducedMotion ? 0 : Math.sin(phase * 1.4 + layer + x * 0.01) * 14;
        ctx.beginPath();
        ctx.moveTo(x + shift, bandY);
        ctx.lineTo(x + shift + 36, bandY);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawWallTorch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  glowColor: string,
  elapsedSec: number,
  seed: number,
  isReducedMotion: boolean,
): void {
  const flicker = isReducedMotion ? 1 : 0.86 + Math.sin(elapsedSec * 16 + seed) * 0.14;
  ctx.save();
  const halo = ctx.createRadialGradient(x, y - 5, 1, x, y - 5, 22 * flicker);
  halo.addColorStop(0, rgbaFromHex(glowColor, 0.58));
  halo.addColorStop(1, rgbaFromHex(glowColor, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y - 5, 22 * flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3f352e';
  ctx.fillRect(x - 1.5, y - 1, 3, 9);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(x - 3, y - 2, 6, 2.5);

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 2);
  ctx.quadraticCurveTo(x - 3.5, y - 8 * flicker, x, y - 12 * flicker);
  ctx.quadraticCurveTo(x + 3.5, y - 8 * flicker, x + 3, y - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(x, y - 4.5, 1.8 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeraldicBanner(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  baseY: number,
  bannerColor: string,
  trimColor: string,
  wind: number,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const poleHeight = 36;
  const topY = baseY - poleHeight;
  const windDir = wind >= -2 ? 1 : -1;
  const windStrength = clampValue(Math.abs(wind) / 35, 0.25, 1.4);
  const waveA = isReducedMotion ? 2 : Math.sin(elapsedSec * (4.5 + windStrength * 3.5)) * (2.6 * windStrength);
  const waveB = isReducedMotion ? -1.5 : Math.cos(elapsedSec * (5.2 + windStrength * 4)) * (3.2 * windStrength);
  const flagLen = (20 + windStrength * 7) * windDir;

  ctx.save();
  ctx.strokeStyle = '#332b26';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(poleX, baseY);
  ctx.lineTo(poleX, topY);
  ctx.stroke();

  ctx.fillStyle = trimColor;
  ctx.beginPath();
  ctx.arc(poleX, topY - 1.5, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bannerColor;
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(poleX, topY + 2);
  ctx.quadraticCurveTo(poleX + flagLen * 0.5, topY + 1 + waveA, poleX + flagLen, topY + 3 + waveB);
  ctx.lineTo(poleX + flagLen * 0.78, topY + 8.5 + waveB * 0.7);
  ctx.lineTo(poleX + flagLen, topY + 14 + waveB);
  ctx.quadraticCurveTo(poleX + flagLen * 0.5, topY + 14 + waveA, poleX, topY + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(poleX + windDir * 2, topY + 8);
  ctx.quadraticCurveTo(poleX + flagLen * 0.45, topY + 8 + waveA * 0.7, poleX + flagLen * 0.74, topY + 8.5 + waveB * 0.65);
  ctx.stroke();
  ctx.restore();
}

function drawFortressBackdrop(
  ctx: CanvasRenderingContext2D,
  fortress: FortressState,
  sim: BastionSimulation,
  biome: BiomeSpec,
  isReducedMotion: boolean,
): void {
  const totalWidth = fortress.gridCols * fortress.cellSize;
  const baseY = fortress.originY + fortress.gridRows * fortress.cellSize;
  const plinthHeight = 14;

  ctx.save();
  const plinthGrad = ctx.createLinearGradient(0, baseY, 0, baseY + plinthHeight);
  plinthGrad.addColorStop(0, '#6b655c');
  plinthGrad.addColorStop(0.4, '#4d4841');
  plinthGrad.addColorStop(1, '#2b2824');
  ctx.fillStyle = plinthGrad;
  ctx.fillRect(fortress.originX - 8, baseY - 1, totalWidth + 16, plinthHeight);

  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(fortress.originX - 8, baseY - 1, totalWidth + 16, plinthHeight);

  ctx.fillStyle = '#8b8376';
  ctx.fillRect(fortress.originX - 10, baseY - 2, totalWidth + 20, 3);

  ctx.strokeStyle = 'rgba(24, 20, 18, 0.55)';
  ctx.lineWidth = 1;
  for (let x = fortress.originX + 12; x < fortress.originX + totalWidth; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, baseY + 1);
    ctx.lineTo(x, baseY + plinthHeight - 1);
    ctx.stroke();
  }

  const centerPlinthX = fortress.originX + totalWidth * 0.5;
  ctx.fillStyle = fortress.bannerColor;
  ctx.strokeStyle = fortress.trimColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(centerPlinthX - 8, baseY + 1);
  ctx.lineTo(centerPlinthX + 8, baseY + 1);
  ctx.lineTo(centerPlinthX + 7, baseY + 9);
  ctx.lineTo(centerPlinthX, baseY + 13);
  ctx.lineTo(centerPlinthX - 7, baseY + 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const throneCol = Math.floor(fortress.gridCols / 2);
  const archLeft = fortress.originX + throneCol * fortress.cellSize - 3;
  const archTop = fortress.originY + (fortress.gridRows - 2) * fortress.cellSize - 2;
  const archWidth = fortress.cellSize + 6;
  const archHeight = fortress.cellSize * 2 + 2;

  ctx.fillStyle = '#241e1b';
  ctx.beginPath();
  ctx.moveTo(archLeft, archTop + archHeight);
  ctx.lineTo(archLeft, archTop + 14);
  ctx.quadraticCurveTo(archLeft, archTop, archLeft + archWidth * 0.5, archTop - 4);
  ctx.quadraticCurveTo(archLeft + archWidth, archTop, archLeft + archWidth, archTop + 14);
  ctx.lineTo(archLeft + archWidth, archTop + archHeight);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#5c5349';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = rgbaFromHex(fortress.bannerColor, 0.58);
  ctx.fillRect(archLeft + 5, archTop + 8, archWidth - 10, archHeight - 10);
  ctx.strokeStyle = fortress.trimColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(archLeft + 6, archTop + 9, archWidth - 12, archHeight - 12);

  drawWallTorch(
    ctx,
    archLeft - 4,
    archTop + 17,
    biome.torchGlowColor,
    sim.elapsedSec,
    fortress.id * 11 + 1,
    isReducedMotion,
  );
  drawWallTorch(
    ctx,
    archLeft + archWidth + 4,
    archTop + 17,
    biome.torchGlowColor,
    sim.elapsedSec,
    fortress.id * 11 + 2,
    isReducedMotion,
  );

  let leftTopY = baseY - 40;
  let leftBannerX = fortress.originX + fortress.cellSize * 1.5;
  let rightTopY = baseY - 40;
  let rightBannerX = fortress.originX + totalWidth - fortress.cellSize * 1.5;

  for (const block of fortress.blocks) {
    if (block.hp <= 0) {
      continue;
    }
    const rect = blockWorldRect(fortress, block.gx, block.gy);
    if (block.gx <= Math.floor(fortress.gridCols * 0.35) && rect.y < leftTopY) {
      leftTopY = rect.y;
      leftBannerX = rect.x + rect.width * 0.5;
    }
    if (block.gx >= Math.ceil(fortress.gridCols * 0.65) && rect.y < rightTopY) {
      rightTopY = rect.y;
      rightBannerX = rect.x + rect.width * 0.5;
    }
  }

  drawHeraldicBanner(
    ctx,
    leftBannerX,
    leftTopY + 2,
    fortress.bannerColor,
    fortress.trimColor,
    sim.wind,
    sim.elapsedSec,
    isReducedMotion,
  );
  drawHeraldicBanner(
    ctx,
    rightBannerX,
    rightTopY + 2,
    fortress.bannerColor,
    fortress.trimColor,
    sim.wind,
    sim.elapsedSec + 0.9,
    isReducedMotion,
  );
  ctx.restore();
}

function drawFortificationArt(
  ctx: CanvasRenderingContext2D,
  fortificationId: FortificationId,
  x: number,
  y: number,
  size: number,
  fillColor: string,
  trimColor: string,
  elapsedSec: number,
  wind: number,
  block: CastleBlock | null,
  facingDir: 1 | -1,
  isReducedMotion: boolean,
): void {
  const half = size * 0.5;
  const cx = x + half;
  const cy = y + half;
  const isDisabled = block !== null && (block.empRounds > 0 || block.freezeRounds > 0);

  switch (fortificationId) {
    case 'wood_wall': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1;
      for (let plank = 1; plank < 4; plank += 1) {
        const py = y + plank * (size / 4);
        ctx.beginPath();
        ctx.moveTo(x + 1, py);
        ctx.lineTo(x + size - 1, py);
        ctx.stroke();
      }
      ctx.fillStyle = shadeHex(fillColor, 0.82);
      ctx.fillRect(x + 2, y + 1, 3, size - 2);
      ctx.fillRect(x + size - 5, y + 1, 3, size - 2);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(x + 3, y + 3, 1.5, 1.5);
      ctx.fillRect(x + size - 4.5, y + 3, 1.5, 1.5);
      ctx.fillRect(x + 3, y + size - 4.5, 1.5, 1.5);
      ctx.fillRect(x + size - 4.5, y + size - 4.5, 1.5, 1.5);
      break;
    }
    case 'stone_wall': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = shadeHex(fillColor, 1.15);
      ctx.fillRect(x + 1, y + 1, size - 2, 2);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 7);
      ctx.lineTo(x + size - 1, y + 7);
      ctx.moveTo(x + 1, y + 14);
      ctx.lineTo(x + size - 1, y + 14);
      ctx.moveTo(x + 10, y + 1);
      ctx.lineTo(x + 10, y + 7);
      ctx.moveTo(x + 5, y + 7);
      ctx.lineTo(x + 5, y + 14);
      ctx.moveTo(x + 15, y + 7);
      ctx.lineTo(x + 15, y + 14);
      ctx.moveTo(x + 10, y + 14);
      ctx.lineTo(x + 10, y + size - 1);
      ctx.stroke();
      break;
    }
    case 'iron_plate': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + size - 4);
      ctx.lineTo(x + size - 4, y + 3);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      const rivetOffsets = [
        [3.5, 3.5],
        [size - 3.5, 3.5],
        [3.5, size - 3.5],
        [size - 3.5, size - 3.5],
      ];
      for (const [rx, ry] of rivetOffsets) {
        ctx.beginPath();
        ctx.arc(x + rx, y + ry, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'ricochet_roof': {
      ctx.fillStyle = '#2d3b49';
      ctx.fillRect(x, y + size * 0.55, size, size * 0.45);
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      if (facingDir === 1) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + size, y + size);
        ctx.lineTo(x, y + size);
      } else {
        ctx.moveTo(x, y + size);
        ctx.lineTo(x + size, y);
        ctx.lineTo(x + size, y + size);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (facingDir === 1) {
        ctx.moveTo(x + 1, y + 1);
        ctx.lineTo(x + size - 1, y + size - 1);
      } else {
        ctx.moveTo(x + 1, y + size - 1);
        ctx.lineTo(x + size - 1, y + 1);
      }
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (facingDir === 1) {
        ctx.moveTo(x + 3, y + 4);
        ctx.lineTo(x + size - 4, y + size - 3);
      } else {
        ctx.moveTo(x + 4, y + size - 3);
        ctx.lineTo(x + size - 3, y + 4);
      }
      ctx.stroke();
      break;
    }
    case 'treasury_vault': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      ctx.fillStyle = '#5c4218';
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 5.2, Math.PI, 0);
      ctx.lineTo(cx + 5.2, y + size - 3);
      ctx.lineTo(cx - 5.2, y + size - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 0.9, cy + 1, 1.8, 4.2);
      break;
    }
    case 'buttress_arch': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#26221e';
      ctx.beginPath();
      ctx.arc(cx, y + size, size * 0.34, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, y + size, size * 0.36, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = shadeHex(fillColor, 1.18);
      ctx.beginPath();
      ctx.moveTo(cx - 2.6, y + 2);
      ctx.lineTo(cx + 2.6, y + 2);
      ctx.lineTo(cx + 1.8, y + 7);
      ctx.lineTo(cx - 1.8, y + 7);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'alchemy_cauldron': {
      ctx.fillStyle = '#3c3834';
      ctx.fillRect(x, y + size - 5, size, 5);
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 7);
      ctx.lineTo(x + size - 3, y + 7);
      ctx.stroke();
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(x + 4.5, y + 4.5, size - 9, 3);
      const bubbleLift = isReducedMotion ? 2 : (elapsedSec * 9) % 6;
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(cx - 2.5, y + 4 - bubbleLift * 0.6, 1.5, 0, Math.PI * 2);
      ctx.arc(cx + 2.6, y + 5 - ((bubbleLift + 3) % 6) * 0.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'interceptor_ballista': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x + 2, y + size - 7, size - 4, 7);
      const aimSweep = isDisabled || isReducedMotion ? -0.45 : -0.45 + Math.sin(elapsedSec * 2.1) * 0.25;
      ctx.save();
      ctx.translate(cx, y + size - 8);
      ctx.scale(facingDir, 1);
      ctx.rotate(aimSweep);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, -Math.PI * 0.72, Math.PI * 0.12);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4, -5.5);
      ctx.lineTo(5.5, 2.5);
      ctx.stroke();
      const hasAmmo = block === null || block.interceptsLeft > 0;
      ctx.strokeStyle = hasAmmo ? '#fde047' : '#94a3b8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(7, -6);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'windmill_deflector': {
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + size);
      ctx.lineTo(x + 6, y + 5);
      ctx.lineTo(x + size - 6, y + 5);
      ctx.lineTo(x + size - 3, y + size);
      ctx.closePath();
      ctx.fill();
      const spinSpeed = isDisabled || isReducedMotion ? 0 : 2.6 + Math.abs(wind) * 0.06;
      const bladeAngle = elapsedSec * spinSpeed;
      ctx.save();
      ctx.translate(cx, y + 8);
      ctx.rotate(bladeAngle);
      for (let blade = 0; blade < 4; blade += 1) {
        ctx.rotate(Math.PI * 0.5);
        ctx.fillStyle = trimColor;
        ctx.fillRect(-1.2, -11, 3.6, 9);
        ctx.strokeStyle = '#3f2e1f';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-1.2, -11, 3.6, 9);
      }
      ctx.fillStyle = '#3f2e1f';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'watchtower_spire': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x + 4, y + 2, size - 8, size - 2);
      ctx.fillRect(x + 2, y, size - 4, 4);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 7, y + 6, size - 14, 6);
      const glowPulse = isDisabled ? 0.25 : isReducedMotion ? 0.85 : 0.72 + Math.sin(elapsedSec * 4) * 0.25;
      ctx.fillStyle = `rgba(253, 224, 71, ${glowPulse.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, y + 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (!isDisabled) {
        const beam = ctx.createRadialGradient(cx, y + 9, 2, cx, y + 9, 14);
        beam.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        beam.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.arc(cx, y + 9, 14, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'granite_monolith': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = shadeHex(fillColor, 1.24);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x + size - 3, y + 3);
      ctx.lineTo(x + 3, y + 3);
      ctx.lineTo(x + 3, y + size - 3);
      ctx.lineTo(x, y + size);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.moveTo(x + size, y);
      ctx.lineTo(x + size, y + size);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x + 3, y + size - 3);
      ctx.lineTo(x + size - 3, y + size - 3);
      ctx.lineTo(x + size - 3, y + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#27292c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4, y + 4, size - 8, size - 8);
      break;
    }
    case 'lightning_rod': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x + 2, y + size - 7, size - 4, 7);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, y + size - 7);
      ctx.lineTo(cx, y - 5);
      ctx.stroke();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx - 4, y + 7);
      ctx.lineTo(cx + 4, y + 7);
      ctx.moveTo(cx - 3, y + 2);
      ctx.lineTo(cx + 3, y + 2);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(cx, y - 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (!isDisabled && (block === null || block.interceptsLeft > 0)) {
        const arcOffset = isReducedMotion ? 3 : Math.sin(elapsedSec * 18) * 4;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - 5, y - 3);
        ctx.lineTo(cx, y - 6 + arcOffset * 0.4);
        ctx.lineTo(cx + 5, y - 3);
        ctx.stroke();
      }
      break;
    }
    case 'ammo_forge': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      const glow = isDisabled ? 0.3 : isReducedMotion ? 0.85 : 0.72 + Math.sin(elapsedSec * 8) * 0.24;
      ctx.fillStyle = `rgba(249, 115, 22, ${glow.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, y + size - 6, 5.5, Math.PI, 0);
      ctx.lineTo(cx + 5.5, y + size - 2);
      ctx.lineTo(cx - 5.5, y + size - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 3, y + size - 6, 6, 3);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(cx - 5.5, y + 4, 11, 3);
      ctx.fillRect(cx - 2.5, y + 7, 5, 3);
      break;
    }
    case 'rune_barrier': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, y + 3);
      ctx.lineTo(x + size - 4, cy);
      ctx.lineTo(cx, y + size - 3);
      ctx.lineTo(x + 4, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, y + 5);
      ctx.lineTo(cx, y + size - 5);
      ctx.stroke();
      if (block !== null && block.runeShieldReady && !isDisabled) {
        const shimmer = isReducedMotion ? 0.4 : 0.28 + Math.sin(elapsedSec * 5) * 0.14;
        ctx.fillStyle = `rgba(85, 214, 230, ${shimmer.toFixed(3)})`;
        ctx.strokeStyle = 'rgba(165, 243, 252, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.64, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'decoy_throne': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      ctx.fillStyle = '#1f1620';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 4.5, cy + 5, 9, 4);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 2);
      ctx.lineTo(cx - 3, cy - 6);
      ctx.lineTo(cx, cy - 3.5);
      ctx.lineTo(cx + 3, cy - 6);
      ctx.lineTo(cx + 4, cy - 2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'trapdoor_hatch': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, y + 1);
      ctx.lineTo(cx, y + size - 1);
      ctx.stroke();
      ctx.fillStyle = trimColor;
      ctx.fillRect(x + 1, y + 3, 4, 3);
      ctx.fillRect(x + 1, y + size - 6, 4, 3);
      ctx.fillRect(x + size - 5, y + 3, 4, 3);
      ctx.fillRect(x + size - 5, y + size - 6, 4, 3);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy + 1);
      ctx.lineTo(cx, cy - 3);
      ctx.lineTo(cx + 3, cy + 1);
      ctx.stroke();
      break;
    }
    case 'artillery_bastion': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = trimColor;
      ctx.fillRect(x, y, size, 4);
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#27272a';
      const barrelStartX = facingDir === 1 ? cx - 2 : cx - 7;
      ctx.fillRect(barrelStartX, cy - 1, 9, 4);
      ctx.fillStyle = trimColor;
      const muzzleX = facingDir === 1 ? cx + 5 : cx - 7;
      ctx.fillRect(muzzleX, cy - 1.5, 2, 5);
      break;
    }
    case 'repair_scaffold': {
      ctx.fillStyle = 'rgba(63, 42, 24, 0.42)';
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      ctx.strokeStyle = fillColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + size - 2, y + size - 2);
      ctx.moveTo(x + size - 2, y + 2);
      ctx.lineTo(x + 2, y + size - 2);
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cx - 3, cy - 1, 6, 2);
      ctx.fillRect(cx - 1, cy - 3, 2, 6);
      break;
    }
    case 'fire_brazier': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x + 2, y + size - 7, size - 4, 7);
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 10);
      ctx.lineTo(x + size - 3, y + 10);
      ctx.lineTo(x + size - 6, y + 14);
      ctx.lineTo(x + 6, y + 14);
      ctx.closePath();
      ctx.fill();
      if (!isDisabled) {
        const flicker = isReducedMotion ? 1 : 0.85 + Math.sin(elapsedSec * 14 + x) * 0.2;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 10);
        ctx.quadraticCurveTo(cx - 4, y + 2 - 5 * flicker, cx, y - 5 * flicker);
        ctx.quadraticCurveTo(cx + 4, y + 2 - 5 * flicker, x + size - 4, y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(x + 7, y + 10);
        ctx.quadraticCurveTo(cx, y + 2 - 2 * flicker, cx, y + 1 - 2 * flicker);
        ctx.quadraticCurveTo(cx, y + 2 - 2 * flicker, x + size - 7, y + 10);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'royal_bunker_core': {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
      ctx.beginPath();
      ctx.moveTo(x + 2, cy);
      ctx.lineTo(x + size - 2, cy);
      ctx.moveTo(cx, y + 2);
      ctx.lineTo(cx, y + size - 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      if (block !== null && block.runeShieldReady && !isDisabled) {
        const pulse = isReducedMotion ? 0.34 : 0.24 + Math.sin(elapsedSec * 4.5) * 0.12;
        ctx.strokeStyle = `rgba(250, 204, 21, ${(pulse + 0.48).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x - 1.5, y - 1.5, size + 3, size + 3);
      }
      break;
    }
  }
}

function drawBlockCracks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  hpRatio: number,
): void {
  if (hpRatio >= 0.66) {
    return;
  }
  ctx.save();
  ctx.strokeStyle = '#14110f';
  ctx.lineWidth = hpRatio < 0.33 ? 1.6 : 1.15;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 3);
  ctx.lineTo(x + size * 0.45, y + size * 0.5);
  ctx.lineTo(x + size * 0.32, y + size - 3);
  ctx.stroke();

  if (hpRatio < 0.33) {
    ctx.fillStyle = 'rgba(15, 12, 10, 0.26)';
    ctx.fillRect(x, y, size, size);
    ctx.beginPath();
    ctx.moveTo(x + size - 3, y + 4);
    ctx.lineTo(x + size * 0.55, y + size * 0.46);
    ctx.lineTo(x + size - 2, y + size - 4);
    ctx.moveTo(x + size * 0.45, y + size * 0.5);
    ctx.lineTo(x + size * 0.72, y + size * 0.64);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlockStatuses(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  block: CastleBlock,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  if (block.burnRounds > 0) {
    const wave = isReducedMotion ? 1 : 0.75 + Math.sin(elapsedSec * 15 + block.id) * 0.25;
    ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 2);
    ctx.lineTo(x + 7, y - 5 * wave);
    ctx.lineTo(x + 11, y + 1);
    ctx.lineTo(x + 15, y - 6 * wave);
    ctx.lineTo(x + size - 2, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x + 10, y - 1, 2 * wave, 0, Math.PI * 2);
    ctx.fill();
  }

  if (block.freezeRounds > 0) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 7);
    ctx.lineTo(x + 8, y + 2);
    ctx.moveTo(x + 9, y + size - 3);
    ctx.lineTo(x + size - 3, y + 9);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + size);
    ctx.lineTo(x + 5, y + size + 4);
    ctx.lineTo(x + 7, y + size);
    ctx.moveTo(x + 12, y + size);
    ctx.lineTo(x + 14.5, y + size + 5);
    ctx.lineTo(x + 17, y + size);
    ctx.fill();
  }

  if (block.acidRounds > 0) {
    const drip = isReducedMotion ? 2 : (elapsedSec * 7 + block.id) % 4;
    ctx.fillStyle = 'rgba(132, 204, 22, 0.34)';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(x + 1, y, size - 2, 2.5);
    ctx.beginPath();
    ctx.arc(x + 5, y + 4 + drip, 1.6, 0, Math.PI * 2);
    ctx.arc(x + 14, y + 3 + ((drip + 2) % 4), 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (block.empRounds > 0) {
    ctx.fillStyle = 'rgba(99, 102, 241, 0.28)';
    ctx.fillRect(x, y, size, size);
    const sparkJitter = isReducedMotion ? 0 : Math.sin(elapsedSec * 24 + block.id * 3) * 3;
    ctx.strokeStyle = '#a5b4fc';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 5);
    ctx.lineTo(x + size * 0.5, y + size * 0.5 + sparkJitter);
    ctx.lineTo(x + size - 2, y + size - 5);
    ctx.stroke();
  }
}

function drawFortressBlock(
  ctx: CanvasRenderingContext2D,
  fortress: FortressState,
  block: CastleBlock,
  elapsedSec: number,
  wind: number,
  isReducedMotion: boolean,
): void {
  const rect = blockWorldRect(fortress, block.gx, block.gy);
  const drawY = rect.y + block.fallOffsetY;
  const spec = getFortificationSpec(block.fortificationId);

  const facingDir: 1 | -1 = fortress.turrets[0]?.facingDir ?? (fortress.team === 0 ? 1 : -1);

  ctx.save();
  drawFortificationArt(
    ctx,
    block.fortificationId,
    rect.x,
    drawY,
    rect.width,
    spec.fillColor,
    spec.trimColor,
    elapsedSec,
    wind,
    block,
    facingDir,
    isReducedMotion,
  );

  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(rect.x + 0.5, drawY + 0.5, rect.width - 1, rect.height - 1);

  drawBlockCracks(ctx, rect.x, drawY, rect.width, block.hp / Math.max(1, block.maxHp));
  drawBlockStatuses(ctx, rect.x, drawY, rect.width, block, elapsedSec, isReducedMotion);
  ctx.restore();
}

function drawKing(
  ctx: CanvasRenderingContext2D,
  fortress: FortressState,
  king: KingEntity,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const bob = isReducedMotion || !king.isAlive ? 0 : Math.sin(elapsedSec * 3.1 + fortress.id) * 1.1;
  const baseX = king.x;
  const baseY = king.y;

  ctx.save();
  ctx.fillStyle = '#4a2f1d';
  ctx.strokeStyle = '#1b120c';
  ctx.lineWidth = 1.3;
  ctx.fillRect(baseX - 9, baseY - 11, 18, 29);
  ctx.strokeRect(baseX - 9, baseY - 11, 18, 29);

  ctx.fillStyle = fortress.trimColor;
  ctx.beginPath();
  ctx.arc(baseX - 9, baseY - 12, 2.3, 0, Math.PI * 2);
  ctx.arc(baseX + 9, baseY - 12, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fortress.bannerColor;
  ctx.fillRect(baseX - 6.5, baseY - 8, 13, 24);

  ctx.save();
  ctx.translate(baseX, baseY + bob);
  if (king.mood === 'hurt') {
    ctx.rotate(0.12);
  } else if (king.mood === 'defeated') {
    ctx.translate(0, 4);
    ctx.rotate(-0.18);
  }

  ctx.fillStyle = fortress.bannerColor;
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7.5, 16);
  ctx.lineTo(-6, 1);
  ctx.lineTo(6, 1);
  ctx.lineTo(7.5, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-3, 2, 6, 14);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-0.8, 5, 1.6, 1.6);
  ctx.fillRect(-0.8, 10, 1.6, 1.6);

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 2.5, 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde2c4';
  ctx.strokeStyle = '#1f1612';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, -4.5, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d6d3d1';
  ctx.beginPath();
  ctx.arc(0, -1.6, 4.4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.fill();

  ctx.strokeStyle = '#181412';
  ctx.fillStyle = '#181412';
  ctx.lineWidth = 1.1;
  if (king.mood === 'defeated') {
    ctx.beginPath();
    ctx.moveTo(-3.2, -6.4);
    ctx.lineTo(-1, -4.2);
    ctx.moveTo(-1, -6.4);
    ctx.lineTo(-3.2, -4.2);
    ctx.moveTo(1, -6.4);
    ctx.lineTo(3.2, -4.2);
    ctx.moveTo(3.2, -6.4);
    ctx.lineTo(1, -4.2);
    ctx.stroke();
  } else if (king.mood === 'hurt') {
    ctx.beginPath();
    ctx.moveTo(-3.4, -6.2);
    ctx.lineTo(-1.2, -5);
    ctx.lineTo(-3.4, -3.8);
    ctx.moveTo(3.4, -6.2);
    ctx.lineTo(1.2, -5);
    ctx.lineTo(3.4, -3.8);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -2.1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (king.mood === 'alert') {
    ctx.beginPath();
    ctx.arc(-2.1, -5.2, 1.25, 0, Math.PI * 2);
    ctx.arc(2.1, -5.2, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3.6, -7.2);
    ctx.lineTo(-1, -6.3);
    ctx.moveTo(3.6, -7.2);
    ctx.lineTo(1, -6.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.8, -2.2);
    ctx.lineTo(1.8, -2.2);
    ctx.stroke();
  } else if (king.mood === 'cheer') {
    ctx.beginPath();
    ctx.arc(-2.1, -5.2, 1.1, 0, Math.PI * 2);
    ctx.arc(2.1, -5.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -2.8, 2.2, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6.5, 4);
    ctx.lineTo(11, -11);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(11.5, -12, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-2, -5.2, 1.05, 0, Math.PI * 2);
    ctx.arc(2, -5.2, 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -2.8, 1.7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(0, -9.5);
  if (king.mood === 'defeated') {
    ctx.translate(4, 2);
    ctx.rotate(0.55);
  }
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-5.4, 0.8);
  ctx.lineTo(-5.8, -5.2);
  ctx.lineTo(-2.4, -2);
  ctx.lineTo(0, -6.8);
  ctx.lineTo(2.4, -2);
  ctx.lineTo(5.8, -5.2);
  ctx.lineTo(5.4, 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fortress.team === 0 ? '#38bdf8' : '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -1.6, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  if (king.isAlive && (king.aegisShield > 0 || king.mood === 'shielded')) {
    const pulse = isReducedMotion ? 1 : 0.94 + Math.sin(elapsedSec * 4.5) * 0.06;
    const shieldGrad = ctx.createRadialGradient(baseX, baseY, 8, baseX, baseY, 24 * pulse);
    shieldGrad.addColorStop(0, 'rgba(250, 204, 21, 0.08)');
    shieldGrad.addColorStop(0.75, 'rgba(250, 204, 21, 0.25)');
    shieldGrad.addColorStop(1, 'rgba(254, 240, 138, 0.72)');
    ctx.fillStyle = shieldGrad;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(baseX, baseY, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const barWidth = 44;
  const barHeight = 6;
  const barX = baseX - barWidth * 0.5;
  const barY = baseY - 29;
  const hpRatio = clampValue(king.hp / Math.max(1, king.maxHp), 0, 1);
  const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.28 ? '#f59e0b' : '#ef4444';

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(barX - 1.5, barY - 1.5, barWidth + 3, barHeight + 3);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, barY, barWidth, barHeight);
  ctx.fillStyle = hpColor;
  ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);

  if (king.aegisShield > 0) {
    const shieldRatio = clampValue(king.aegisShield / Math.max(1, king.maxHp), 0, 1);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(barX, barY - 3, barWidth * shieldRatio, 2.5);
  }

  ctx.strokeStyle = fortress.trimColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2);

  ctx.font = '700 9px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#0f172a';
  const hpText = king.isAlive ? `${Math.ceil(king.hp)}` : 'ПОРАЖЁН';
  ctx.strokeText(hpText, baseX, barY - (king.aegisShield > 0 ? 4 : 2));
  ctx.fillStyle = king.isAlive ? '#fef9c3' : '#fca5a5';
  ctx.fillText(hpText, baseX, barY - (king.aegisShield > 0 ? 4 : 2));
  ctx.restore();
}

function drawTurretMount(
  ctx: CanvasRenderingContext2D,
  turret: TurretMount,
  fortress: FortressState,
  isActive: boolean,
  aimAngleDeg: number,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const effectiveAngleDeg = isActive ? aimAngleDeg : 32;
  const angleRad = (effectiveAngleDeg * Math.PI) / 180;
  const worldAngleRad = Math.atan2(-Math.sin(angleRad), Math.cos(angleRad) * turret.facingDir);
  const scale = turret.isAuxiliary ? 0.84 : 1;

  ctx.save();
  ctx.translate(turret.x, turret.y);

  if (isActive) {
    const pulse = isReducedMotion ? 1 : 0.92 + Math.sin(elapsedSec * 6) * 0.1;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 1, 15 * scale * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.save();
  ctx.scale(scale, scale);
  ctx.rotate(worldAngleRad);

  const barrelGrad = ctx.createLinearGradient(0, -5, 0, 5);
  barrelGrad.addColorStop(0, '#64748b');
  barrelGrad.addColorStop(0.45, '#334155');
  barrelGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = barrelGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-8, -5.2);
  ctx.lineTo(15, -3.5);
  ctx.lineTo(15, 3.5);
  ctx.lineTo(-8, 5.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d97706';
  ctx.fillRect(-5, -5.2, 2.5, 10.4);
  ctx.fillRect(4, -4.4, 2.4, 8.8);
  ctx.fillRect(13.2, -4.3, 3.2, 8.6);
  ctx.beginPath();
  ctx.arc(-9.2, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = '#6c472b';
  ctx.strokeStyle = '#291a0e';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10 * turret.facingDir, 6);
  ctx.lineTo(-3 * turret.facingDir, 0);
  ctx.lineTo(6 * turret.facingDir, 2);
  ctx.lineTo(6 * turret.facingDir, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const wheelY = 5.5;
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, wheelY, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1;
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const spokeAngle = (spoke * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(spokeAngle) * -4.8, wheelY + Math.sin(spokeAngle) * -4.8);
    ctx.lineTo(Math.cos(spokeAngle) * 4.8, wheelY + Math.sin(spokeAngle) * 4.8);
    ctx.stroke();
  }
  ctx.fillStyle = fortress.trimColor;
  ctx.beginPath();
  ctx.arc(0, wheelY, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawFortressFogOfWar(
  ctx: CanvasRenderingContext2D,
  fortress: FortressState,
  revealedSet: ReadonlySet<string>,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const drift = isReducedMotion ? 0 : Math.sin(elapsedSec * 0.9 + fortress.id) * 4;
  ctx.save();
  for (let gy = 0; gy < fortress.gridRows; gy += 1) {
    for (let gx = 0; gx < fortress.gridCols; gx += 1) {
      if (revealedSet.has(`${gx},${gy}`)) {
        continue;
      }
      const rect = blockWorldRect(fortress, gx, gy);
      const cellSeed = hashGridCoords(gx + fortress.id * 17, gy + 31);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.84)';
      ctx.fillRect(rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.beginPath();
      ctx.arc(
        rect.x + rect.width * 0.5 + ((cellSeed % 7) - 3) + drift * 0.5,
        rect.y + rect.height * 0.5 + (((cellSeed >> 3) % 7) - 3),
        rect.width * 0.68,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFortressSmokeCurtain(
  ctx: CanvasRenderingContext2D,
  fortress: FortressState,
  viewerTeam: TeamSide,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  if (fortress.smokeRounds <= 0) {
    return;
  }
  const totalWidth = fortress.gridCols * fortress.cellSize;
  const totalHeight = fortress.gridRows * fortress.cellSize;
  const alphaScale = fortress.team === viewerTeam ? 0.34 : 0.78;
  const drift = isReducedMotion ? 0 : elapsedSec * 0.8;

  ctx.save();
  for (let index = 0; index < 14; index += 1) {
    const seed = hashGridCoords(index + fortress.id * 29, 443);
    const px = fortress.originX + ((seed % 100) / 100) * totalWidth + Math.sin(drift + index) * 8;
    const py = fortress.originY + (((seed >> 4) % 100) / 100) * totalHeight;
    const radius = 26 + (seed % 22);
    const grad = ctx.createRadialGradient(px, py, 4, px, py, radius);
    grad.addColorStop(0, `rgba(148, 163, 184, ${(alphaScale * 0.9).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(100, 116, 139, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCogwheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  teethCount: number,
  rotationRad: number,
  fillColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let tooth = 0; tooth < teethCount; tooth += 1) {
    const a0 = (tooth / teethCount) * Math.PI * 2;
    const a1 = ((tooth + 0.25) / teethCount) * Math.PI * 2;
    const a2 = ((tooth + 0.5) / teethCount) * Math.PI * 2;
    const a3 = ((tooth + 0.75) / teethCount) * Math.PI * 2;
    if (tooth === 0) {
      ctx.moveTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
    } else {
      ctx.lineTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
    }
    ctx.lineTo(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius);
    ctx.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    ctx.lineTo(Math.cos(a3) * innerRadius, Math.sin(a3) * innerRadius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(0, 0, innerRadius * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPortalVortex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  outerColor: string,
  coreColor: string,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const rx = width * 0.48;
  const ry = height * 0.48;
  const spin = isReducedMotion ? 0 : elapsedSec * 3.4;

  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 4, x, y, ry * 1.35);
  glow.addColorStop(0, rgbaFromHex(coreColor, 0.85));
  glow.addColorStop(0.55, rgbaFromHex(outerColor, 0.45));
  glow.addColorStop(1, rgbaFromHex(outerColor, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 1.4, ry * 1.3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = rgbaFromHex(outerColor, 0.78);
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  for (let arc = 0; arc < 3; arc += 1) {
    const startAngle = spin + (arc * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.65, ry * 0.65, 0, startAngle, startAngle + 1.15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMechanism(
  ctx: CanvasRenderingContext2D,
  mechanism: MechanismInstance,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const spec = getMechanismSpec(mechanism.id);
  if (spec.destructible && mechanism.hp <= 0) {
    return;
  }

  const halfW = mechanism.width * 0.5;
  const halfH = mechanism.height * 0.5;
  const isDisabled = mechanism.disabledRounds > 0;

  ctx.save();
  if (isDisabled) {
    ctx.globalAlpha = 0.62;
  }

  switch (mechanism.id) {
    case 'powder_barrel': {
      ctx.fillStyle = '#7c2d12';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#27272a';
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH + 5, mechanism.width, 3.5);
      ctx.fillRect(mechanism.x - halfW, mechanism.y + halfH - 8.5, mechanism.width, 3.5);

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(mechanism.x - halfW + 1, mechanism.y - 6, mechanism.width - 2, 12);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(mechanism.x, mechanism.y - 4.5);
      ctx.lineTo(mechanism.x + 5, mechanism.y);
      ctx.lineTo(mechanism.x, mechanism.y + 4.5);
      ctx.lineTo(mechanism.x - 5, mechanism.y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mechanism.x, mechanism.y - halfH);
      ctx.quadraticCurveTo(mechanism.x + 4, mechanism.y - halfH - 6, mechanism.x + 7, mechanism.y - halfH - 8);
      ctx.stroke();
      const sparkR = isReducedMotion ? 2.5 : 2 + Math.sin(elapsedSec * 20) * 1.1;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(mechanism.x + 7, mechanism.y - halfH - 8, sparkR, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'portcullis_gate': {
      const frameTop = mechanism.baseY - halfH - 12;
      ctx.fillStyle = '#4b5563';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mechanism.baseX - halfW - 6, frameTop, mechanism.width + 12, 14);
      ctx.strokeRect(mechanism.baseX - halfW - 6, frameTop, mechanism.width + 12, 14);

      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mechanism.baseX - halfW + 4, frameTop + 14);
      ctx.lineTo(mechanism.x - halfW + 4, mechanism.y - halfH);
      ctx.moveTo(mechanism.baseX + halfW - 4, frameTop + 14);
      ctx.lineTo(mechanism.x + halfW - 4, mechanism.y - halfH);
      ctx.stroke();

      ctx.fillStyle = 'rgba(31, 41, 55, 0.72)';
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);
      for (let gx = mechanism.x - halfW + 7; gx < mechanism.x + halfW; gx += 7) {
        ctx.beginPath();
        ctx.moveTo(gx, mechanism.y - halfH);
        ctx.lineTo(gx, mechanism.y + halfH + 5);
        ctx.stroke();
      }
      for (let gy = mechanism.y - halfH + 18; gy < mechanism.y + halfH; gy += 22) {
        ctx.beginPath();
        ctx.moveTo(mechanism.x - halfW, gy);
        ctx.lineTo(mechanism.x + halfW, gy);
        ctx.stroke();
      }
      break;
    }
    case 'moving_shield_wall': {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(mechanism.baseX, mechanism.baseY - 95);
      ctx.lineTo(mechanism.baseX, mechanism.baseY + 95);
      ctx.stroke();
      ctx.setLineDash([]);

      const wallGrad = ctx.createLinearGradient(mechanism.x - halfW, 0, mechanism.x + halfW, 0);
      wallGrad.addColorStop(0, '#64748b');
      wallGrad.addColorStop(0.5, '#334155');
      wallGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = wallGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);

      ctx.fillStyle = '#f59e0b';
      for (let yOff = -halfH + 14; yOff < halfH - 10; yOff += 22) {
        ctx.fillRect(mechanism.x - halfW + 3, mechanism.y + yOff, mechanism.width - 6, 4);
      }
      break;
    }
    case 'giant_pendulum': {
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mechanism.baseX - 14, mechanism.baseY - 7, 28, 12);
      ctx.strokeRect(mechanism.baseX - 14, mechanism.baseY - 7, 28, 12);

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mechanism.baseX, mechanism.baseY);
      ctx.lineTo(mechanism.x, mechanism.y);
      ctx.stroke();

      const bobRadius = halfW * 0.82;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mechanism.x, mechanism.y, bobRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      for (let spike = 0; spike < 8; spike += 1) {
        const angle = (spike / 8) * Math.PI * 2 + mechanism.angleRad;
        ctx.beginPath();
        ctx.moveTo(mechanism.x + Math.cos(angle - 0.18) * bobRadius, mechanism.y + Math.sin(angle - 0.18) * bobRadius);
        ctx.lineTo(mechanism.x + Math.cos(angle) * (bobRadius + 7), mechanism.y + Math.sin(angle) * (bobRadius + 7));
        ctx.lineTo(mechanism.x + Math.cos(angle + 0.18) * bobRadius, mechanism.y + Math.sin(angle + 0.18) * bobRadius);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = spec.accentColor;
      ctx.beginPath();
      ctx.arc(mechanism.x, mechanism.y, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'deflector_mirror': {
      ctx.save();
      ctx.translate(mechanism.x, mechanism.y);
      ctx.rotate(mechanism.angleRad);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-halfW - 3, -halfH * 0.65, mechanism.width + 6, mechanism.height * 1.3);
      ctx.strokeRect(-halfW - 3, -halfH * 0.65, mechanism.width + 6, mechanism.height * 1.3);

      const mirrorGrad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
      mirrorGrad.addColorStop(0, '#7dd3fc');
      mirrorGrad.addColorStop(0.5, '#f0f9ff');
      mirrorGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = mirrorGrad;
      ctx.fillRect(-halfW, -halfH * 0.42, mechanism.width, mechanism.height * 0.84);
      ctx.restore();
      break;
    }
    case 'catapult_pad': {
      ctx.fillStyle = '#5c3a21';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mechanism.x - halfW, mechanism.y + 1, mechanism.width, halfH);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y + 1, mechanism.width, halfH);

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.4;
      for (const sx of [mechanism.x - 16, mechanism.x + 16]) {
        ctx.beginPath();
        ctx.moveTo(sx, mechanism.y + 2);
        ctx.lineTo(sx - 4, mechanism.y - 2);
        ctx.lineTo(sx + 4, mechanism.y - 6);
        ctx.lineTo(sx, mechanism.y - 9);
        ctx.stroke();
      }

      ctx.fillStyle = '#d97706';
      ctx.fillRect(mechanism.x - halfW + 2, mechanism.y - halfH, mechanism.width - 4, 6);
      ctx.strokeRect(mechanism.x - halfW + 2, mechanism.y - halfH, mechanism.width - 4, 6);

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      const bounce = isReducedMotion ? 0 : Math.sin(elapsedSec * 5) * 3;
      ctx.beginPath();
      ctx.moveTo(mechanism.x - 6, mechanism.y - halfH - 5 + bounce);
      ctx.lineTo(mechanism.x, mechanism.y - halfH - 12 + bounce);
      ctx.lineTo(mechanism.x + 6, mechanism.y - halfH - 5 + bounce);
      ctx.stroke();
      break;
    }
    case 'air_geyser': {
      const ventBottom = mechanism.y + halfH;
      const streamGrad = ctx.createLinearGradient(0, ventBottom, 0, mechanism.y - halfH);
      streamGrad.addColorStop(0, 'rgba(125, 211, 252, 0.36)');
      streamGrad.addColorStop(0.6, 'rgba(224, 242, 254, 0.22)');
      streamGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = streamGrad;
      ctx.fillRect(mechanism.x - halfW * 0.85, mechanism.y - halfH, mechanism.width * 0.85, mechanism.height);

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 2;
      for (let line = -1; line <= 1; line += 1) {
        const lx = mechanism.x + line * 12;
        const offset = isReducedMotion ? 0 : ((elapsedSec * 90 + (line + 1) * 35) % mechanism.height);
        const startY = ventBottom - offset;
        ctx.beginPath();
        ctx.moveTo(lx, startY);
        ctx.quadraticCurveTo(lx + 5, startY - 14, lx, Math.max(mechanism.y - halfH, startY - 28));
        ctx.stroke();
      }

      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mechanism.x - halfW, ventBottom - 10, mechanism.width, 10);
      ctx.strokeRect(mechanism.x - halfW, ventBottom - 10, mechanism.width, 10);
      break;
    }
    case 'floating_elevator': {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.32)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mechanism.baseX, mechanism.baseY - 72);
      ctx.lineTo(mechanism.baseX, mechanism.baseY + 72);
      ctx.stroke();
      ctx.setLineDash([]);

      const thrustGrad = ctx.createRadialGradient(
        mechanism.x,
        mechanism.y + halfH + 4,
        2,
        mechanism.x,
        mechanism.y + halfH + 8,
        24,
      );
      thrustGrad.addColorStop(0, 'rgba(196, 181, 253, 0.88)');
      thrustGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = thrustGrad;
      ctx.beginPath();
      ctx.arc(mechanism.x, mechanism.y + halfH + 4, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5b5368';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.6;
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);
      ctx.fillStyle = '#c4b5fd';
      ctx.fillRect(mechanism.x - halfW + 8, mechanism.y - 2, mechanism.width - 16, 4);
      break;
    }
    case 'crumbling_bridge': {
      ctx.fillStyle = '#7c5d3f';
      ctx.strokeStyle = '#1f1610';
      ctx.lineWidth = 1.6;
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height * 0.65);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height * 0.65);

      ctx.fillStyle = '#5c4b3b';
      ctx.beginPath();
      ctx.moveTo(mechanism.x - halfW, mechanism.y + halfH * 0.3);
      ctx.lineTo(mechanism.x - halfW, mechanism.y + halfH);
      ctx.lineTo(mechanism.x - halfW + 22, mechanism.y + halfH);
      ctx.quadraticCurveTo(mechanism.x, mechanism.y - 2, mechanism.x + halfW - 22, mechanism.y + halfH);
      ctx.lineTo(mechanism.x + halfW, mechanism.y + halfH);
      ctx.lineTo(mechanism.x + halfW, mechanism.y + halfH * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (let px = mechanism.x - halfW + 14; px < mechanism.x + halfW; px += 16) {
        ctx.beginPath();
        ctx.moveTo(px, mechanism.y - halfH);
        ctx.lineTo(px, mechanism.y + 3);
        ctx.stroke();
      }
      const bridgeHpRatio = mechanism.hp / Math.max(1, mechanism.maxHp);
      if (bridgeHpRatio < 0.7) {
        ctx.strokeStyle = '#181412';
        ctx.lineWidth = bridgeHpRatio < 0.35 ? 2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(mechanism.x - 14, mechanism.y - halfH);
        ctx.lineTo(mechanism.x - 5, mechanism.y);
        ctx.lineTo(mechanism.x + 6, mechanism.y + halfH * 0.45);
        if (bridgeHpRatio < 0.35) {
          ctx.moveTo(mechanism.x + 22, mechanism.y - halfH);
          ctx.lineTo(mechanism.x + 14, mechanism.y + 4);
        }
        ctx.stroke();
      }
      break;
    }
    case 'magnetic_spire': {
      if (!isDisabled) {
        for (let ring = 0; ring < 2; ring += 1) {
          const wave = isReducedMotion ? 0.5 : (elapsedSec * 0.8 + ring * 0.5) % 1;
          const r = 18 + wave * 42;
          ctx.strokeStyle = `rgba(129, 140, 248, ${(0.55 * (1 - wave)).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(mechanism.x, mechanism.y - halfH + 14, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mechanism.x - halfW * 0.85, mechanism.y + halfH);
      ctx.lineTo(mechanism.x - 5, mechanism.y - halfH + 14);
      ctx.lineTo(mechanism.x + 5, mechanism.y - halfH + 14);
      ctx.lineTo(mechanism.x + halfW * 0.85, mechanism.y + halfH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      for (let coilY = mechanism.y - halfH + 26; coilY < mechanism.y + halfH - 8; coilY += 12) {
        ctx.beginPath();
        ctx.moveTo(mechanism.x - 9, coilY);
        ctx.lineTo(mechanism.x + 9, coilY);
        ctx.stroke();
      }
      ctx.fillStyle = '#818cf8';
      ctx.beginPath();
      ctx.arc(mechanism.x, mechanism.y - halfH + 10, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e0e7ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'crusher_gears': {
      drawCogwheel(ctx, mechanism.x - 16, mechanism.y - 6, 21, 15, 10, mechanism.angleRad, '#d97706');
      drawCogwheel(ctx, mechanism.x + 16, mechanism.y + 8, 19, 13.5, 9, -mechanism.angleRad + 0.35, '#b45309');
      break;
    }
    case 'neutral_clockwork_turret': {
      const teamBannerColor = mechanism.ownerTeam === 0
        ? '#2563eb'
        : mechanism.ownerTeam === 1
          ? '#dc2626'
          : '#eab308';
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 1.6;
      ctx.fillRect(mechanism.x - 18, mechanism.y + 4, 36, 18);
      ctx.strokeRect(mechanism.x - 18, mechanism.y + 4, 36, 18);

      drawCogwheel(ctx, mechanism.x, mechanism.y + 6, 12, 8.5, 8, elapsedSec * 1.1, '#d97706');

      ctx.fillStyle = '#334155';
      ctx.fillRect(mechanism.x - 14, mechanism.y - 16, 28, 10);
      ctx.strokeRect(mechanism.x - 14, mechanism.y - 16, 28, 10);

      drawHeraldicBanner(
        ctx,
        mechanism.x,
        mechanism.y - 16,
        teamBannerColor,
        '#fef08a',
        0,
        elapsedSec,
        isReducedMotion,
      );
      if (mechanism.ownerTeam !== null && mechanism.controlledRoundsLeft > 0) {
        const pipCount = Math.min(5, mechanism.controlledRoundsLeft);
        const startPipX = mechanism.x - ((pipCount - 1) * 6) * 0.5;
        ctx.fillStyle = teamBannerColor;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1;
        for (let pip = 0; pip < pipCount; pip += 1) {
          ctx.beginPath();
          ctx.arc(startPipX + pip * 6, mechanism.y + halfH + 6, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case 'resonator_bell': {
      ctx.strokeStyle = '#5c3a21';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mechanism.x - halfW, mechanism.y + halfH);
      ctx.lineTo(mechanism.x - halfW, mechanism.y - halfH);
      ctx.lineTo(mechanism.x + halfW, mechanism.y - halfH);
      ctx.lineTo(mechanism.x + halfW, mechanism.y + halfH);
      ctx.stroke();

      const bellGrad = ctx.createLinearGradient(mechanism.x - 16, 0, mechanism.x + 16, 0);
      bellGrad.addColorStop(0, '#b45309');
      bellGrad.addColorStop(0.45, '#fde047');
      bellGrad.addColorStop(1, '#92400e');
      ctx.fillStyle = bellGrad;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mechanism.x - 6, mechanism.y - halfH + 8);
      ctx.quadraticCurveTo(mechanism.x - 14, mechanism.y + 4, mechanism.x - 18, mechanism.y + halfH - 8);
      ctx.lineTo(mechanism.x + 18, mechanism.y + halfH - 8);
      ctx.quadraticCurveTo(mechanism.x + 14, mechanism.y + 4, mechanism.x + 6, mechanism.y - halfH + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(mechanism.x, mechanism.y + halfH - 5, 4, 0, Math.PI * 2);
      ctx.fill();

      if (!isDisabled) {
        const ringWave = isReducedMotion ? 0.5 : (elapsedSec * 1.1 + mechanism.phaseOffset) % 1;
        const ringAlpha = (mechanism.triggered ? 0.6 : 0.3) * (1 - ringWave);
        ctx.strokeStyle = `rgba(250, 204, 21, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mechanism.x, mechanism.y + 4, 16 + ringWave * 28, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'paired_portals': {
      if (mechanism.linkedX !== undefined && mechanism.linkedY !== undefined) {
        ctx.strokeStyle = 'rgba(217, 70, 239, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(mechanism.x, mechanism.y);
        ctx.quadraticCurveTo(
          (mechanism.x + mechanism.linkedX) * 0.5,
          Math.min(mechanism.y, mechanism.linkedY) - 48,
          mechanism.linkedX,
          mechanism.linkedY,
        );
        ctx.stroke();
        ctx.setLineDash([]);

        drawPortalVortex(
          ctx,
          mechanism.linkedX,
          mechanism.linkedY,
          mechanism.width,
          mechanism.height,
          '#d97706',
          '#fef08a',
          -elapsedSec,
          isReducedMotion,
        );
      }
      drawPortalVortex(
        ctx,
        mechanism.x,
        mechanism.y,
        mechanism.width,
        mechanism.height,
        '#0284c7',
        '#67e8f9',
        elapsedSec,
        isReducedMotion,
      );
      break;
    }
    case 'crystal_prism': {
      const shimmer = isReducedMotion ? 0.5 : 0.5 + Math.sin(elapsedSec * 3.5) * 0.5;
      const glow = ctx.createRadialGradient(mechanism.x, mechanism.y, 4, mechanism.x, mechanism.y, 38);
      glow.addColorStop(0, 'rgba(103, 232, 249, 0.65)');
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mechanism.x, mechanism.y, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mechanism.x, mechanism.y - halfH);
      ctx.lineTo(mechanism.x + halfW, mechanism.y);
      ctx.lineTo(mechanism.x, mechanism.y + halfH);
      ctx.lineTo(mechanism.x - halfW, mechanism.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${(0.25 + shimmer * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(mechanism.x, mechanism.y - halfH);
      ctx.lineTo(mechanism.x + halfW * 0.45, mechanism.y);
      ctx.lineTo(mechanism.x, mechanism.y + halfH);
      ctx.lineTo(mechanism.x - halfW * 0.25, mechanism.y);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'volcanic_vent': {
      const baseBottom = mechanism.y + halfH;
      if (mechanism.isActive && !isDisabled) {
        const plumeGrad = ctx.createLinearGradient(0, baseBottom - 16, 0, mechanism.y - halfH);
        plumeGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        plumeGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.72)');
        plumeGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = plumeGrad;
        const sway = isReducedMotion ? 0 : Math.sin(elapsedSec * 9) * 5;
        ctx.beginPath();
        ctx.moveTo(mechanism.x - 14, baseBottom - 18);
        ctx.quadraticCurveTo(mechanism.x - 20 + sway, mechanism.y, mechanism.x - 10 + sway, mechanism.y - halfH);
        ctx.lineTo(mechanism.x + 10 + sway, mechanism.y - halfH);
        ctx.quadraticCurveTo(mechanism.x + 20 + sway, mechanism.y, mechanism.x + 14, baseBottom - 18);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
        const puffY = isReducedMotion ? 0 : ((elapsedSec * 22) % 36);
        ctx.beginPath();
        ctx.arc(mechanism.x, baseBottom - 26 - puffY, 10 + puffY * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#291d1d';
      ctx.strokeStyle = '#0f0909';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mechanism.x - halfW, baseBottom);
      ctx.lineTo(mechanism.x - 14, baseBottom - 24);
      ctx.lineTo(mechanism.x + 14, baseBottom - 24);
      ctx.lineTo(mechanism.x + halfW, baseBottom);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fb923c';
      ctx.fillRect(mechanism.x - 11, baseBottom - 24, 22, 4);
      break;
    }
    case 'dam_sluice': {
      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.8;
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);

      ctx.fillStyle = '#334155';
      ctx.fillRect(mechanism.x - halfW + 5, mechanism.y - halfH + 14, mechanism.width - 10, mechanism.height - 20);

      const flowShift = isReducedMotion ? 0 : (elapsedSec * 55) % 16;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
      ctx.lineWidth = 3;
      for (const offset of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(mechanism.x + offset, mechanism.y - halfH + 22 + flowShift * 0.4);
        ctx.lineTo(mechanism.x + offset, mechanism.y + halfH + 6);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
      ctx.beginPath();
      ctx.ellipse(mechanism.x, mechanism.y + halfH + 4, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wind_tunnel': {
      const flowDir = mechanism.phaseOffset < 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, mechanism.height);

      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, 7);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y - halfH, mechanism.width, 7);
      ctx.fillRect(mechanism.x - halfW, mechanism.y + halfH - 7, mechanism.width, 7);
      ctx.strokeRect(mechanism.x - halfW, mechanism.y + halfH - 7, mechanism.width, 7);

      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2.2;
      const travel = isReducedMotion ? 0 : (elapsedSec * 70) % 28;
      for (let slot = -2; slot <= 2; slot += 1) {
        const cx = mechanism.x + slot * 24 + travel * flowDir * 0.85;
        if (cx < mechanism.x - halfW + 10 || cx > mechanism.x + halfW - 10) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(cx - 6 * flowDir, mechanism.y - 8);
        ctx.lineTo(cx + 4 * flowDir, mechanism.y);
        ctx.lineTo(cx - 6 * flowDir, mechanism.y + 8);
        ctx.stroke();
      }
      break;
    }
  }

  if (isDisabled) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(mechanism.x - halfW - 3, mechanism.y - halfH - 3, mechanism.width + 6, mechanism.height + 6);
    ctx.setLineDash([]);
  }

  if (spec.destructible && mechanism.hp < mechanism.maxHp && mechanism.hp > 0) {
    const barW = Math.max(26, mechanism.width * 0.8);
    const barX = mechanism.x - barW * 0.5;
    const barY = mechanism.y - halfH - 10;
    const ratio = clampValue(mechanism.hp / Math.max(1, mechanism.maxHp), 0, 1);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : '#f97316';
    ctx.fillRect(barX, barY, barW * ratio, 4);
  }

  ctx.restore();
}

function drawBonusPickup(
  ctx: CanvasRenderingContext2D,
  bonus: BonusPickup,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  if (bonus.collected) {
    return;
  }
  const spec = getBonusSpec(bonus.id);
  const pulse = isReducedMotion ? 1 : 0.92 + Math.sin(elapsedSec * 4.2 + bonus.bobPhase) * 0.12;
  const radius = bonus.radius;

  ctx.save();
  const aura = ctx.createRadialGradient(bonus.x, bonus.y, 4, bonus.x, bonus.y, radius * 1.85 * pulse);
  aura.addColorStop(0, rgbaFromHex(spec.badgeColor, 0.58));
  aura.addColorStop(1, rgbaFromHex(spec.badgeColor, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(bonus.x, bonus.y, radius * 1.85 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e1b18';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let side = 0; side < 8; side += 1) {
    const angle = (side / 8) * Math.PI * 2 + Math.PI / 8;
    const vx = bonus.x + Math.cos(angle) * radius;
    const vy = bonus.y + Math.sin(angle) * radius;
    if (side === 0) {
      ctx.moveTo(vx, vy);
    } else {
      ctx.lineTo(vx, vy);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = spec.badgeColor;
  ctx.beginPath();
  ctx.arc(bonus.x, bonus.y, radius * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(bonus.x - radius * 0.22, bonus.y - radius * 0.24, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '800 10px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(spec.shortLabel, bonus.x, bonus.y + radius + 9);
  ctx.fillStyle = '#fef9c3';
  ctx.fillText(spec.shortLabel, bonus.x, bonus.y + radius + 9);
  ctx.restore();
}

function drawHazardZone(
  ctx: CanvasRenderingContext2D,
  zone: HazardZoneEntity,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  const pulse = isReducedMotion ? 1 : 0.92 + Math.sin(elapsedSec * 5 + zone.id) * 0.08;
  ctx.save();
  if (zone.kind === 'gravity_well') {
    const grad = ctx.createRadialGradient(zone.x, zone.y, 4, zone.x, zone.y, zone.radius);
    grad.addColorStop(0, 'rgba(30, 12, 68, 0.85)');
    grad.addColorStop(0.5, 'rgba(139, 92, 246, 0.32)');
    grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(196, 181, 253, 0.72)';
    ctx.lineWidth = 1.6;
    const spin = isReducedMotion ? 0 : elapsedSec * 2.5;
    for (let ring = 0; ring < 3; ring += 1) {
      const r = zone.radius * (0.28 + ring * 0.28);
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, r, spin + ring, spin + ring + Math.PI * 1.15);
      ctx.stroke();
    }
  } else if (zone.kind === 'fire') {
    const grad = ctx.createRadialGradient(zone.x, zone.y, 4, zone.x, zone.y, zone.radius * pulse);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
    grad.addColorStop(0.55, 'rgba(249, 115, 22, 0.34)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const grad = ctx.createRadialGradient(zone.x, zone.y, 4, zone.x, zone.y, zone.radius * pulse);
    grad.addColorStop(0, 'rgba(190, 242, 100, 0.46)');
    grad.addColorStop(0.6, 'rgba(132, 204, 22, 0.32)');
    grad.addColorStop(1, 'rgba(101, 163, 13, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlacedMine(
  ctx: CanvasRenderingContext2D,
  mine: PlacedMineEntity,
  elapsedSec: number,
  isReducedMotion: boolean,
): void {
  if (!mine.alive) {
    return;
  }
  const pulse = isReducedMotion ? 0.8 : 0.45 + Math.sin(elapsedSec * 7 + mine.id) * 0.45;
  ctx.save();
  if (mine.isUnderground) {
    ctx.strokeStyle = `rgba(249, 115, 22, ${(0.5 + pulse * 0.4).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, 14 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, 6, 0, Math.PI * 2);
    ctx.fill();
    if (mine.roundsUntilDetonate !== null) {
      ctx.font = '800 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`${mine.roundsUntilDetonate}`, mine.x, mine.y);
    }
  } else {
    if (mine.armed) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${(0.35 + pulse * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mine.x, mine.y, mine.radius + 5 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, mine.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    for (let spike = 0; spike < 6; spike += 1) {
      const a = (spike / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(mine.x + Math.cos(a) * mine.radius, mine.y + Math.sin(a) * mine.radius);
      ctx.lineTo(mine.x + Math.cos(a) * (mine.radius + 3.2), mine.y + Math.sin(a) * (mine.radius + 3.2));
      ctx.stroke();
    }

    ctx.fillStyle = mine.armed ? (pulse > 0.55 ? '#ef4444' : '#fbbf24') : '#94a3b8';
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  projectile: ProjectileEntity,
  elapsedSec: number,
): void {
  if (!projectile.alive) {
    return;
  }
  const spec = getWeaponSpec(projectile.weaponId);
  const trailColor = projectile.isIgnitedByBrazier ? '#f97316' : spec.trailColor;
  const bodyColor = projectile.isIgnitedByBrazier ? '#fb923c' : spec.accentColor;

  ctx.save();
  if (projectile.trail.length > 1) {
    ctx.lineCap = 'round';
    for (let index = 1; index < projectile.trail.length; index += 1) {
      const prev = projectile.trail[index - 1];
      const curr = projectile.trail[index];
      const progress = index / projectile.trail.length;
      ctx.strokeStyle = rgbaFromHex(trailColor, progress * 0.68);
      ctx.lineWidth = Math.max(1.2, projectile.radius * 1.45 * progress);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
  }

  const headingRad = Math.atan2(projectile.vy, projectile.vx);
  ctx.translate(projectile.x, projectile.y);

  if (spec.delivery === 'holy_grenade') {
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, projectile.radius * 3.2);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, projectile.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 1, projectile.radius + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-1.4, -projectile.radius - 6, 2.8, 7);
    ctx.fillRect(-4, -projectile.radius - 4, 8, 2.4);
  } else if (spec.delivery === 'banana_cluster') {
    ctx.rotate(elapsedSec * 12 + projectile.id);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, projectile.radius + 1.5, 0.3, Math.PI - 0.3);
    ctx.stroke();
  } else if (spec.delivery === 'boomerang') {
    ctx.rotate(elapsedSec * 16);
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(7, -2);
    ctx.lineTo(7, 2);
    ctx.lineTo(-7, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, -1, 1);
    ctx.arc(-6, 0, 4.5, Math.PI - 1, Math.PI + 1);
    ctx.fill();
  } else if (spec.delivery === 'pierce' || spec.delivery === 'harpoon') {
    ctx.rotate(headingRad);
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(projectile.radius * 2.2, 0);
    ctx.lineTo(-projectile.radius * 1.5, -projectile.radius * 0.75);
    ctx.lineTo(-projectile.radius, 0);
    ctx.lineTo(-projectile.radius * 1.5, projectile.radius * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (spec.delivery === 'glider' || spec.delivery === 'homing_hawk') {
    ctx.rotate(headingRad);
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(projectile.radius * 2.1, 0);
    ctx.lineTo(-projectile.radius * 1.3, -projectile.radius * 1.6);
    ctx.lineTo(-projectile.radius * 0.6, 0);
    ctx.lineTo(-projectile.radius * 1.3, projectile.radius * 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, projectile.radius + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(-projectile.radius * 0.3, -projectile.radius * 0.3, Math.max(1.2, projectile.radius * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }

  if (projectile.fuseLeftSec !== null) {
    ctx.font = '800 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#0f172a';
    const label = `${Math.max(0, projectile.fuseLeftSec).toFixed(1)}с`;
    ctx.strokeText(label, 0, -projectile.radius - 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, 0, -projectile.radius - 6);
  }
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, particle: ExplosionParticle): void {
  const alpha = clampValue(particle.alpha, 0, 1);
  if (alpha <= 0.01) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;

  if (particle.kind === 'ring') {
    const progress = 1 - clampValue(particle.lifeSec / Math.max(0.01, particle.maxLifeSec), 0, 1);
    const radius = Math.max(4, particle.size * (0.25 + progress * 0.85));
    ctx.strokeStyle = particle.color;
    ctx.lineWidth = Math.max(1.5, 4.5 * alpha);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  } else if (particle.kind === 'beam' && particle.endX !== undefined && particle.endY !== undefined) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = particle.color;
    ctx.lineWidth = particle.size * (1.2 + alpha * 0.8);
    ctx.beginPath();
    ctx.moveTo(particle.x, particle.y);
    ctx.lineTo(particle.endX, particle.endY);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, particle.size * 0.45);
    ctx.beginPath();
    ctx.moveTo(particle.x, particle.y);
    ctx.lineTo(particle.endX, particle.endY);
    ctx.stroke();
  } else if (particle.kind === 'smoke') {
    const growth = 1 + (1 - alpha) * 0.9;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * growth, 0, Math.PI * 2);
    ctx.fill();
  } else if (particle.kind === 'debris') {
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.lifeSec * 9);
    ctx.fillStyle = particle.color;
    ctx.fillRect(-particle.size * 0.5, -particle.size * 0.5, particle.size, particle.size * 0.78);
  } else if (particle.kind === 'splash') {
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.ellipse(
      particle.x,
      particle.y,
      particle.size * 0.9,
      particle.size * 0.5,
      Math.atan2(particle.vy, particle.vx),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  } else {
    ctx.strokeStyle = particle.color;
    ctx.lineWidth = Math.max(1.5, particle.size * 0.65);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(particle.x, particle.y);
    ctx.lineTo(particle.x - particle.vx * 0.032, particle.y - particle.vy * 0.032);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCallout(ctx: CanvasRenderingContext2D, callout: FloatingCallout): void {
  const lifeRatio = clampValue(callout.lifeSec / Math.max(0.01, callout.maxLifeSec), 0, 1);
  const alpha = lifeRatio < 0.35 ? lifeRatio / 0.35 : 1;
  const popScale = lifeRatio > 0.85 ? 0.85 + ((1 - lifeRatio) / 0.15) * 0.2 : 1;

  ctx.save();
  ctx.translate(callout.x, callout.y);
  ctx.scale(popScale, popScale);
  ctx.globalAlpha = clampValue(alpha, 0, 1);
  ctx.font = '800 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(callout.text, 0, 0);
  ctx.fillStyle = callout.color;
  ctx.fillText(callout.text, 0, 0);
  ctx.restore();
}

function drawAimingOverlay(
  ctx: CanvasRenderingContext2D,
  sim: BastionSimulation,
  overlay: BastionRenderOverlay,
  activeTurret: TurretMount | null,
): void {
  if (sim.phase !== 'aim') {
    return;
  }

  const weaponSpec = getWeaponSpec(overlay.selectedWeaponId);

  if (overlay.trajectoryPoints.length > 1) {
    ctx.save();
    for (let index = 1; index < overlay.trajectoryPoints.length; index += 1) {
      const point = overlay.trajectoryPoints[index];
      const progress = index / overlay.trajectoryPoints.length;
      const dotRadius = Math.max(1.8, 3.6 * (1 - progress * 0.42));
      const alpha = clampValue(0.92 - progress * 0.58, 0.2, 0.92);
      ctx.fillStyle = `rgba(15, 23, 42, ${(alpha * 0.72).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, dotRadius + 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = index % 2 === 0
        ? `rgba(254, 249, 195, ${alpha.toFixed(3)})`
        : rgbaFromHex(weaponSpec.accentColor, alpha);
      ctx.beginPath();
      ctx.arc(point.x, point.y, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (activeTurret && overlay.isAimDragging) {
    const powerRatio = clampValue(overlay.aimPower > 1.05 ? overlay.aimPower / 100 : overlay.aimPower, 0.05, 1);
    const angleRad = (overlay.aimAngleDeg * Math.PI) / 180;
    const worldAngleRad = Math.atan2(-Math.sin(angleRad), Math.cos(angleRad) * activeTurret.facingDir);
    const gaugeRadius = 38;
    const gaugeColor = powerRatio < 0.45 ? '#22c55e' : powerRatio < 0.78 ? '#f59e0b' : '#ef4444';

    ctx.save();
    ctx.translate(activeTurret.x, activeTurret.y);

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, gaugeRadius, -Math.PI, 0);
    ctx.stroke();

    ctx.strokeStyle = gaugeColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, gaugeRadius, -Math.PI, -Math.PI + Math.PI * powerRatio);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(worldAngleRad) * (gaugeRadius + 14), Math.sin(worldAngleRad) * (gaugeRadius + 14));
    ctx.stroke();
    ctx.setLineDash([]);

    const powerPct = Math.round(powerRatio * 100);
    const angleText = `${Math.round(overlay.aimAngleDeg)}° · ${powerPct}%`;
    ctx.font = '800 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(angleText, 0, -gaugeRadius - 6);
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(angleText, 0, -gaugeRadius - 6);
    ctx.restore();
  }

  if (overlay.targetPoint) {
    const { x, y } = overlay.targetPoint;
    const spin = overlay.isReducedMotion ? 0 : sim.elapsedSec * 1.8;
    const pulse = overlay.isReducedMotion ? 1 : 0.92 + Math.sin(sim.elapsedSec * 6) * 0.1;

    ctx.save();
    ctx.translate(x, y);
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 28 * pulse);
    halo.addColorStop(0, rgbaFromHex(weaponSpec.accentColor, 0.36));
    halo.addColorStop(1, rgbaFromHex(weaponSpec.accentColor, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = weaponSpec.accentColor;
    ctx.lineWidth = 2;
    for (let seg = 0; seg < 4; seg += 1) {
      const start = spin + seg * (Math.PI * 0.5) + 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, 18 * pulse, start, start + Math.PI * 0.32);
      ctx.stroke();
    }

    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-9, 0);
    ctx.moveTo(9, 0);
    ctx.lineTo(24, 0);
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -9);
    ctx.moveTo(0, 9);
    ctx.lineTo(0, 24);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function buildVirtualFortressWithPendingPlacements(
  fortress: FortressState,
  pendingPlacements: ReadonlyArray<BuildPlacementAction>,
): FortressState {
  const virtualBlocks: CastleBlock[] = fortress.blocks.map((block) => ({ ...block }));
  let syntheticId = -1;
  for (const placement of pendingPlacements) {
    if (placement.action === 'place' && placement.fortificationId) {
      const spec = getFortificationSpec(placement.fortificationId);
      virtualBlocks.push({
        id: syntheticId,
        fortressId: fortress.id,
        gx: placement.gx,
        gy: placement.gy,
        fortificationId: placement.fortificationId,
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
      });
      syntheticId -= 1;
    } else if (placement.action === 'repair') {
      const targetBlock = virtualBlocks.find(
        (block) => block.hp > 0 && block.gx === placement.gx && block.gy === placement.gy,
      );
      if (targetBlock) {
        const healAmount = Math.max(1, Math.round(targetBlock.maxHp * 0.5));
        targetBlock.hp = Math.min(targetBlock.maxHp, targetBlock.hp + healAmount);
      }
    }
  }
  return {
    ...fortress,
    blocks: virtualBlocks,
  };
}

function drawBuildPhaseOverlay(
  ctx: CanvasRenderingContext2D,
  sim: BastionSimulation,
  overlay: BastionRenderOverlay,
): void {
  if (sim.phase !== 'build' || overlay.buildFortressId === null) {
    return;
  }

  const buildFortress = sim.fortresses.find((candidate) => candidate.id === overlay.buildFortressId);
  if (!buildFortress || !buildFortress.king.isAlive) {
    return;
  }

  const virtualFortress = buildVirtualFortressWithPendingPlacements(
    buildFortress,
    overlay.pendingPlacements,
  );
  const pulse = overlay.isReducedMotion ? 0.5 : 0.5 + Math.sin(sim.elapsedSec * 4.5) * 0.5;

  ctx.save();
  if (overlay.buildToolMode === 'place') {
    for (let gy = 0; gy < buildFortress.gridRows; gy += 1) {
      for (let gx = 0; gx < buildFortress.gridCols; gx += 1) {
        if (!canPlaceFortification(virtualFortress, gx, gy)) {
          continue;
        }
        const rect = blockWorldRect(buildFortress, gx, gy);
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.09 + pulse * 0.08).toFixed(3)})`;
        ctx.fillRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.52)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
        ctx.setLineDash([]);
      }
    }
  } else if (overlay.buildToolMode === 'repair') {
    for (const block of virtualFortress.blocks) {
      if (block.hp <= 0 || block.hp >= block.maxHp) {
        continue;
      }
      const rect = blockWorldRect(buildFortress, block.gx, block.gy);
      ctx.fillStyle = `rgba(34, 197, 94, ${(0.18 + pulse * 0.14).toFixed(3)})`;
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
    }
  } else if (overlay.buildToolMode === 'ally_supply') {
    for (const ally of sim.fortresses) {
      if (ally.team !== buildFortress.team || ally.id === buildFortress.id || !ally.king.isAlive) {
        continue;
      }
      const width = ally.gridCols * ally.cellSize;
      const height = ally.gridRows * ally.cellSize;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(0.55 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(ally.originX - 6, ally.originY - 6, width + 12, height + 12);
      ctx.setLineDash([]);
    }
  }

  const buildFacingDir: 1 | -1 = buildFortress.turrets[0]?.facingDir ?? (buildFortress.team === 0 ? 1 : -1);

  for (const placement of overlay.pendingPlacements) {
    const rect = blockWorldRect(buildFortress, placement.gx, placement.gy);
    if (placement.action === 'place' && placement.fortificationId) {
      const spec = getFortificationSpec(placement.fortificationId);
      ctx.save();
      ctx.globalAlpha = 0.72;
      drawFortificationArt(
        ctx,
        placement.fortificationId,
        rect.x,
        rect.y,
        rect.width,
        spec.fillColor,
        spec.trimColor,
        sim.elapsedSec,
        sim.wind,
        null,
        buildFacingDir,
        overlay.isReducedMotion,
      );
      ctx.restore();

      ctx.fillStyle = 'rgba(254, 243, 199, 0.18)';
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 2]);
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
      ctx.setLineDash([]);
    } else if (placement.action === 'repair') {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
      ctx.setLineDash([]);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(rect.x + rect.width * 0.5 - 4, rect.y + rect.height * 0.5 - 1.5, 8, 3);
      ctx.fillRect(rect.x + rect.width * 0.5 - 1.5, rect.y + rect.height * 0.5 - 4, 3, 8);
    }
  }

  if (overlay.buildHoverCell && overlay.buildToolMode !== 'ally_supply') {
    const { gx, gy } = overlay.buildHoverCell;
    if (gx >= 0 && gx < buildFortress.gridCols && gy >= 0 && gy < buildFortress.gridRows) {
      const rect = blockWorldRect(buildFortress, gx, gy);
      let isValid = false;

      if (overlay.buildToolMode === 'place' && overlay.buildFortificationId) {
        const spec = getFortificationSpec(overlay.buildFortificationId);
        isValid =
          overlay.availableGold >= spec.goldCost
          && canPlaceFortification(virtualFortress, gx, gy);
        if (isValid) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          drawFortificationArt(
            ctx,
            overlay.buildFortificationId,
            rect.x,
            rect.y,
            rect.width,
            spec.fillColor,
            spec.trimColor,
            sim.elapsedSec,
            sim.wind,
            null,
            buildFacingDir,
            overlay.isReducedMotion,
          );
          ctx.restore();
        }
      } else if (overlay.buildToolMode === 'repair') {
        const targetBlock = virtualFortress.blocks.find(
          (block) => block.hp > 0 && block.gx === gx && block.gy === gy,
        );
        isValid =
          targetBlock !== undefined
          && targetBlock.hp < targetBlock.maxHp
          && overlay.availableGold >= REPAIR_BLOCK_GOLD_COST;
      }

      ctx.fillStyle = isValid ? 'rgba(34, 197, 94, 0.24)' : 'rgba(239, 68, 68, 0.32)';
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeStyle = isValid ? '#22c55e' : '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
    }
  }

  ctx.restore();
}

function collectNightLightSources(
  sim: BastionSimulation,
  biome: BiomeSpec,
  activeTurret: TurretMount | null,
): LightSource[] {
  const lights: LightSource[] = [];

  for (const fortress of sim.fortresses) {
    const throneCol = Math.floor(fortress.gridCols / 2);
    const archLeft = fortress.originX + throneCol * fortress.cellSize - 3;
    const archTop = fortress.originY + (fortress.gridRows - 2) * fortress.cellSize - 2;
    const archWidth = fortress.cellSize + 6;
    lights.push(
      { x: archLeft - 4, y: archTop + 12, radius: 115, color: biome.torchGlowColor, intensity: 0.9 },
      { x: archLeft + archWidth + 4, y: archTop + 12, radius: 115, color: biome.torchGlowColor, intensity: 0.9 },
    );

    for (const block of fortress.blocks) {
      if (block.hp <= 0 || block.empRounds > 0) {
        continue;
      }
      if (
        block.fortificationId === 'watchtower_spire'
        || block.fortificationId === 'fire_brazier'
        || block.fortificationId === 'ammo_forge'
        || block.burnRounds > 0
      ) {
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        lights.push({
          x: center.x,
          y: center.y,
          radius: block.fortificationId === 'watchtower_spire' ? 165 : 95,
          color: block.fortificationId === 'watchtower_spire' ? '#fde047' : '#fb923c',
          intensity: 0.88,
        });
      }
    }
  }

  if (activeTurret) {
    lights.push({
      x: activeTurret.x,
      y: activeTurret.y,
      radius: 95,
      color: '#fde68a',
      intensity: 0.72,
    });
  }

  for (const projectile of sim.projectiles) {
    if (!projectile.alive) {
      continue;
    }
    const spec = getWeaponSpec(projectile.weaponId);
    lights.push({
      x: projectile.x,
      y: projectile.y,
      radius: 105,
      color: projectile.isIgnitedByBrazier ? '#fb923c' : spec.accentColor,
      intensity: 0.95,
    });
  }

  for (const zone of sim.hazardZones) {
    lights.push({
      x: zone.x,
      y: zone.y,
      radius: zone.radius * 1.4,
      color: zone.kind === 'fire' ? '#fb923c' : zone.kind === 'acid' ? '#84cc16' : '#8b5cf6',
      intensity: 0.75,
    });
  }

  for (const particle of sim.particles) {
    if (particle.kind === 'ring' || particle.kind === 'beam') {
      lights.push({
        x: particle.x,
        y: particle.y,
        radius: Math.max(95, particle.size * 1.8),
        color: particle.color,
        intensity: clampValue(particle.alpha, 0.2, 1),
      });
    }
  }

  return lights;
}

export class BastionRenderer {
  private terrainCanvas: HTMLCanvasElement | null = null;
  private terrainCtx: CanvasRenderingContext2D | null = null;
  private terrainImageData: ImageData | null = null;
  private cachedTerrainWidth = 0;
  private cachedTerrainHeight = 0;
  private cachedBiomeId: BiomeId | null = null;
  private cachedTerrainRef: DestructibleTerrain | null = null;
  private needsFullTerrainRebuild = true;
  private lightCanvas: HTMLCanvasElement | null = null;
  private lightCtx: CanvasRenderingContext2D | null = null;
  private initializedCameras = new WeakSet<BastionCameraState>();

  constructor() {
    this.needsFullTerrainRebuild = true;
  }

  resetTerrainCache(): void {
    this.needsFullTerrainRebuild = true;
    this.cachedTerrainRef = null;
  }

  createInitialCamera(sim: BastionSimulation): BastionCameraState {
    const centerX = sim.terrain.width * 0.5;
    const centerY = sim.terrain.height * 0.5;
    return {
      centerX,
      centerY,
      zoom: 1,
      targetCenterX: centerX,
      targetCenterY: centerY,
      targetZoom: 1,
      isManualPan: false,
    };
  }

  updateCamera(
    camera: BastionCameraState,
    sim: BastionSimulation,
    viewportWidth: number,
    viewportHeight: number,
    dtSec: number,
    buildFortressId: number | null = null,
  ): void {
    if (viewportWidth <= 0 || viewportHeight <= 0) {
      return;
    }

    const worldWidth = sim.terrain.width;
    const worldHeight = sim.terrain.height;
    const fitZoom = Math.min(viewportWidth / worldWidth, viewportHeight / worldHeight);
    const minZoom = fitZoom * 0.96;
    const maxZoom = Math.max(2.1, fitZoom * 2.5);
    const isFourBastions = sim.config.topology === 'four_bastions';
    const preferredBuildFortress =
      buildFortressId !== null
        ? sim.fortresses.find((fortress) => fortress.id === buildFortressId)
        : undefined;

    if (!camera.isManualPan) {
      if (sim.phase === 'victory') {
        camera.targetZoom = fitZoom;
        camera.targetCenterX = worldWidth * 0.5;
        camera.targetCenterY = worldHeight * 0.5;
      } else if (isFourBastions) {
        const tacticalZoom = clampValue(
          Math.max(fitZoom * 1.18, viewportWidth / 1620),
          fitZoom,
          maxZoom,
        );
        const aliveProjectiles = sim.projectiles.filter((proj) => proj.alive);
        if (sim.phase === 'firing' && aliveProjectiles.length > 0) {
          const lead = aliveProjectiles[0];
          camera.targetZoom = tacticalZoom;
          camera.targetCenterX = lead.x + lead.vx * 0.14;
          camera.targetCenterY = lead.y + lead.vy * 0.08;
        } else if (sim.phase === 'settling' && sim.lastFocusPoint) {
          camera.targetZoom = tacticalZoom;
          camera.targetCenterX = sim.lastFocusPoint.x;
          camera.targetCenterY = sim.lastFocusPoint.y;
        } else if (sim.phase === 'build') {
          const targetFortress = preferredBuildFortress ?? sim.getActiveFortress();
          camera.targetZoom = clampValue(fitZoom * 1.48, fitZoom, maxZoom);
          camera.targetCenterX = targetFortress.originX + (targetFortress.gridCols * targetFortress.cellSize) * 0.5;
          camera.targetCenterY = targetFortress.originY + (targetFortress.gridRows * targetFortress.cellSize) * 0.5;
        } else {
          const activeFortress = sim.getActiveFortress();
          const fortressCenterX = activeFortress.originX + (activeFortress.gridCols * activeFortress.cellSize) * 0.5;
          camera.targetZoom = tacticalZoom;
          camera.targetCenterX = fortressCenterX * 0.65 + (worldWidth * 0.5) * 0.35;
          camera.targetCenterY = worldHeight * 0.5;
        }
      } else {
        if (sim.phase === 'build') {
          const targetFortress = preferredBuildFortress ?? sim.getActiveFortress();
          const fortressCenterX = targetFortress.originX + (targetFortress.gridCols * targetFortress.cellSize) * 0.5;
          const fortressCenterY = targetFortress.originY + (targetFortress.gridRows * targetFortress.cellSize) * 0.5;
          camera.targetZoom = clampValue(fitZoom * 1.16, fitZoom, maxZoom);
          camera.targetCenterX = fortressCenterX * 0.55 + (worldWidth * 0.5) * 0.45;
          camera.targetCenterY = fortressCenterY * 0.4 + (worldHeight * 0.5) * 0.6;
        } else {
          camera.targetZoom = fitZoom;
          camera.targetCenterX = worldWidth * 0.5;
          camera.targetCenterY = worldHeight * 0.5;
        }
      }
    }

    camera.targetZoom = clampValue(camera.targetZoom, minZoom, maxZoom);
    const clampedTarget = this.clampCameraCenter(
      camera.targetCenterX,
      camera.targetCenterY,
      camera.targetZoom,
      worldWidth,
      worldHeight,
      viewportWidth,
      viewportHeight,
    );
    camera.targetCenterX = clampedTarget.x;
    camera.targetCenterY = clampedTarget.y;

    const clampedDt = clampValue(dtSec, 0, 0.25);
    const trackingSpeed = sim.phase === 'firing' ? 7.5 : 4.8;
    const isFirstCameraUpdate = !this.initializedCameras.has(camera);
    const blend = clampedDt <= 0 || isFirstCameraUpdate ? 1 : 1 - Math.exp(-trackingSpeed * clampedDt);
    this.initializedCameras.add(camera);

    if (!Number.isFinite(camera.zoom) || camera.zoom <= 0) {
      camera.zoom = camera.targetZoom;
      camera.centerX = camera.targetCenterX;
      camera.centerY = camera.targetCenterY;
      return;
    }

    camera.zoom += (camera.targetZoom - camera.zoom) * blend;
    camera.centerX += (camera.targetCenterX - camera.centerX) * blend;
    camera.centerY += (camera.targetCenterY - camera.centerY) * blend;

    const clampedActual = this.clampCameraCenter(
      camera.centerX,
      camera.centerY,
      camera.zoom,
      worldWidth,
      worldHeight,
      viewportWidth,
      viewportHeight,
    );
    camera.centerX = clampedActual.x;
    camera.centerY = clampedActual.y;
  }

  screenToWorld(
    camera: BastionCameraState,
    screenX: number,
    screenY: number,
    viewportWidth: number,
    viewportHeight: number,
  ): { x: number; y: number } {
    const safeZoom = Math.max(0.05, camera.zoom);
    return {
      x: (screenX - viewportWidth * 0.5) / safeZoom + camera.centerX,
      y: (screenY - viewportHeight * 0.5) / safeZoom + camera.centerY,
    };
  }

  render(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    sim: BastionSimulation,
    camera: BastionCameraState,
    overlay: BastionRenderOverlay,
  ): void {
    if (viewportWidth <= 0 || viewportHeight <= 0) {
      return;
    }

    const biome = getBiomeSpec(sim.config.biomeId);
    this.syncTerrainCache(sim.terrain, biome);

    ctx.save();
    ctx.clearRect(0, 0, viewportWidth, viewportHeight);

    drawAtmosphericBackdrop(
      ctx,
      viewportWidth,
      viewportHeight,
      sim,
      camera,
      biome,
      overlay.isReducedMotion,
    );

    const shakeStrength = overlay.isReducedMotion ? 0 : sim.cameraShakeIntensity;
    const shakeX = shakeStrength > 0.1
      ? Math.sin(sim.elapsedSec * 58) * shakeStrength * 0.65
      : 0;
    const shakeY = shakeStrength > 0.1
      ? Math.cos(sim.elapsedSec * 67) * shakeStrength * 0.65
      : 0;

    const safeZoom = Math.max(0.05, camera.zoom);
    const activeTurret = this.findActiveTurret(sim, overlay.activeTurretId);
    const hasFogOfWar = sim.worldRules.includes('fog_of_war');

    ctx.save();
    ctx.translate(viewportWidth * 0.5 + shakeX, viewportHeight * 0.5 + shakeY);
    ctx.scale(safeZoom, safeZoom);
    ctx.translate(-camera.centerX, -camera.centerY);

    if (this.terrainCanvas) {
      ctx.drawImage(this.terrainCanvas, 0, 0);
    }

    for (const mechanism of sim.mechanisms) {
      drawMechanism(ctx, mechanism, sim.elapsedSec, overlay.isReducedMotion);
    }

    for (const fortress of sim.fortresses) {
      const isEnemyUnderFog = hasFogOfWar && fortress.team !== overlay.viewerTeam;
      const revealedSet = isEnemyUnderFog ? new Set(fortress.fogRevealedCells) : null;

      drawFortressBackdrop(ctx, fortress, sim, biome, overlay.isReducedMotion);

      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        if (revealedSet && !revealedSet.has(`${block.gx},${block.gy}`)) {
          continue;
        }
        drawFortressBlock(ctx, fortress, block, sim.elapsedSec, sim.wind, overlay.isReducedMotion);
      }

      const kingGrid = worldToBlockGrid(fortress, fortress.king.x, fortress.king.y);
      const isKingVisible = !revealedSet
        || (kingGrid !== null && revealedSet.has(`${kingGrid.gx},${kingGrid.gy}`))
        || revealedSet.has(`${Math.floor(fortress.gridCols / 2)},${fortress.gridRows - 1}`);
      if (isKingVisible) {
        drawKing(ctx, fortress, fortress.king, sim.elapsedSec, overlay.isReducedMotion);
      }

      for (const turret of fortress.turrets) {
        const isCurrentActiveTurret = turret.id === overlay.activeTurretId;
        drawTurretMount(
          ctx,
          turret,
          fortress,
          isCurrentActiveTurret,
          overlay.aimAngleDeg,
          sim.elapsedSec,
          overlay.isReducedMotion,
        );
      }

      if (revealedSet) {
        drawFortressFogOfWar(ctx, fortress, revealedSet, sim.elapsedSec, overlay.isReducedMotion);
      }

      drawFortressSmokeCurtain(
        ctx,
        fortress,
        overlay.viewerTeam,
        sim.elapsedSec,
        overlay.isReducedMotion,
      );
    }

    for (const zone of sim.hazardZones) {
      drawHazardZone(ctx, zone, sim.elapsedSec, overlay.isReducedMotion);
    }

    for (const bonus of sim.bonuses) {
      drawBonusPickup(ctx, bonus, sim.elapsedSec, overlay.isReducedMotion);
    }

    for (const mine of sim.mines) {
      drawPlacedMine(ctx, mine, sim.elapsedSec, overlay.isReducedMotion);
    }

    drawWaterOrLavaMoat(ctx, sim, biome, overlay.isReducedMotion);

    drawBuildPhaseOverlay(ctx, sim, overlay);
    drawAimingOverlay(ctx, sim, overlay, activeTurret);

    for (const projectile of sim.projectiles) {
      drawProjectile(ctx, projectile, sim.elapsedSec);
    }

    for (const particle of sim.particles) {
      drawParticle(ctx, particle);
    }

    for (const callout of sim.callouts) {
      drawCallout(ctx, callout);
    }

    ctx.restore();

    if (sim.worldRules.includes('night_siege')) {
      this.renderNightSiegeOverlay(
        ctx,
        viewportWidth,
        viewportHeight,
        sim,
        camera,
        biome,
        activeTurret,
        shakeX,
        shakeY,
      );
    }

    drawAmbientParticles(
      ctx,
      viewportWidth,
      viewportHeight,
      sim,
      biome,
      overlay.isReducedMotion,
    );

    ctx.restore();
  }

  dispose(): void {
    this.terrainCanvas = null;
    this.terrainCtx = null;
    this.terrainImageData = null;
    this.cachedTerrainRef = null;
    this.cachedBiomeId = null;
    this.cachedTerrainWidth = 0;
    this.cachedTerrainHeight = 0;
    this.needsFullTerrainRebuild = true;
    this.lightCanvas = null;
    this.lightCtx = null;
  }

  private clampCameraCenter(
    centerX: number,
    centerY: number,
    zoom: number,
    worldWidth: number,
    worldHeight: number,
    viewportWidth: number,
    viewportHeight: number,
  ): { x: number; y: number } {
    const safeZoom = Math.max(0.05, zoom);
    const halfViewW = viewportWidth / (2 * safeZoom);
    const halfViewH = viewportHeight / (2 * safeZoom);

    const clampedX = halfViewW * 2 >= worldWidth
      ? worldWidth * 0.5
      : clampValue(centerX, halfViewW, worldWidth - halfViewW);
    const clampedY = halfViewH * 2 >= worldHeight
      ? worldHeight * 0.5
      : clampValue(centerY, halfViewH, worldHeight - halfViewH);

    return { x: clampedX, y: clampedY };
  }

  private findActiveTurret(
    sim: BastionSimulation,
    activeTurretId: string | null,
  ): TurretMount | null {
    if (!activeTurretId) {
      return null;
    }
    for (const fortress of sim.fortresses) {
      for (const turret of fortress.turrets) {
        if (turret.id === activeTurretId) {
          return turret;
        }
      }
    }
    return null;
  }

  private syncTerrainCache(terrain: DestructibleTerrain, biome: BiomeSpec): void {
    if (typeof document === 'undefined') {
      return;
    }

    const requiresFullRebuild =
      this.needsFullTerrainRebuild
      || this.terrainCanvas === null
      || this.terrainCtx === null
      || this.terrainImageData === null
      || this.cachedTerrainWidth !== terrain.width
      || this.cachedTerrainHeight !== terrain.height
      || this.cachedBiomeId !== biome.id
      || this.cachedTerrainRef !== terrain;

    if (requiresFullRebuild) {
      if (this.terrainCanvas === null) {
        this.terrainCanvas = document.createElement('canvas');
      }
      this.terrainCanvas.width = terrain.width;
      this.terrainCanvas.height = terrain.height;
      this.terrainCtx = this.terrainCanvas.getContext('2d');
      if (!this.terrainCtx) {
        return;
      }
      this.terrainImageData = this.terrainCtx.createImageData(terrain.width, terrain.height);
      terrain.consumeDirtyRects();
      paintTerrainRegion(
        terrain,
        biome,
        this.terrainImageData,
        0,
        0,
        terrain.width - 1,
        terrain.height - 1,
      );
      this.terrainCtx.putImageData(this.terrainImageData, 0, 0);
      this.cachedTerrainWidth = terrain.width;
      this.cachedTerrainHeight = terrain.height;
      this.cachedBiomeId = biome.id;
      this.cachedTerrainRef = terrain;
      this.needsFullTerrainRebuild = false;
      return;
    }

    const dirtyRects = terrain.consumeDirtyRects();
    if (dirtyRects.length === 0 || !this.terrainCtx || !this.terrainImageData) {
      return;
    }

    for (const rect of dirtyRects) {
      const minX = Math.max(0, rect.minX - 2);
      const minY = Math.max(0, rect.minY - 2);
      const maxX = Math.min(terrain.width - 1, rect.maxX + 2);
      const maxY = Math.min(terrain.height - 1, rect.maxY + 2);
      if (minX > maxX || minY > maxY) {
        continue;
      }
      paintTerrainRegion(terrain, biome, this.terrainImageData, minX, minY, maxX, maxY);
      this.terrainCtx.putImageData(
        this.terrainImageData,
        0,
        0,
        minX,
        minY,
        maxX - minX + 1,
        maxY - minY + 1,
      );
    }
  }

  private renderNightSiegeOverlay(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    sim: BastionSimulation,
    camera: BastionCameraState,
    biome: BiomeSpec,
    activeTurret: TurretMount | null,
    shakeX: number,
    shakeY: number,
  ): void {
    if (typeof document === 'undefined') {
      return;
    }
    const targetW = Math.max(1, Math.round(viewportWidth));
    const targetH = Math.max(1, Math.round(viewportHeight));

    if (this.lightCanvas === null) {
      this.lightCanvas = document.createElement('canvas');
    }
    if (this.lightCanvas.width !== targetW || this.lightCanvas.height !== targetH) {
      this.lightCanvas.width = targetW;
      this.lightCanvas.height = targetH;
      this.lightCtx = this.lightCanvas.getContext('2d');
    } else if (this.lightCtx === null) {
      this.lightCtx = this.lightCanvas.getContext('2d');
    }

    const lCtx = this.lightCtx;
    if (!lCtx) {
      return;
    }

    const safeZoom = Math.max(0.05, camera.zoom);
    const lights = collectNightLightSources(sim, biome, activeTurret);

    lCtx.save();
    lCtx.globalCompositeOperation = 'source-over';
    lCtx.clearRect(0, 0, targetW, targetH);
    lCtx.fillStyle = 'rgba(7, 11, 28, 0.72)';
    lCtx.fillRect(0, 0, targetW, targetH);

    lCtx.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const sx = (light.x - camera.centerX) * safeZoom + targetW * 0.5 + shakeX;
      const sy = (light.y - camera.centerY) * safeZoom + targetH * 0.5 + shakeY;
      const sr = light.radius * safeZoom;
      const cutGrad = lCtx.createRadialGradient(sx, sy, sr * 0.08, sx, sy, sr);
      cutGrad.addColorStop(0, `rgba(0, 0, 0, ${clampValue(light.intensity, 0.2, 0.96).toFixed(3)})`);
      cutGrad.addColorStop(0.65, `rgba(0, 0, 0, ${(light.intensity * 0.42).toFixed(3)})`);
      cutGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = cutGrad;
      lCtx.beginPath();
      lCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      lCtx.fill();
    }
    lCtx.restore();

    ctx.save();
    ctx.drawImage(this.lightCanvas, 0, 0, viewportWidth, viewportHeight);
    ctx.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const sx = (light.x - camera.centerX) * safeZoom + viewportWidth * 0.5 + shakeX;
      const sy = (light.y - camera.centerY) * safeZoom + viewportHeight * 0.5 + shakeY;
      const sr = light.radius * safeZoom * 0.78;
      const tintGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
      tintGrad.addColorStop(0, rgbaFromHex(light.color, light.intensity * 0.22));
      tintGrad.addColorStop(1, rgbaFromHex(light.color, 0));
      ctx.fillStyle = tintGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
