import { clamp } from './formulas';
import type { BodyAffix } from './types';

export type BackdropVisualMode = 'dark' | 'light' | 'horizon';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const TARGET_SPRITE_SIZE = 128;
const TARGET_SPRITE_RADIUS = 46;
const HIDPI_SPRITE_SIZE = 256;
const HIDPI_TARGET_SPRITE_RADIUS = 92;
const PLAYER_SPRITE_SIZE = 160;
const PLAYER_SPRITE_RADIUS = 56;
const HIDPI_PLAYER_SPRITE_RADIUS = 89.6;
const NEBULA_TILE_SIZE = 512;

function shouldUseHiDpiSprites(): boolean {
  return typeof window !== 'undefined' && (window.devicePixelRatio || 1) > 1.25;
}

const MAX_SPRITE_CACHE_ENTRIES = 160;

const LIGHT_DIR_X = -0.48;
const LIGHT_DIR_Y = -0.52;
const LIGHT_DIR_Z = 0.706;

const RIM_DIR_X = 0.56;
const RIM_DIR_Y = 0.44;
const RIM_DIR_Z = 0.28;

function fract(value: number): number {
  return value - Math.floor(value);
}

function mixNumber(start: number, end: number, factor: number): number {
  return start + (end - start) * factor;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2d(x: number, y: number, seed: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123);
}

function valueNoise2d(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return mixNumber(mixNumber(a, b, ux), mixNumber(c, d, ux), uy);
}

function fbm2d(x: number, y: number, seed: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += valueNoise2d(x * frequency, y * frequency, seed + octave * 13.7) * amplitude;
    norm += amplitude;
    frequency *= 2.04;
    amplitude *= 0.5;
  }
  return sum / Math.max(1e-6, norm);
}

function ridgeNoise2d(x: number, y: number, seed: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const sample = valueNoise2d(x * frequency, y * frequency, seed + octave * 19.3);
    const ridge = 1 - Math.abs(sample * 2 - 1);
    sum += ridge * ridge * amplitude;
    norm += amplitude;
    frequency *= 2.08;
    amplitude *= 0.5;
  }
  return sum / Math.max(1e-6, norm);
}

function mixRgb(first: RgbColor, second: RgbColor, factor: number): RgbColor {
  const t = clamp(factor, 0, 1);
  return {
    r: first.r + (second.r - first.r) * t,
    g: first.g + (second.g - first.g) * t,
    b: first.b + (second.b - first.b) * t,
  };
}

function scaleRgb(color: RgbColor, multiplier: number): RgbColor {
  return {
    r: color.r * multiplier,
    g: color.g * multiplier,
    b: color.b * multiplier,
  };
}

function addRgb(first: RgbColor, second: RgbColor, weight = 1): RgbColor {
  return {
    r: first.r + second.r * weight,
    g: first.g + second.g * weight,
    b: first.b + second.b * weight,
  };
}

interface ProceduralCrater {
  x: number;
  y: number;
  radius: number;
  depth: number;
}

function buildCraterList(seed: number, count: number): ProceduralCrater[] {
  const craters: ProceduralCrater[] = [];
  for (let index = 0; index < count; index++) {
    const angle = hash2d(index, 1.3, seed) * Math.PI * 2;
    const dist = Math.sqrt(hash2d(index, 2.7, seed)) * 0.72;
    const radius = mixNumber(0.11, 0.27, hash2d(index, 4.1, seed));
    const depth = mixNumber(0.55, 1.0, hash2d(index, 5.9, seed));
    craters.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius,
      depth,
    });
  }
  return craters;
}

function evaluateCraterField(
  nx: number,
  ny: number,
  craters: ProceduralCrater[],
): { depression: number; rim: number; slopeX: number; slopeY: number } {
  let depression = 0;
  let rim = 0;
  let slopeX = 0;
  let slopeY = 0;
  for (let index = 0; index < craters.length; index++) {
    const crater = craters[index];
    const dx = nx - crater.x;
    const dy = ny - crater.y;
    const dist = Math.hypot(dx, dy);
    const ratio = dist / crater.radius;
    if (ratio >= 1.35) continue;
    const invDist = dist > 1e-4 ? 1 / dist : 0;
    if (ratio < 0.88) {
      const bowl = (1 - (ratio / 0.88) * (ratio / 0.88)) * crater.depth;
      depression = Math.max(depression, bowl);
      slopeX += dx * invDist * ratio * crater.depth * 0.55;
      slopeY += dy * invDist * ratio * crater.depth * 0.55;
    }
    const rimBand = Math.exp(-Math.pow((ratio - 0.96) / 0.16, 2)) * crater.depth;
    rim = Math.max(rim, rimBand);
    slopeX -= dx * invDist * rimBand * 0.45;
    slopeY -= dy * invDist * rimBand * 0.45;
  }
  return { depression, rim, slopeX, slopeY };
}

function computeIrregularEdgeRadius(
  angle: number,
  epoch: number,
  seed: number,
): number {
  if (epoch >= 3) return 1.0;
  if (epoch === 0) {
    const h1 = Math.sin(angle * 3 + seed * 1.7) * 0.12;
    const h2 = Math.cos(angle * 5 - seed * 2.3) * 0.08;
    const h3 = Math.sin(angle * 7 + seed * 4.1) * 0.05;
    return 0.86 + h1 + h2 + h3;
  }
  if (epoch === 1) {
    const h1 = Math.sin(angle * 4 + seed * 2.1) * 0.13;
    const h2 = Math.cos(angle * 6 - seed * 1.3) * 0.09;
    const h3 = Math.sin(angle * 9 + seed * 3.7) * 0.04;
    return 0.87 + h1 + h2 + h3;
  }
  const h1 = Math.sin(angle * 3 + seed * 1.1) * 0.085;
  const h2 = Math.cos(angle * 5 + seed * 2.9) * 0.055;
  const h3 = Math.sin(angle * 8 - seed * 1.7) * 0.03;
  return 0.92 + h1 + h2 + h3;
}

function evaluateVoronoiFacet(
  x: number,
  y: number,
  seed: number,
): { cellId: number; edgeDist: number } {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let bestDist = 99;
  let secondDist = 99;
  let bestId = 0;

  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox;
      const cy = iy + oy;
      const px = cx + hash2d(cx, cy, seed + 1.1) * 0.82 + 0.09;
      const py = cy + hash2d(cx, cy, seed + 7.9) * 0.82 + 0.09;
      const dist = Math.hypot(x - px, y - py);
      if (dist < bestDist) {
        secondDist = bestDist;
        bestDist = dist;
        bestId = hash2d(cx, cy, seed + 19.3);
      } else if (dist < secondDist) {
        secondDist = dist;
      }
    }
  }
  return { cellId: bestId, edgeDist: secondDist - bestDist };
}

function createOffscreenCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function renderProceduralCelestialSprite(
  epoch: number,
  variant: number,
  affix: BodyAffix | 'stream',
  isPlayer: boolean,
  growthStage: number,
  isDarkArena: boolean,
  useHiDpi = false,
): HTMLCanvasElement | null {
  const size = useHiDpi
    ? HIDPI_SPRITE_SIZE
    : isPlayer
      ? PLAYER_SPRITE_SIZE
      : TARGET_SPRITE_SIZE;
  const baseRadiusPx = useHiDpi
    ? isPlayer
      ? HIDPI_PLAYER_SPRITE_RADIUS
      : HIDPI_TARGET_SPRITE_RADIUS
    : isPlayer
      ? PLAYER_SPRITE_RADIUS
      : TARGET_SPRITE_RADIUS;
  const canvas = createOffscreenCanvas(size, size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imageData = ctx.createImageData(size, size);
  const pixels = imageData.data;
  const center = size * 0.5;
  const seed = epoch * 31.7 + variant * 11.3 + (isPlayer ? 7.5 : 0.4) + growthStage * 0.37;
  const craters =
    epoch === 2 || epoch === 3 || epoch === 4
      ? buildCraterList(seed + 5.1, epoch === 3 ? 9 : 6)
      : [];

  const isStarEpoch = epoch >= 6 && epoch <= 8 && affix !== 'rare_gold' && affix !== 'rare_diamond';
  const isBlueSupergiant = epoch === 8 && !isPlayer && variant === 3;
  const isGold = affix === 'rare_gold';
  const isDiamond = affix === 'rare_diamond';
  const isStream = affix === 'stream';

  const e4FrostLevel = isPlayer
    ? clamp(0.18 + growthStage * 0.13, 0.18, 0.74)
    : 0.34 + (variant % 3) * 0.12;
  const e5SeaLevel = isPlayer ? clamp(0.35 + growthStage * 0.035, 0.35, 0.47) : 0.42;
  const e5VegLevel = isPlayer ? clamp((growthStage - 1) * 0.35, 0, 1) : 0.65;
  const e5CloudLevel = isPlayer ? clamp((growthStage - 2) * 0.32, 0.12, 0.68) : 0.44;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px + 0.5 - center) / baseRadiusPx;
      const dy = (py + 0.5 - center) / baseRadiusPx;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const edgeLimit =
        isGold || isDiamond
          ? epoch < 3
            ? computeIrregularEdgeRadius(angle, epoch, seed)
            : 1.0
          : computeIrregularEdgeRadius(angle, epoch, seed);
      const normalizedDist = dist / Math.max(0.2, edgeLimit);

      const pixelOffset = (py * size + px) * 4;

      if (normalizedDist > 1.04) {
        if (isStarEpoch || epoch === 9 || isGold || isDiamond || isStream || epoch === 5) {
          const haloDist = normalizedDist - 1.0;
          const haloFalloff =
            isStarEpoch
              ? Math.exp(-haloDist * 5.2) * 0.56
              : epoch === 9
                ? Math.exp(-haloDist * 6.5) * 0.48
                : epoch === 5
                  ? Math.exp(-haloDist * 11.5) * 0.38
                  : Math.exp(-haloDist * 7.8) * 0.42;
          if (haloFalloff > 0.01) {
            let haloColor: RgbColor;
            if (isGold) {
              haloColor = { r: 253, g: 215, b: 84 };
            } else if (isDiamond) {
              haloColor = { r: 125, g: 224, b: 255 };
            } else if (isStream) {
              haloColor = { r: 52, g: 211, b: 153 };
            } else if (epoch === 5) {
              haloColor = { r: 138, g: 212, b: 198 };
            } else if (epoch === 6) {
              haloColor = { r: 245, g: 168, b: 64 };
            } else if (epoch === 7) {
              haloColor = { r: 232, g: 108, b: 52 };
            } else if (epoch === 8) {
              haloColor = isBlueSupergiant
                ? { r: 112, g: 174, b: 255 }
                : { r: 216, g: 76, b: 118 };
            } else {
              haloColor = { r: 162, g: 138, b: 236 };
            }
            const alphaFactor = isDarkArena ? 1.0 : 0.72;
            pixels[pixelOffset] = clamp(Math.round(haloColor.r), 0, 255);
            pixels[pixelOffset + 1] = clamp(Math.round(haloColor.g), 0, 255);
            pixels[pixelOffset + 2] = clamp(Math.round(haloColor.b), 0, 255);
            pixels[pixelOffset + 3] = clamp(Math.round(haloFalloff * alphaFactor * 255), 0, 255);
          }
        }
        continue;
      }

      const edgeAlpha = 1 - smoothstep(0.955, 1.03, normalizedDist);
      if (edgeAlpha <= 0.004) continue;

      const sphereRadiusSq = clamp(normalizedDist * normalizedDist, 0, 0.995);
      const nzBase = Math.sqrt(Math.max(0.005, 1 - sphereRadiusSq));
      const sx = dx / Math.max(0.2, edgeLimit);
      const sy = dy / Math.max(0.2, edgeLimit);
      const lon = Math.atan2(sx, nzBase) * 1.4;
      const lat = Math.asin(clamp(sy, -1, 1)) * 1.4;

      let normalX = sx;
      let normalY = sy;
      let normalZ = nzBase;

      const baseNdotL = clamp(
        normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z,
        0,
        1,
      );
      const fresnel = Math.pow(clamp(1 - nzBase, 0, 1), 2.4);

      let finalColor: RgbColor = { r: 180, g: 180, b: 180 };

      if (isGold) {
        const grain = fbm2d(sx * 4.5 + seed, sy * 4.5 - seed, seed + 3, 3);
        const facetNoise = ridgeNoise2d(sx * 3.2, sy * 3.2, seed + 9, 2);
        normalX += (grain - 0.5) * 0.35;
        normalY += (facetNoise - 0.5) * 0.35;
        const nLen = Math.hypot(normalX, normalY, normalZ) || 1;
        normalX /= nLen;
        normalY /= nLen;
        normalZ /= nLen;
        const ndl = clamp(normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z, 0, 1);
        const sheenBand = Math.exp(-Math.pow((sx * 0.72 + sy * 0.68 + 0.24) * 3.8, 2));
        const halfX = LIGHT_DIR_X;
        const halfY = LIGHT_DIR_Y;
        const halfZ = LIGHT_DIR_Z + 1;
        const hLen = Math.hypot(halfX, halfY, halfZ) || 1;
        const spec = Math.pow(
          clamp((normalX * halfX + normalY * halfY + normalZ * halfZ) / hLen, 0, 1),
          18,
        );
        const deepGold: RgbColor = { r: 84, g: 38, b: 8 };
        const midGold: RgbColor = { r: 226, g: 146, b: 22 };
        const brightGold: RgbColor = { r: 255, g: 224, b: 108 };
        const whiteGold: RgbColor = { r: 255, g: 250, b: 220 };
        finalColor = mixRgb(deepGold, midGold, smoothstep(0.05, 0.58, ndl + grain * 0.25));
        finalColor = mixRgb(finalColor, brightGold, clamp(ndl * 0.75 + sheenBand * 0.65, 0, 1));
        finalColor = addRgb(finalColor, whiteGold, spec * 0.85 + fresnel * 0.28);
      } else if (isDiamond) {
        const vor = evaluateVoronoiFacet(sx * 3.4 + 2.1, sy * 3.4 + 1.7, seed + 12);
        const facetSlope = (vor.cellId - 0.5) * 0.9;
        normalX += Math.cos(vor.cellId * 12.5) * facetSlope;
        normalY += Math.sin(vor.cellId * 12.5) * facetSlope;
        const nLen = Math.hypot(normalX, normalY, normalZ) || 1;
        normalX /= nLen;
        normalY /= nLen;
        normalZ /= nLen;
        const ndl = clamp(normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z, 0, 1);
        const facetEdge = 1 - smoothstep(0.02, 0.13, vor.edgeDist);
        const prismPhase = sx * 4.2 - sy * 3.6 + vor.cellId * 6.28;
        const dispersion: RgbColor = {
          r: 165 + 75 * Math.sin(prismPhase),
          g: 210 + 40 * Math.sin(prismPhase + 2.1),
          b: 255,
        };
        const deepCrystal: RgbColor = { r: 34, g: 82, b: 118 };
        const midCrystal: RgbColor = { r: 86, g: 186, b: 238 };
        const brightCrystal: RgbColor = { r: 232, g: 250, b: 255 };
        finalColor = mixRgb(deepCrystal, midCrystal, clamp(0.28 + ndl * 0.72 + vor.cellId * 0.25, 0, 1));
        finalColor = mixRgb(finalColor, dispersion, 0.28 * (0.4 + ndl));
        finalColor = mixRgb(finalColor, brightCrystal, clamp(facetEdge * 0.72 + Math.pow(ndl, 5) * 0.85 + fresnel * 0.5, 0, 1));
      } else if (epoch === 0) {
        const dust = fbm2d(sx * 4.2 + seed, sy * 4.2, seed + 2.1, 3);
        const crystal = ridgeNoise2d(sx * 6.5 - seed, sy * 6.5, seed + 8.3, 2);
        const rimGlow = smoothstep(0.62, 1.0, normalizedDist);
        const baseShadow: RgbColor = isStream ? { r: 26, g: 98, b: 92 } : { r: 108, g: 114, b: 126 };
        const baseLight: RgbColor = isStream ? { r: 116, g: 238, b: 204 } : { r: 226, g: 224, b: 214 };
        const frostTint: RgbColor = isStream ? { r: 205, g: 255, b: 244 } : { r: 208, g: 230, b: 248 };
        const lit = clamp(0.25 + baseNdotL * 0.82 + (dust - 0.5) * 0.24, 0, 1);
        finalColor = mixRgb(baseShadow, baseLight, lit);
        finalColor = mixRgb(finalColor, frostTint, clamp(crystal * 0.42 + rimGlow * 0.35, 0, 0.78));
      } else if (epoch === 1) {
        const rock = ridgeNoise2d(sx * 4.6 + seed, sy * 4.6, seed + 4.4, 3);
        const grit = fbm2d(sx * 8.2, sy * 8.2, seed + 11.2, 2);
        normalX += (rock - 0.5) * 0.52;
        normalY += (grit - 0.5) * 0.45;
        const nLen = Math.hypot(normalX, normalY, normalZ) || 1;
        const ndl = clamp((normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z) / nLen, 0, 1);
        const darkRock: RgbColor = isStream ? { r: 34, g: 102, b: 96 } : { r: 92, g: 82, b: 68 };
        const midRock: RgbColor = isStream ? { r: 74, g: 192, b: 162 } : { r: 176, g: 162, b: 138 };
        const hiRock: RgbColor = isStream ? { r: 196, g: 252, b: 236 } : { r: 222, g: 214, b: 196 };
        finalColor = mixRgb(darkRock, midRock, clamp(0.2 + ndl * 0.85, 0, 1));
        finalColor = mixRgb(finalColor, hiRock, clamp(rock * ndl * 0.65, 0, 0.75));
        if (isPlayer && dist < 0.34) {
          const coreGlow = smoothstep(0.34, 0.05, dist);
          finalColor = mixRgb(finalColor, { r: 148, g: 222, b: 248 }, coreGlow * 0.78);
        }
      } else if (epoch === 2) {
        const rockFbm = fbm2d(sx * 4.0 + seed, sy * 4.0, seed + 3.1, 3);
        const crackNoise = ridgeNoise2d(sx * 5.2, sy * 5.2, seed + 17.5, 2);
        const craterSample = evaluateCraterField(sx, sy, craters);
        normalX += craterSample.slopeX + (rockFbm - 0.5) * 0.36;
        normalY += craterSample.slopeY + (crackNoise - 0.5) * 0.3;
        const nLen = Math.hypot(normalX, normalY, normalZ) || 1;
        const ndl = clamp((normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z) / nLen, 0, 1);
        const shadowTone: RgbColor = isStream ? { r: 30, g: 92, b: 88 } : { r: 78, g: 71, b: 62 };
        const litTone: RgbColor = isStream ? { r: 96, g: 216, b: 184 } : { r: 184, g: 171, b: 152 };
        const rimTone: RgbColor = { r: 216, g: 204, b: 186 };
        finalColor = mixRgb(shadowTone, litTone, clamp(0.16 + ndl * 0.88, 0, 1));
        finalColor = scaleRgb(finalColor, 1 - craterSample.depression * 0.36);
        finalColor = mixRgb(finalColor, rimTone, clamp(craterSample.rim * ndl * 0.65, 0, 0.6));
        if (crackNoise > 0.83) {
          finalColor = scaleRgb(finalColor, 0.66);
        }
      } else if (epoch === 3) {
        const maria = fbm2d(lon * 2.1 + seed, lat * 2.1, seed + 6.4, 3);
        const micro = fbm2d(lon * 6.5, lat * 6.5, seed + 14.1, 2);
        const craterSample = evaluateCraterField(sx, sy, craters);
        normalX += craterSample.slopeX + (micro - 0.5) * 0.16;
        normalY += craterSample.slopeY + (maria - 0.5) * 0.14;
        const nLen = Math.hypot(normalX, normalY, normalZ) || 1;
        const ndl = clamp((normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z) / nLen, 0, 1);
        const terminator = smoothstep(0.02, 0.72, ndl);
        const mariaColor: RgbColor = { r: 108, g: 108, b: 114 };
        const regolithColor: RgbColor = { r: 196, g: 194, b: 190 };
        const albedo = mixRgb(mariaColor, regolithColor, smoothstep(0.36, 0.66, maria));
        const litScale = mixNumber(0.18, 1.12, terminator) * (1 - craterSample.depression * 0.28);
        finalColor = scaleRgb(albedo, litScale);
        finalColor = addRgb(finalColor, { r: 235, g: 238, b: 245 }, craterSample.rim * ndl * 0.28 + fresnel * 0.18);
      } else if (epoch === 4) {
        const terrain = fbm2d(lon * 2.4 + seed, lat * 2.4, seed + 2.7, 3);
        const frostField =
          fbm2d(lon * 2.0 + seed * 0.5, lat * 2.0, seed + 18.2, 3) * 0.68 +
          Math.abs(sy) * 0.55;
        const isFrost = smoothstep(1.02 - e4FrostLevel, 1.12 - e4FrostLevel, frostField);
        const craterSample = evaluateCraterField(sx, sy, craters);
        normalX += craterSample.slopeX * (1 - isFrost * 0.7) + (terrain - 0.5) * 0.14;
        normalY += craterSample.slopeY * (1 - isFrost * 0.7);
        const nLen = Math.hypot(normalX, normalY, normalZ) || 1;
        const ndl = clamp((normalX * LIGHT_DIR_X + normalY * LIGHT_DIR_Y + normalZ * LIGHT_DIR_Z) / nLen, 0, 1);
        const terminator = smoothstep(0.02, 0.7, ndl);
        const rockColor = mixRgb({ r: 132, g: 110, b: 92 }, { r: 186, g: 164, b: 142 }, terrain);
        const iceColor = mixRgb({ r: 178, g: 214, b: 232 }, { r: 236, g: 248, b: 255 }, terrain * 0.5 + 0.5);
        const albedo = mixRgb(rockColor, iceColor, isFrost);
        const spec = Math.pow(clamp(ndl, 0, 1), 10) * isFrost * 0.45;
        finalColor = scaleRgb(albedo, mixNumber(0.2, 1.08, terminator) * (1 - craterSample.depression * 0.22 * (1 - isFrost)));
        finalColor = addRgb(finalColor, { r: 224, g: 244, b: 255 }, spec + fresnel * 0.26);
      } else if (epoch === 5) {
        const elevation = fbm2d(lon * 2.1 + seed, lat * 2.1, seed + 9.2, 4);
        const biome = fbm2d(lon * 3.8, lat * 3.8, seed + 21.4, 3);
        const cloudField = fbm2d(lon * 3.0 + 1.4, lat * 4.4 - 0.5, seed + 33.8, 3);
        const isLand = smoothstep(e5SeaLevel - 0.03, e5SeaLevel + 0.035, elevation);
        const cloudMask = smoothstep(0.76 - e5CloudLevel * 0.36, 0.88 - e5CloudLevel * 0.28, cloudField);
        const terminator = smoothstep(0.02, 0.68, baseNdotL);

        const deepSea: RgbColor = { r: 26, g: 76, b: 112 };
        const shallowSea: RgbColor = { r: 58, g: 136, b: 158 };
        const oceanDepth = smoothstep(0.18, e5SeaLevel, elevation);
        const oceanColor = mixRgb(deepSea, shallowSea, oceanDepth);

        const desertLand: RgbColor = { r: 166, g: 148, b: 108 };
        const lushLand: RgbColor = { r: 72, g: 138, b: 96 };
        const highland: RgbColor = { r: 136, g: 132, b: 120 };
        let landColor = mixRgb(desertLand, lushLand, clamp(e5VegLevel * (0.35 + biome * 0.85), 0, 1));
        landColor = mixRgb(landColor, highland, smoothstep(0.68, 0.86, elevation));

        const polarCap = smoothstep(0.74, 0.9, Math.abs(sy) + (biome - 0.5) * 0.14);
        let surfaceAlbedo = mixRgb(oceanColor, landColor, isLand);
        surfaceAlbedo = mixRgb(surfaceAlbedo, { r: 238, g: 246, b: 250 }, polarCap);
        surfaceAlbedo = mixRgb(surfaceAlbedo, { r: 244, g: 246, b: 242 }, cloudMask * 0.82);

        const waterSpec = Math.pow(clamp(baseNdotL, 0, 1), 14) * (1 - isLand) * (1 - cloudMask) * 0.42;
        const limbTint: RgbColor = { r: 142, g: 214, b: 198 };
        finalColor = scaleRgb(surfaceAlbedo, mixNumber(0.18, 1.1, terminator));
        finalColor = addRgb(finalColor, { r: 224, g: 248, b: 255 }, waterSpec);
        finalColor = mixRgb(finalColor, limbTint, clamp(fresnel * (0.42 + baseNdotL * 0.55), 0, 0.85));
      } else if (epoch === 6) {
        const gran = ridgeNoise2d(lon * 5.2 + seed, lat * 5.2, seed + 4.2, 3);
        const boil = fbm2d(lon * 2.8, lat * 2.8, seed + 15.1, 3);
        const limbDark = Math.pow(nzBase, 0.52);
        const laneColor: RgbColor = { r: 204, g: 108, b: 30 };
        const photoColor: RgbColor = { r: 246, g: 186, b: 74 };
        const hotCore: RgbColor = { r: 255, g: 248, b: 214 };
        finalColor = mixRgb(laneColor, photoColor, clamp(gran * 0.65 + boil * 0.45, 0, 1));
        finalColor = mixRgb(finalColor, hotCore, clamp(limbDark * 0.72 + gran * 0.28 - 0.25, 0, 1));
        finalColor = scaleRgb(finalColor, mixNumber(0.68, 1.12, limbDark));
      } else if (epoch === 7) {
        const cells = fbm2d(lon * 3.1 + seed, lat * 3.1, seed + 7.8, 3);
        const filaments = ridgeNoise2d(lon * 4.6, lat * 4.6, seed + 22.3, 3);
        const limbDark = Math.pow(nzBase, 0.58);
        const coolSpot: RgbColor = { r: 146, g: 46, b: 24 };
        const orangeMid: RgbColor = { r: 234, g: 122, b: 50 };
        const blazingCore: RgbColor = { r: 255, g: 224, b: 162 };
        finalColor = mixRgb(coolSpot, orangeMid, smoothstep(0.24, 0.72, cells));
        finalColor = mixRgb(finalColor, blazingCore, clamp(filaments * limbDark * 0.82, 0, 1));
        finalColor = scaleRgb(finalColor, mixNumber(0.62, 1.12, limbDark));
      } else if (epoch === 8) {
        const plasma = ridgeNoise2d(lon * 4.2 + seed, lat * 4.2, seed + 13.7, 3);
        const bands = fbm2d(lon * 2.4, lat * 3.8, seed + 28.4, 3);
        const limbDark = Math.pow(nzBase, 0.5);
        if (isBlueSupergiant) {
          const outerBlue: RgbColor = { r: 58, g: 98, b: 168 };
          const midBlue: RgbColor = { r: 112, g: 164, b: 242 };
          const coreWhite: RgbColor = { r: 236, g: 248, b: 255 };
          finalColor = mixRgb(outerBlue, midBlue, clamp(bands * 0.65 + plasma * 0.45, 0, 1));
          finalColor = mixRgb(finalColor, coreWhite, clamp(limbDark * 0.75 + plasma * 0.25 - 0.2, 0, 1));
        } else {
          const outerViolet: RgbColor = { r: 132, g: 44, b: 86 };
          const midCrimson: RgbColor = { r: 222, g: 78, b: 64 };
          const corePeach: RgbColor = { r: 255, g: 236, b: 212 };
          finalColor = mixRgb(outerViolet, midCrimson, clamp(bands * 0.65 + plasma * 0.45, 0, 1));
          finalColor = mixRgb(finalColor, corePeach, clamp(limbDark * 0.72 + plasma * 0.3 - 0.18, 0, 1));
        }
        finalColor = scaleRgb(finalColor, mixNumber(0.64, 1.14, limbDark));
      } else {
        const spiralAngle = angle + dist * 4.6;
        const spiralBand = 0.5 + 0.5 * Math.sin(spiralAngle * 3 + seed);
        const energy = ridgeNoise2d(sx * 4.4 + seed, sy * 4.4, seed + 5.2, 3);
        const coreDeep: RgbColor = { r: 44, g: 34, b: 84 };
        const coreViolet: RgbColor = { r: 156, g: 134, b: 224 };
        const coreSilver: RgbColor = { r: 244, g: 242, b: 255 };
        finalColor = mixRgb(coreDeep, coreViolet, clamp(0.32 + spiralBand * 0.48 + energy * 0.28, 0, 1));
        finalColor = mixRgb(finalColor, coreSilver, clamp(Math.pow(1 - normalizedDist, 2.2) * 0.72 + fresnel * 0.58, 0, 1));
      }

      if (!isStarEpoch && epoch < 9) {
        const rimDot = clamp(
          normalX * RIM_DIR_X + normalY * RIM_DIR_Y + normalZ * RIM_DIR_Z,
          0,
          1,
        );
        finalColor = addRgb(
          finalColor,
          isDarkArena ? { r: 118, g: 148, b: 196 } : { r: 148, g: 163, b: 184 },
          fresnel * rimDot * 0.28,
        );
      }

      const borderOutline = smoothstep(0.87, 0.96, normalizedDist);
      if (!isDarkArena && !isStarEpoch && epoch < 6) {
        finalColor = mixRgb(finalColor, { r: 42, g: 52, b: 68 }, borderOutline * 0.45);
      }

      pixels[pixelOffset] = clamp(Math.round(finalColor.r), 0, 255);
      pixels[pixelOffset + 1] = clamp(Math.round(finalColor.g), 0, 255);
      pixels[pixelOffset + 2] = clamp(Math.round(finalColor.b), 0, 255);
      pixels[pixelOffset + 3] = clamp(Math.round(edgeAlpha * 255), 0, 255);
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function renderNebulaTileCanvas(
  mode: BackdropVisualMode,
  layerIndex: number,
  accentHex: string,
): HTMLCanvasElement | null {
  const canvas = createOffscreenCanvas(NEBULA_TILE_SIZE, NEBULA_TILE_SIZE);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const seed = layerIndex * 41.3 + (mode === 'horizon' ? 19.7 : mode === 'dark' ? 7.1 : 3.3);
  const blobCount = layerIndex === 0 ? 7 : 6;

  const palettes: Record<BackdropVisualMode, string[]> = {
    dark: [accentHex, '#38bdf8', '#6366f1', '#14b8a6', '#8b5cf6'],
    light: [accentHex, '#3b82f6', '#64748b', '#0d9488', '#6366f1'],
    horizon: ['#7c3aed', '#4338ca', '#f59e0b', '#0284c7', '#a855f7'],
  };
  const colors = palettes[mode];

  for (let index = 0; index < blobCount; index++) {
    const cx = hash2d(index, 1.1, seed) * NEBULA_TILE_SIZE;
    const cy = hash2d(index, 2.9, seed) * NEBULA_TILE_SIZE;
    const radius = mixNumber(110, 235, hash2d(index, 4.7, seed));
    const color = colors[(index + layerIndex * 2) % colors.length];
    const peakAlpha =
      mode === 'horizon'
        ? layerIndex === 0
          ? 0.16
          : 0.11
        : mode === 'dark'
          ? layerIndex === 0
            ? 0.13
            : 0.085
          : layerIndex === 0
            ? 0.095
            : 0.065;

    for (let wrapY = -1; wrapY <= 1; wrapY++) {
      for (let wrapX = -1; wrapX <= 1; wrapX++) {
        const wx = cx + wrapX * NEBULA_TILE_SIZE;
        const wy = cy + wrapY * NEBULA_TILE_SIZE;
        if (
          wx + radius < 0 ||
          wx - radius > NEBULA_TILE_SIZE ||
          wy + radius < 0 ||
          wy - radius > NEBULA_TILE_SIZE
        ) {
          continue;
        }
        const grad = ctx.createRadialGradient(wx, wy, radius * 0.06, wx, wy, radius);
        grad.addColorStop(0, applyHexAlpha(color, peakAlpha));
        grad.addColorStop(0.52, applyHexAlpha(color, peakAlpha * 0.42));
        grad.addColorStop(1, applyHexAlpha(color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(wx, wy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return canvas;
}

function applyHexAlpha(color: string, alpha: number): string {
  const safeAlpha = clamp(alpha, 0, 1);
  if (color.startsWith('#')) {
    const hex = color.slice(1);
    if (hex.length === 3) {
      const r = Number.parseInt(hex[0] + hex[0], 16);
      const g = Number.parseInt(hex[1] + hex[1], 16);
      const b = Number.parseInt(hex[2] + hex[2], 16);
      return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
    }
    if (hex.length >= 6) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
    }
  }
  const rgbMatch = color.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${safeAlpha})`;
  }
  return `rgba(99, 102, 241, ${safeAlpha})`;
}

export class CelestialSpriteAtlas {
  private readonly spriteCache = new Map<string, HTMLCanvasElement>();
  private readonly nebulaCache = new Map<string, HTMLCanvasElement>();

  getTargetSprite(
    epoch: number,
    seed: number,
    affix: BodyAffix | 'stream',
    isDarkArena: boolean,
  ): { canvas: HTMLCanvasElement; drawScale: number } | null {
    const clampedEpoch = clamp(Math.floor(epoch), 0, 9);
    const variant = Math.abs(Math.floor(seed * 7)) % 4;
    const useHiDpi = shouldUseHiDpiSprites();
    const key = `t:${clampedEpoch}:${variant}:${affix}:${isDarkArena ? 1 : 0}:${useHiDpi ? 2 : 1}`;
    let cached = this.spriteCache.get(key);
    if (!cached) {
      this.enforceCacheLimit();
      const created = renderProceduralCelestialSprite(
        clampedEpoch,
        variant,
        affix,
        false,
        0,
        isDarkArena,
        useHiDpi,
      );
      if (!created) return null;
      this.spriteCache.set(key, created);
      cached = created;
    }
    const spriteSize = useHiDpi ? HIDPI_SPRITE_SIZE : TARGET_SPRITE_SIZE;
    const spriteRadius = useHiDpi ? HIDPI_TARGET_SPRITE_RADIUS : TARGET_SPRITE_RADIUS;
    return {
      canvas: cached,
      drawScale: spriteSize / (spriteRadius * 2),
    };
  }

  getPlayerSprite(
    epoch: number,
    growthIndex: number,
    isDarkArena: boolean,
  ): { canvas: HTMLCanvasElement; drawScale: number } | null {
    const clampedEpoch = clamp(Math.floor(epoch), 0, 9);
    const clampedStage = clamp(Math.floor(growthIndex), 0, 5);
    const useHiDpi = shouldUseHiDpiSprites();
    const key = `p:${clampedEpoch}:${clampedStage}:${isDarkArena ? 1 : 0}:${useHiDpi ? 2 : 1}`;
    let cached = this.spriteCache.get(key);
    if (!cached) {
      this.enforceCacheLimit();
      const created = renderProceduralCelestialSprite(
        clampedEpoch,
        0,
        '',
        true,
        clampedStage,
        isDarkArena,
        useHiDpi,
      );
      if (!created) return null;
      this.spriteCache.set(key, created);
      cached = created;
    }
    const spriteSize = useHiDpi ? HIDPI_SPRITE_SIZE : PLAYER_SPRITE_SIZE;
    const spriteRadius = useHiDpi ? HIDPI_PLAYER_SPRITE_RADIUS : PLAYER_SPRITE_RADIUS;
    return {
      canvas: cached,
      drawScale: spriteSize / (spriteRadius * 2),
    };
  }

  getNebulaTile(
    mode: BackdropVisualMode,
    layerIndex: number,
    accentColor: string,
  ): HTMLCanvasElement | null {
    const key = `n:${mode}:${layerIndex}:${accentColor}`;
    let cached = this.nebulaCache.get(key);
    if (!cached) {
      if (this.nebulaCache.size >= 16) {
        const firstKey = this.nebulaCache.keys().next().value;
        if (firstKey !== undefined) {
          this.nebulaCache.delete(firstKey);
        }
      }
      const created = renderNebulaTileCanvas(mode, layerIndex, accentColor);
      if (!created) return null;
      this.nebulaCache.set(key, created);
      cached = created;
    }
    return cached;
  }

  private enforceCacheLimit(): void {
    if (this.spriteCache.size < MAX_SPRITE_CACHE_ENTRIES) return;
    const oldestKey = this.spriteCache.keys().next().value;
    if (oldestKey !== undefined) {
      this.spriteCache.delete(oldestKey);
    }
  }
}

export const sharedCelestialSpriteAtlas = new CelestialSpriteAtlas();
