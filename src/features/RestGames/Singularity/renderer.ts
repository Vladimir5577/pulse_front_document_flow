import { isDarkAppTheme, parseAppTheme } from '@/lib/theme';
import { EPOCH_TARGET_BY_EPOCH } from './balanceData';
import { GAMMA_BURST_CONSTANTS, clamp } from './formulas';
import { RunSimulation, VIEW_HALF_X, VIEW_HALF_Y } from './simulation';
import { sharedCelestialSpriteAtlas, type BackdropVisualMode } from './spriteAtlas';
import type {
  BodyAffix,
  BodyEntity,
  PulseCanvasPalette,
  SingularitySettings,
} from './types';

export const DEFAULT_PULSE_CANVAS_PALETTE: PulseCanvasPalette = {
  bg: '#0e131b',
  surface: '#161c26',
  surfaceSecondary: '#1f2735',
  border: '#2d3748',
  foreground: '#f1f5f9',
  muted: '#8c9bae',
  accent: '#01aa2c',
  accentForeground: '#ffffff',
  accentSoft: '#22c55e',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  gold: '#facc15',
  diamond: '#38bdf8',
  chart1: '#01aa2c',
  chart2: '#8b5cf6',
  chart3: '#38bdf8',
  chart4: '#f59e0b',
  chart5: '#ec4899',
  isDark: true,
  themeFamily: 'balanced',
};

const EPOCH_TRAIL_PALETTE: ReadonlyArray<{ outer: string; inner: string }> = [
  { outer: '#94a3b8', inner: '#e2e8f0' },
  { outer: '#a89a82', inner: '#e7dec8' },
  { outer: '#b89f80', inner: '#f0dfc6' },
  { outer: '#94a3b8', inner: '#e2e8f0' },
  { outer: '#38bdf8', inner: '#e0f2fe' },
  { outer: '#34d399', inner: '#d1fae5' },
  { outer: '#f59e0b', inner: '#fef3c7' },
  { outer: '#ea580c', inner: '#ffedd5' },
  { outer: '#e11d48', inner: '#ffe4e6' },
  { outer: '#a855f7', inner: '#fde68a' },
];

const DARK_STAR_TINTS = ['#f8fafc', '#fde68a', '#bae6fd', '#ddd6fe', '#fed7aa'];
const LIGHT_STAR_TINTS = ['#475569', '#0369a1', '#6366f1', '#0f766e', '#64748b'];

let cachedNormalizationCtx: CanvasRenderingContext2D | null = null;
const normalizedColorCache = new Map<string, string>();

function createPaletteProbe(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const host = document.body ?? document.documentElement;
  if (!host) return null;
  const probe = document.createElement('span');
  probe.setAttribute('data-singularity-palette-probe', 'true');
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.width = '0';
  probe.style.height = '0';
  probe.style.opacity = '0';
  host.appendChild(probe);
  return probe;
}

function normalizeColorForCanvas(cssColor: string, fallback: string): string {
  const trimmed = cssColor.trim();
  if (!trimmed) return fallback;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed) || /^rgba?\(/i.test(trimmed)) {
    return trimmed;
  }
  const cached = normalizedColorCache.get(trimmed);
  if (cached) return cached;

  if (typeof document === 'undefined') return trimmed;
  try {
    if (!cachedNormalizationCtx) {
      const tinyCanvas = document.createElement('canvas');
      tinyCanvas.width = 1;
      tinyCanvas.height = 1;
      cachedNormalizationCtx = tinyCanvas.getContext('2d', { willReadFrequently: true });
    }
    const ctx = cachedNormalizationCtx;
    if (!ctx) return trimmed;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000000';
    ctx.fillStyle = trimmed;
    ctx.fillRect(0, 0, 1, 1);
    const rgbaBytes = ctx.getImageData(0, 0, 1, 1).data;
    const normalized =
      rgbaBytes[3] < 255
        ? `rgba(${rgbaBytes[0]}, ${rgbaBytes[1]}, ${rgbaBytes[2]}, ${(rgbaBytes[3] / 255).toFixed(3)})`
        : `rgb(${rgbaBytes[0]}, ${rgbaBytes[1]}, ${rgbaBytes[2]})`;
    normalizedColorCache.set(trimmed, normalized);
    return normalized;
  } catch {
    return fallback;
  }
}

function resolveCssColorVariable(
  rootStyles: CSSStyleDeclaration,
  probe: HTMLElement | null,
  variableName: string,
  fallback: string,
): string {
  const raw = rootStyles.getPropertyValue(variableName).trim();
  if (!raw) return fallback;
  if (!probe) return normalizeColorForCanvas(raw, fallback);
  probe.style.color = fallback;
  probe.style.color = `var(${variableName})`;
  const computed = window.getComputedStyle(probe).color.trim();
  return normalizeColorForCanvas(computed || raw, fallback);
}

function withAlpha(color: string, alpha: number): string {
  const a = clamp(alpha, 0, 1);
  if (color.startsWith('#')) {
    const hex = color.slice(1);
    if (hex.length === 3) {
      const r = Number.parseInt(hex[0] + hex[0], 16);
      const g = Number.parseInt(hex[1] + hex[1], 16);
      const b = Number.parseInt(hex[2] + hex[2], 16);
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    if (hex.length >= 6) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
  }
  const rgbMatch = color.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${a})`;
  }
  return color;
}

export function readPulseCanvasPalette(): PulseCanvasPalette {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_PULSE_CANVAS_PALETTE;
  }
  const root = document.documentElement;
  const styles = window.getComputedStyle(root);
  const probe = createPaletteProbe();

  try {
    const themeAttr = root.getAttribute('data-theme') ?? '';
    const parsedTheme = parseAppTheme(themeAttr || undefined);
    const isDark =
      isDarkAppTheme(themeAttr) ||
      root.classList.contains('dark') ||
      root.style.colorScheme === 'dark' ||
      parsedTheme.mode === 'dark';

    const bg = resolveCssColorVariable(styles, probe, '--background', isDark ? '#0e131b' : '#f4f6f8');
    const surface = resolveCssColorVariable(styles, probe, '--surface', isDark ? '#161c26' : '#ffffff');
    const surfaceSecondary = resolveCssColorVariable(
      styles,
      probe,
      '--surface-secondary',
      isDark ? '#1e2633' : '#eaeef2',
    );
    const border = resolveCssColorVariable(styles, probe, '--border', isDark ? '#2d3748' : '#d5dce4');
    const foreground = resolveCssColorVariable(styles, probe, '--foreground', isDark ? '#f1f5f9' : '#0f172a');
    const muted = resolveCssColorVariable(styles, probe, '--muted', isDark ? '#8c9bae' : '#64748b');
    const accent = resolveCssColorVariable(styles, probe, '--accent', '#01aa2c');
    const accentForeground = resolveCssColorVariable(
      styles,
      probe,
      '--accent-foreground',
      isDark ? '#0f172a' : '#ffffff',
    );
    const success = resolveCssColorVariable(styles, probe, '--success', isDark ? '#34d399' : '#059669');
    const warning = resolveCssColorVariable(styles, probe, '--warning', isDark ? '#fbbf24' : '#d97706');
    const danger = resolveCssColorVariable(styles, probe, '--danger', isDark ? '#f87171' : '#dc2626');
    const chart1 = resolveCssColorVariable(styles, probe, '--chart-1', accent);
    const chart2 = resolveCssColorVariable(styles, probe, '--chart-2', '#8b5cf6');
    const chart3 = resolveCssColorVariable(styles, probe, '--chart-3', '#0ea5e9');
    const chart4 = resolveCssColorVariable(styles, probe, '--chart-4', warning);
    const chart5 = resolveCssColorVariable(styles, probe, '--chart-5', '#ec4899');

    const accentSoft = parsedTheme.family === 'graphite' ? chart1 : accent;

    return {
      bg,
      surface,
      surfaceSecondary,
      border,
      foreground,
      muted,
      accent,
      accentForeground,
      accentSoft,
      success,
      warning,
      danger,
      gold: isDark ? '#facc15' : '#b45309',
      diamond: isDark ? '#38bdf8' : '#0284c7',
      chart1,
      chart2,
      chart3,
      chart4,
      chart5,
      isDark,
      themeFamily: parsedTheme.family,
    };
  } finally {
    probe?.remove();
  }
}

export function computeCanvasScale(width: number, height: number): number {
  const desktopScale = Math.min(width / (VIEW_HALF_X * 1.12), height / (VIEW_HALF_Y * 1.12));
  if (width < 700) {
    return Math.max(0.56, Math.min(width / 820, height / 620));
  }
  return Math.max(0.45, desktopScale);
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  points: number,
  rough: number,
  seed: number,
  rotation: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a = rotation + (i * Math.PI * 2) / points;
    const h = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const frac = h - Math.floor(h);
    const r = radius * (1 - rough * 0.5 + (frac - 0.5) * rough * 1.4);
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawParallaxNebulaLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  camY: number,
  scale: number,
  parallax: number,
  tile: HTMLCanvasElement,
  useAdditive: boolean,
): void {
  const tileW = tile.width * 1.35;
  const tileH = tile.height * 1.35;
  const offsetX = (((-camX * scale * parallax) % tileW) + tileW) % tileW;
  const offsetY = (((-camY * scale * parallax) % tileH) + tileH) % tileH;

  ctx.save();
  if (useAdditive) {
    ctx.globalCompositeOperation = 'lighter';
  }
  for (let x = offsetX - tileW; x < width + tileW; x += tileW) {
    for (let y = offsetY - tileH; y < height + tileH; y += tileH) {
      ctx.drawImage(tile, x, y, tileW, tileH);
    }
  }
  ctx.restore();
}

function drawStarfieldLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  camY: number,
  scale: number,
  parallax: number,
  cellSize: number,
  threshold: number,
  baseSize: number,
  layerSeed: number,
  nowSec: number,
  isDarkSpace: boolean,
  isHorizon: boolean,
): void {
  const pCamX = camX * parallax;
  const pCamY = camY * parallax;
  const halfWorldX = (width * 0.5) / Math.max(0.2, scale) + cellSize;
  const halfWorldY = (height * 0.5) / Math.max(0.2, scale) + cellSize;
  const startCol = Math.floor((pCamX - halfWorldX) / cellSize);
  const endCol = Math.ceil((pCamX + halfWorldX) / cellSize);
  const startRow = Math.floor((pCamY - halfWorldY) / cellSize);
  const endRow = Math.ceil((pCamY + halfWorldY) / cellSize);
  const tints = isDarkSpace ? DARK_STAR_TINTS : LIGHT_STAR_TINTS;

  for (let col = startCol; col <= endCol; col++) {
    for (let row = startRow; row <= endRow; row++) {
      const h1 = Math.sin(col * 127.1 + row * 311.7 + layerSeed * 19.3) * 43758.5453;
      const f1 = h1 - Math.floor(h1);
      if (f1 > threshold) continue;
      const h2 = Math.sin(col * 269.5 + row * 183.3 + layerSeed * 7.1) * 43758.5453;
      const f2 = h2 - Math.floor(h2);
      const wx = (col + f1 * 0.92) * cellSize;
      const wy = (row + f2 * 0.92) * cellSize;
      const sx = width * 0.5 + (wx - pCamX) * scale;
      const sy = height * 0.5 + (wy - pCamY) * scale;
      if (sx < -6 || sx > width + 6 || sy < -6 || sy > height + 6) continue;

      const twinkle = 0.68 + 0.32 * Math.sin(nowSec * (1.2 + f2 * 2.4) + f1 * 31.4);
      const tintIndex = Math.floor(f2 * tints.length) % tints.length;
      const starRadius = baseSize * (0.65 + (1 - f1 / threshold) * 0.85);
      const alpha = (isDarkSpace ? (isHorizon ? 0.62 : 0.54) : 0.3) * twinkle;

      ctx.fillStyle = tints[tintIndex];
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sx, sy, starRadius, 0, Math.PI * 2);
      ctx.fill();

      if (isDarkSpace && starRadius >= 1.9) {
        ctx.globalAlpha = alpha * 0.35;
        ctx.beginPath();
        ctx.arc(sx, sy, starRadius * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawSpaceBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  camY: number,
  scale: number,
  palette: PulseCanvasPalette,
  reducedEffects: boolean,
  isEventHorizon: boolean,
  darkArenaBackdrop: boolean,
  nowSec: number,
): boolean {
  const effectiveDark = isEventHorizon || palette.isDark || darkArenaBackdrop;
  const mode: BackdropVisualMode = isEventHorizon
    ? 'horizon'
    : effectiveDark
      ? 'dark'
      : 'light';

  const bgGrad = ctx.createRadialGradient(
    width * 0.45,
    height * 0.38,
    Math.min(width, height) * 0.08,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.82,
  );
  if (isEventHorizon) {
    bgGrad.addColorStop(0, '#120e24');
    bgGrad.addColorStop(0.55, '#090b17');
    bgGrad.addColorStop(1, '#04050b');
  } else if (effectiveDark) {
    if (palette.themeFamily === 'graphite') {
      bgGrad.addColorStop(0, '#121722');
      bgGrad.addColorStop(0.6, '#0b0e16');
      bgGrad.addColorStop(1, '#06080d');
    } else {
      bgGrad.addColorStop(0, '#0f1829');
      bgGrad.addColorStop(0.58, '#090f1d');
      bgGrad.addColorStop(1, '#050811');
    }
  } else {
    bgGrad.addColorStop(0, palette.surface);
    bgGrad.addColorStop(0.65, palette.bg);
    bgGrad.addColorStop(1, palette.surfaceSecondary);
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (!reducedEffects) {
    const nebula0 = sharedCelestialSpriteAtlas.getNebulaTile(mode, 0, palette.accentSoft);
    const nebula1 = sharedCelestialSpriteAtlas.getNebulaTile(mode, 1, palette.chart2);
    if (nebula0) {
      drawParallaxNebulaLayer(ctx, width, height, camX, camY, scale, 0.11, nebula0, effectiveDark);
    }
    if (nebula1) {
      drawParallaxNebulaLayer(ctx, width, height, camX, camY, scale, 0.23, nebula1, effectiveDark);
    }
  }

  const gridStep = 220 * scale;
  if (gridStep >= 48) {
    const offX = (((-camX * scale) % gridStep) + gridStep) % gridStep;
    const offY = (((-camY * scale) % gridStep) + gridStep) % gridStep;

    ctx.save();
    ctx.strokeStyle = effectiveDark ? '#334155' : palette.border;
    ctx.globalAlpha = effectiveDark ? 0.13 : 0.24;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offX; x < width; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = offY; y < height; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.strokeStyle = effectiveDark ? '#64748b' : palette.muted;
    ctx.globalAlpha = effectiveDark ? 0.18 : 0.22;
    ctx.beginPath();
    for (let x = offX; x < width; x += gridStep) {
      for (let y = offY; y < height; y += gridStep) {
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  if (!reducedEffects) {
    ctx.save();
    drawStarfieldLayer(
      ctx,
      width,
      height,
      camX,
      camY,
      scale,
      0.16,
      200,
      0.56,
      1.1,
      1,
      nowSec,
      effectiveDark,
      isEventHorizon,
    );
    drawStarfieldLayer(
      ctx,
      width,
      height,
      camX,
      camY,
      scale,
      0.34,
      280,
      0.42,
      1.65,
      2,
      nowSec,
      effectiveDark,
      isEventHorizon,
    );
    drawStarfieldLayer(
      ctx,
      width,
      height,
      camX,
      camY,
      scale,
      0.58,
      390,
      0.22,
      1.4,
      3,
      nowSec,
      effectiveDark,
      isEventHorizon,
    );
    ctx.restore();
  }

  return effectiveDark;
}

function drawPlayerTrail(
  ctx: CanvasRenderingContext2D,
  sim: RunSimulation,
  palette: PulseCanvasPalette,
  effectiveDark: boolean,
): void {
  const points = sim.playerTrail;
  if (points.length < 2) return;

  const epochColors = EPOCH_TRAIL_PALETTE[clamp(sim.milestoneIndex, 0, 9)] ?? EPOCH_TRAIL_PALETTE[0];
  const outerColor =
    sim.whiteCometLeft > 0
      ? palette.success
      : sim.milestoneIndex < 4 && sim.playerTrail[points.length - 1].speedFrac >= 0.5
        ? palette.accentSoft
        : epochColors.outer;
  const innerColor = sim.whiteCometLeft > 0 ? '#ffffff' : epochColors.inner;

  ctx.save();
  if (effectiveDark) {
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let index = 1; index < points.length; index++) {
    const prev = points[index - 1];
    const curr = points[index];
    const t = clamp(curr.life / Math.max(0.01, curr.maxLife), 0, 1);
    const boost = curr.speedFrac >= 0.5 ? 1.25 : 0.72;
    const segWidth = Math.max(2.5, curr.radius * (0.28 + t * 0.72) * (curr.speedFrac >= 0.5 ? 1.0 : 0.75));

    ctx.strokeStyle = withAlpha(outerColor, t * (effectiveDark ? 0.34 : 0.24) * boost);
    ctx.lineWidth = segWidth;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();

    if (curr.speedFrac >= 0.5 || sim.milestoneIndex >= 6) {
      ctx.strokeStyle = withAlpha(innerColor, t * (effectiveDark ? 0.42 : 0.28));
      ctx.lineWidth = segWidth * 0.38;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBlackHolePlayer(
  ctx: CanvasRenderingContext2D,
  radius: number,
  nowSec: number,
  reducedEffects: boolean,
): void {
  const tilt = 0.34;
  const lensOuter = radius * 2.35;

  const einsteinGrad = ctx.createRadialGradient(0, 0, radius * 0.85, 0, 0, lensOuter);
  einsteinGrad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  einsteinGrad.addColorStop(0.42, 'rgba(139, 92, 246, 0.28)');
  einsteinGrad.addColorStop(0.66, 'rgba(253, 224, 150, 0.16)');
  einsteinGrad.addColorStop(0.84, 'rgba(56, 189, 248, 0.12)');
  einsteinGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = einsteinGrad;
  ctx.beginPath();
  ctx.arc(0, 0, lensOuter, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.rotate(tilt);

  const rearDiskGrad = ctx.createLinearGradient(-radius * 2.1, 0, radius * 2.1, 0);
  rearDiskGrad.addColorStop(0, 'rgba(255, 224, 152, 0.88)');
  rearDiskGrad.addColorStop(0.35, 'rgba(245, 158, 11, 0.72)');
  rearDiskGrad.addColorStop(0.75, 'rgba(143, 122, 201, 0.62)');
  rearDiskGrad.addColorStop(1, 'rgba(99, 102, 241, 0.38)');

  ctx.strokeStyle = rearDiskGrad;
  ctx.lineWidth = radius * 0.32;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.78, radius * 0.56, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 244, 214, 0.72)';
  ctx.lineWidth = radius * 0.11;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.38, radius * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 217, 160, 0.48)';
  ctx.lineWidth = radius * 0.14;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.18, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  ctx.fillStyle = '#03050a';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const photonGrad = ctx.createRadialGradient(0, 0, radius * 0.86, 0, 0, radius * 1.24);
  photonGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  photonGrad.addColorStop(0.35, 'rgba(255, 246, 204, 0.95)');
  photonGrad.addColorStop(0.58, 'rgba(245, 158, 11, 0.52)');
  photonGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = photonGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(tilt);
  const frontDiskGrad = ctx.createLinearGradient(-radius * 2.0, 0, radius * 2.0, 0);
  frontDiskGrad.addColorStop(0, 'rgba(255, 244, 204, 0.96)');
  frontDiskGrad.addColorStop(0.4, 'rgba(251, 191, 36, 0.88)');
  frontDiskGrad.addColorStop(0.78, 'rgba(167, 139, 250, 0.72)');
  frontDiskGrad.addColorStop(1, 'rgba(99, 102, 241, 0.45)');

  ctx.strokeStyle = frontDiskGrad;
  ctx.lineWidth = radius * 0.28;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.72, radius * 0.5, 0, 0, Math.PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
  ctx.lineWidth = radius * 0.09;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.32, radius * 0.36, 0, 0.08, Math.PI - 0.08);
  ctx.stroke();

  if (!reducedEffects) {
    for (let i = 0; i < 6; i++) {
      const orbitPhase = nowSec * (1.8 + (i % 3) * 0.55) + (i * Math.PI * 2) / 6;
      const rx = radius * (1.28 + (i % 3) * 0.26);
      const ry = rx * 0.31;
      const fx = Math.cos(orbitPhase) * rx;
      const fy = Math.sin(orbitPhase) * ry;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(196, 181, 253, 0.8)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.restore();
}

function drawStellarLiveCorona(
  ctx: CanvasRenderingContext2D,
  epoch: number,
  radius: number,
  growthIndex: number,
  nowSec: number,
  effectiveDark: boolean,
  reducedEffects: boolean,
): void {
  const isSuper = epoch >= 8;
  const isGiant = epoch === 7;
  const outerColor = isSuper ? '#db2777' : isGiant ? '#ea580c' : '#f59e0b';
  const coreColor = isSuper ? '#ffe4e6' : isGiant ? '#ffedd5' : '#fef3c7';

  ctx.save();
  if (effectiveDark) {
    ctx.globalCompositeOperation = 'lighter';
  }
  const pulse = 1 + Math.sin(nowSec * (isGiant ? 3.2 : 2.1)) * 0.05;
  const coronaRadius = radius * (isSuper ? 1.88 : isGiant ? 1.72 : 1.62) * pulse;
  const coronaGrad = ctx.createRadialGradient(0, 0, radius * 0.65, 0, 0, coronaRadius);
  coronaGrad.addColorStop(0, withAlpha(coreColor, effectiveDark ? 0.52 : 0.36));
  coronaGrad.addColorStop(0.48, withAlpha(outerColor, effectiveDark ? 0.34 : 0.22));
  coronaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coronaGrad;
  ctx.beginPath();
  ctx.arc(0, 0, coronaRadius, 0, Math.PI * 2);
  ctx.fill();

  if (!reducedEffects) {
    const prominenceCount = Math.min(5, (epoch === 6 ? 2 : 3) + Math.floor(growthIndex / 2));
    for (let index = 0; index < prominenceCount; index++) {
      const baseAngle = nowSec * (index % 2 === 0 ? 0.55 : -0.42) + (index * Math.PI * 2) / prominenceCount;
      const span = 0.42 + (index % 2) * 0.16;
      const a1 = baseAngle - span * 0.5;
      const a2 = baseAngle + span * 0.5;
      const lift = radius * (1.28 + Math.sin(nowSec * 2.6 + index * 1.9) * 0.14);
      ctx.strokeStyle = withAlpha(coreColor, effectiveDark ? 0.68 : 0.52);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1) * radius * 0.94, Math.sin(a1) * radius * 0.94);
      ctx.quadraticCurveTo(
        Math.cos(baseAngle) * lift,
        Math.sin(baseAngle) * lift,
        Math.cos(a2) * radius * 0.94,
        Math.sin(a2) * radius * 0.94,
      );
      ctx.stroke();
    }

    if (isSuper) {
      const jetGrad = ctx.createLinearGradient(0, -radius * 1.9, 0, radius * 1.9);
      jetGrad.addColorStop(0, 'rgba(244, 114, 182, 0)');
      jetGrad.addColorStop(0.32, 'rgba(244, 114, 182, 0.38)');
      jetGrad.addColorStop(0.5, 'rgba(255, 241, 242, 0.55)');
      jetGrad.addColorStop(0.68, 'rgba(244, 114, 182, 0.38)');
      jetGrad.addColorStop(1, 'rgba(244, 114, 182, 0)');
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.19, radius * 1.85, nowSec * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCelestialPlayerCore(
  ctx: CanvasRenderingContext2D,
  epoch: number,
  radius: number,
  growthIndex: number,
  angle: number,
  nowSec: number,
  palette: PulseCanvasPalette,
  effectiveDark: boolean,
  reducedEffects: boolean,
): void {
  if (epoch >= 9) {
    drawBlackHolePlayer(ctx, radius, nowSec, reducedEffects);
    return;
  }

  const celestialSprite = sharedCelestialSpriteAtlas.getPlayerSprite(epoch, growthIndex, effectiveDark);

  if (epoch === 5) {
    ctx.save();
    ctx.rotate(0.34);
    ctx.strokeStyle = withAlpha(palette.chart3, effectiveDark ? 0.52 : 0.45);
    ctx.lineWidth = Math.max(2.6, radius * 0.11);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.54, radius * 0.38, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (epoch >= 6 && epoch <= 8) {
    drawStellarLiveCorona(ctx, epoch, radius, growthIndex, nowSec, effectiveDark, reducedEffects);
  }

  ctx.save();
  ctx.rotate(epoch < 3 ? angle : nowSec * 0.16);
  if (celestialSprite) {
    const drawSize = radius * 2 * celestialSprite.drawScale;
    ctx.drawImage(celestialSprite.canvas, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
  } else {
    ctx.fillStyle = palette.accentSoft;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (epoch === 0 && !reducedEffects) {
    const speckCount = 4 + growthIndex;
    ctx.save();
    for (let i = 0; i < speckCount; i++) {
      const a = nowSec * 1.45 + (i * Math.PI * 2) / speckCount;
      const dist = radius * (1.02 + (i % 2) * 0.14);
      ctx.fillStyle = i % 2 === 0 ? palette.accentSoft : '#bae6fd';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (epoch === 5) {
    ctx.save();
    ctx.rotate(0.34);
    ctx.strokeStyle = withAlpha('#bae6fd', effectiveDark ? 0.78 : 0.65);
    ctx.lineWidth = Math.max(2.4, radius * 0.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.54, radius * 0.38, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    if (!reducedEffects) {
      for (let m = 0; m < 2; m++) {
        const ma = nowSec * (1.6 + m * 0.65) + m * Math.PI;
        const mx = Math.cos(ma) * radius * 1.38;
        const my = Math.sin(ma) * radius * 0.56;
        ctx.fillStyle = effectiveDark ? '#e2e8f0' : '#475569';
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.save();
  ctx.rotate(angle);
  const tipX = radius + 8;
  ctx.fillStyle = epoch >= 6 || effectiveDark ? '#ffffff' : palette.foreground;
  ctx.strokeStyle = effectiveDark ? 'rgba(6, 10, 20, 0.72)' : 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(tipX + 6, 0);
  ctx.lineTo(tipX - 5, 5.2);
  ctx.lineTo(tipX - 2.5, 0);
  ctx.lineTo(tipX - 5, -5.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPlayerForm(
  ctx: CanvasRenderingContext2D,
  sim: RunSimulation,
  palette: PulseCanvasPalette,
  effectiveDark: boolean,
  reducedEffects: boolean,
  nowSec: number,
): void {
  const { playerX: x, playerY: y, playerRadius: r, milestoneIndex: epoch } = sim;
  const gravRadius = sim.getFragmentGravityRadius();

  ctx.save();
  const fieldColor = sim.whiteCometLeft > 0 ? palette.success : palette.accentSoft;
  const fieldGrad = ctx.createRadialGradient(x, y, r * 0.8, x, y, gravRadius);
  fieldGrad.addColorStop(0, withAlpha(fieldColor, 0.07 + sim.absorbPulse * 0.08));
  fieldGrad.addColorStop(0.85, withAlpha(fieldColor, 0.02));
  fieldGrad.addColorStop(1, withAlpha(fieldColor, 0));
  ctx.fillStyle = fieldGrad;
  ctx.beginPath();
  ctx.arc(x, y, gravRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = fieldColor;
  ctx.globalAlpha = 0.24 + sim.absorbPulse * 0.3;
  ctx.lineWidth = 1.5 + sim.absorbPulse * 1.4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(x, y, gravRadius, nowSec * 0.32, nowSec * 0.32 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (sim.absorbPulse > 0.02) {
    ctx.strokeStyle = palette.accentSoft;
    ctx.globalAlpha = sim.absorbPulse * 0.42;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x, y, r + 4 + sim.absorbPulse * 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (epoch >= 9) {
    const rocheR = sim.getRocheRadius();
    ctx.strokeStyle = palette.chart2;
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(x, y, rocheR, -nowSec * 0.25, -nowSec * 0.25 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const horizonR = sim.getHorizonRadius();
    ctx.strokeStyle = '#fde047';
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, horizonR, 0, Math.PI * 2);
    ctx.stroke();

    if (!reducedEffects) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const b of sim.bodies) {
        if (b.isFutureProjection) continue;
        const dist = Math.hypot(b.x - x, b.y - y);
        if (dist <= rocheR && dist > horizonR) {
          const pullStrength = 1 - (dist - horizonR) / Math.max(1, rocheR - horizonR);
          const mx = (x + b.x) * 0.5 - (b.y - y) * 0.16;
          const my = (y + b.y) * 0.5 + (b.x - x) * 0.16;
          const streamGrad = ctx.createLinearGradient(b.x, b.y, x, y);
          streamGrad.addColorStop(0, withAlpha(palette.chart2, 0.2 + pullStrength * 0.45));
          streamGrad.addColorStop(1, withAlpha('#fde047', 0.45 + pullStrength * 0.45));
          ctx.strokeStyle = streamGrad;
          ctx.lineWidth = 1.5 + pullStrength * 2.2;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.quadraticCurveTo(mx, my, x, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
  ctx.restore();

  const effMax = Math.max(1, sim.getEffectiveMaxSpeed());
  const speedFrac = Math.min(1.15, Math.hypot(sim.playerVx, sim.playerVy) / effMax);
  ctx.save();
  ctx.strokeStyle = speedFrac >= 0.5 ? palette.success : palette.muted;
  ctx.globalAlpha = speedFrac >= 0.5 ? 0.88 : 0.34;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(
    x,
    y,
    r + 9,
    -Math.PI / 2,
    -Math.PI / 2 + Math.min(1, speedFrac) * Math.PI * 2,
  );
  ctx.stroke();

  ctx.strokeStyle = effectiveDark ? '#f8fafc' : palette.foreground;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y + r + 5);
  ctx.lineTo(x, y + r + 13);
  ctx.stroke();
  ctx.restore();

  if (sim.captureStacks > 0) {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < sim.captureStacks; s++) {
      const ang = nowSec * 2.2 + (s * Math.PI * 2) / Math.max(1, sim.captureStacks);
      const px = x + Math.cos(ang) * (r + 17);
      const py = y + Math.sin(ang) * (r + 17);
      ctx.fillStyle = palette.chart3;
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (sim.whiteCometLeft > 0) {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = effectiveDark ? '#ffffff' : palette.success;
    ctx.globalAlpha = 0.72 + Math.sin(nowSec * 14) * 0.18;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  drawCelestialPlayerCore(
    ctx,
    epoch,
    r,
    sim.growthIndex,
    sim.playerAngle,
    nowSec,
    palette,
    effectiveDark,
    reducedEffects,
  );
  ctx.restore();
}

function drawCometBody(
  ctx: CanvasRenderingContext2D,
  b: BodyEntity,
  r: number,
  palette: PulseCanvasPalette,
  effectiveDark: boolean,
  nowSec: number,
): void {
  const vLen = Math.max(1, Math.hypot(b.vx, b.vy));
  const ux = b.vx / vLen;
  const uy = b.vy / vLen;
  const tailLen = b.isDangerComet ? 165 : 132;
  const coreColor = b.isDangerComet
    ? palette.danger
    : b.isMagneticComet
      ? palette.chart3
      : '#f8fafc';
  const rimColor = b.isDangerComet
    ? '#fca5a5'
    : b.isMagneticComet
      ? '#bae6fd'
      : palette.accentSoft;

  ctx.save();
  if (b.isDangerComet) {
    const pulse = 0.36 + Math.sin(nowSec * 15 + b.id) * 0.16;
    const corridorGrad = ctx.createLinearGradient(b.x, b.y, b.x + ux * 640, b.y + uy * 640);
    corridorGrad.addColorStop(0, withAlpha(palette.danger, pulse * 0.7));
    corridorGrad.addColorStop(1, withAlpha(palette.danger, 0));
    ctx.strokeStyle = corridorGrad;
    ctx.lineWidth = r * 1.4;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + ux * 640, b.y + uy * 640);
    ctx.stroke();

    ctx.strokeStyle = withAlpha('#fecaca', pulse);
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + ux * 640, b.y + uy * 640);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
  const outerTail = ctx.createLinearGradient(b.x, b.y, b.x - ux * tailLen, b.y - uy * tailLen);
  outerTail.addColorStop(0, withAlpha(coreColor, 0.85));
  outerTail.addColorStop(0.45, withAlpha(rimColor, 0.42));
  outerTail.addColorStop(1, withAlpha(rimColor, 0));
  ctx.fillStyle = outerTail;
  ctx.beginPath();
  ctx.moveTo(b.x - uy * r * 0.92, b.y + ux * r * 0.92);
  ctx.lineTo(b.x - ux * tailLen, b.y - uy * tailLen);
  ctx.lineTo(b.x + uy * r * 0.92, b.y - ux * r * 0.92);
  ctx.closePath();
  ctx.fill();

  const innerTail = ctx.createLinearGradient(
    b.x,
    b.y,
    b.x - ux * tailLen * 0.58,
    b.y - uy * tailLen * 0.58,
  );
  innerTail.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  innerTail.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = innerTail;
  ctx.beginPath();
  ctx.moveTo(b.x - uy * r * 0.36, b.y + ux * r * 0.36);
  ctx.lineTo(b.x - ux * tailLen * 0.58, b.y - uy * tailLen * 0.58);
  ctx.lineTo(b.x + uy * r * 0.36, b.y - ux * r * 0.36);
  ctx.closePath();
  ctx.fill();

  const headGlow = ctx.createRadialGradient(b.x, b.y, r * 0.2, b.x, b.y, r * 2.1);
  headGlow.addColorStop(0, '#ffffff');
  headGlow.addColorStop(0.38, withAlpha(coreColor, 0.92));
  headGlow.addColorStop(1, withAlpha(rimColor, 0));
  ctx.fillStyle = headGlow;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDamageCracks(
  ctx: CanvasRenderingContext2D,
  b: BodyEntity,
  r: number,
  damageRatio: number,
): void {
  if (damageRatio <= 0.18 || r < 14) return;
  const crackCount = damageRatio > 0.62 ? 3 : 2;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rotation);
  ctx.strokeStyle = b.nativeEpoch >= 6 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(15, 23, 42, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let index = 0; index < crackCount; index++) {
    const startAngle = (b.seed * 3.1 + index * 2.2) % (Math.PI * 2);
    const len = r * clamp(0.35 + damageRatio * 0.52, 0.35, 0.85);
    ctx.beginPath();
    ctx.moveTo(Math.cos(startAngle) * r * 0.15, Math.sin(startAngle) * r * 0.15);
    ctx.lineTo(
      Math.cos(startAngle + 0.22) * len * 0.55,
      Math.sin(startAngle + 0.22) * len * 0.55,
    );
    ctx.lineTo(Math.cos(startAngle - 0.12) * len, Math.sin(startAngle - 0.12) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBody(
  ctx: CanvasRenderingContext2D,
  b: BodyEntity,
  palette: PulseCanvasPalette,
  nowSec: number,
  elapsedRunning: number,
  effectiveDark: boolean,
  reducedEffects: boolean,
): void {
  const appearScale =
    b.appearTotal > 0 ? 1 - Math.max(0, b.appearLeft / b.appearTotal) * 0.7 : 1;
  const r = b.radius * appearScale;
  if (r <= 0.5) return;

  ctx.save();
  if (b.isFutureProjection) {
    ctx.globalAlpha = 0.76;
  }

  if (b.isComet) {
    drawCometBody(ctx, b, r, palette, effectiveDark, nowSec);
    ctx.restore();
    return;
  }

  if (b.emCharged) {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    const ringR = r + 6 + Math.sin(nowSec * 7 + b.id) * 1.8;
    ctx.strokeStyle = withAlpha(palette.diamond, 0.85);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
    ctx.stroke();
    if (!reducedEffects) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      const arcA = nowSec * 4.5 + b.id;
      ctx.beginPath();
      ctx.arc(b.x, b.y, ringR + 2, arcA, arcA + 1.1);
      ctx.stroke();
    }
    ctx.restore();
  } else if (b.gravityCharged) {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    const ringR = r + 6 + Math.cos(nowSec * 5.5 + b.id) * 2;
    ctx.strokeStyle = withAlpha(palette.chart2, 0.82);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(palette.chart2, 0.35);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, ringR + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (b.eventCore === 'cataclysm') {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = palette.chart5;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 7, nowSec * 2.4, nowSec * 2.4 + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 7, nowSec * 2.4 + Math.PI, nowSec * 2.4 + Math.PI * 1.3);
    ctx.stroke();
    ctx.restore();
  }

  if (b.affix === 'captured') {
    ctx.strokeStyle = palette.accentSoft;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (b.isFutureProjection) {
    drawPolygon(ctx, b.x, b.y, r, b.shapePoints, b.shapeRough, b.seed, b.rotation);
    ctx.fillStyle = withAlpha(palette.warning, 0.12);
    ctx.fill();
    ctx.strokeStyle = palette.warning;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const spriteAffix: BodyAffix | 'stream' =
      b.affix === 'rare_gold' || b.affix === 'rare_diamond'
        ? b.affix
        : b.isStreamMember
          ? 'stream'
          : '';
    const celestialSprite = sharedCelestialSpriteAtlas.getTargetSprite(
      b.nativeEpoch,
      b.seed,
      spriteAffix,
      effectiveDark,
    );
    if (celestialSprite) {
      const drawSize = r * 2 * celestialSprite.drawScale;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rotation);
      ctx.drawImage(celestialSprite.canvas, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      ctx.restore();
    } else {
      const targetMeta = EPOCH_TARGET_BY_EPOCH[b.nativeEpoch];
      drawPolygon(ctx, b.x, b.y, r, b.shapePoints, b.shapeRough, b.seed, b.rotation);
      ctx.fillStyle = targetMeta?.fillColor ?? '#94a3b8';
      ctx.fill();
    }

    if (b.hp < b.maxHp * 0.85 && b.maxHp > 0) {
      drawDamageCracks(ctx, b, r, 1 - b.hp / b.maxHp);
    }
  }

  if (b.hitFlashLeft > 0) {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = withAlpha('#ffffff', clamp(b.hitFlashLeft / 0.14, 0, 1) * 0.65);
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 1.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (b.isAnchorPart) {
    ctx.strokeStyle = palette.warning;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(b.x - r * 0.72, b.y - r * 0.72, r * 1.44, r * 1.44);
  }

  if (b.ionizedUntil > elapsedRunning) {
    ctx.strokeStyle = palette.diamond;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (b.scorchedUntil > elapsedRunning) {
    ctx.strokeStyle = palette.warning;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (b.hp < b.maxHp * 0.99 && b.maxHp > 0) {
    const ratio = clamp(b.hp / b.maxHp, 0, 1);
    const bw = Math.max(24, r * 1.35);
    const bx = b.x - bw * 0.5;
    const by = b.y + r + 8;
    ctx.fillStyle = 'rgba(10, 15, 28, 0.78)';
    ctx.fillRect(bx, by, bw, 4.5);
    ctx.fillStyle = palette.accentSoft;
    ctx.fillRect(bx, by, bw * ratio, 4.5);
  }

  if (b.isFutureProjection) {
    const label = `E${b.nativeEpoch}`;
    ctx.fillStyle = 'rgba(10, 15, 28, 0.82)';
    ctx.fillRect(b.x - 14, b.y - 8, 28, 16);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 11px "Noto Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, b.x, b.y + 4);
  } else if (b.estimatedHits >= 2 && r >= 18) {
    const label = `${b.estimatedHits}×`;
    ctx.fillStyle = 'rgba(10, 15, 28, 0.78)';
    ctx.fillRect(b.x - 13, b.y - 8, 26, 15);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10.5px "Noto Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, b.x, b.y + 3.5);
  }

  ctx.restore();
}

function resolveBurstColor(key: string, palette: PulseCanvasPalette, effectiveDark: boolean): string {
  switch (key) {
    case 'warning':
      return palette.warning;
    case 'danger':
      return palette.danger;
    case 'gold':
      return palette.gold;
    case 'diamond':
      return palette.diamond;
    case 'chart3':
      return palette.chart3;
    case 'muted':
      return palette.muted;
    case 'foreground':
      return effectiveDark ? '#f8fafc' : palette.foreground;
    default:
      return palette.accentSoft;
  }
}

export function renderSimulation(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sim: RunSimulation,
  palette: PulseCanvasPalette,
  settings: SingularitySettings,
): void {
  const nowSec = performance.now() * 0.001;
  const scale = computeCanvasScale(width, height);
  const isEventHorizon = sim.milestoneIndex >= 9;

  ctx.save();

  const shakePx =
    settings.screenShake && sim.shakeTrauma > 0
      ? sim.shakeTrauma * sim.shakeTrauma * 10
      : 0;
  const sxOff = shakePx > 0 ? (Math.random() - 0.5) * shakePx * 2 : 0;
  const syOff = shakePx > 0 ? (Math.random() - 0.5) * shakePx * 2 : 0;

  const effectiveDark = drawSpaceBackdrop(
    ctx,
    width,
    height,
    sim.camX,
    sim.camY,
    scale,
    palette,
    settings.reducedEffects,
    isEventHorizon,
    settings.darkArenaBackdrop,
    nowSec,
  );

  ctx.translate(width * 0.5 + sxOff, height * 0.5 + syOff);
  ctx.scale(scale, scale);
  ctx.translate(-sim.camX, -sim.camY);

  for (const st of sim.matterStreams) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(Math.atan2(st.dy, st.dx));
    const laneGrad = ctx.createLinearGradient(0, -st.width * 0.5, 0, st.width * 0.5);
    laneGrad.addColorStop(0, withAlpha(palette.accentSoft, 0));
    laneGrad.addColorStop(0.5, withAlpha(palette.accentSoft, effectiveDark ? 0.14 : 0.1));
    laneGrad.addColorStop(1, withAlpha(palette.accentSoft, 0));
    ctx.fillStyle = laneGrad;
    ctx.fillRect(-1100, -st.width * 0.5, 2200, st.width);
    ctx.strokeStyle = withAlpha(palette.accentSoft, 0.34);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -nowSec * 90;
    ctx.beginPath();
    ctx.moveTo(-1100, -st.width * 0.48);
    ctx.lineTo(1100, -st.width * 0.48);
    ctx.moveTo(-1100, st.width * 0.48);
    ctx.lineTo(1100, st.width * 0.48);
    ctx.stroke();
    ctx.restore();
  }

  for (const z of sim.radZones) {
    ctx.save();
    const radGrad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.radius);
    radGrad.addColorStop(0, withAlpha(palette.warning, 0.3));
    radGrad.addColorStop(0.7, withAlpha(palette.danger, 0.14));
    radGrad.addColorStop(1, withAlpha(palette.warning, 0.02));
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlpha(palette.warning, 0.65);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.radius, nowSec * 0.8, nowSec * 0.8 + Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const w of sim.gravityWaves) {
    const t = clamp(w.life / Math.max(0.01, w.maxLife), 0, 1);
    const waveColor = w.kind === 'induction' ? palette.diamond : palette.chart2;
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';

    const ringGrad = ctx.createRadialGradient(
      w.x,
      w.y,
      Math.max(4, w.radius * 0.68),
      w.x,
      w.y,
      w.radius + 10,
    );
    ringGrad.addColorStop(0, withAlpha(waveColor, 0));
    ringGrad.addColorStop(0.72, withAlpha(waveColor, t * 0.26));
    ringGrad.addColorStop(0.92, withAlpha('#ffffff', t * 0.42));
    ringGrad.addColorStop(1, withAlpha(waveColor, 0));
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius + 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = withAlpha(waveColor, t * 0.9);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = withAlpha('#ffffff', t * 0.5);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, Math.max(8, w.radius * 0.8), 0, Math.PI * 2);
    ctx.stroke();

    if (w.kind === 'induction') {
      ctx.strokeStyle = withAlpha(palette.diamond, t * 0.72);
      ctx.setLineDash([5, 10]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius + 7, nowSec * 3.5, nowSec * 3.5 + Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const e of sim.eruptions) {
    const t = clamp(e.life / Math.max(0.01, e.maxLife), 0, 1);
    const reach = Math.max(10, e.reach * e.frontFrac);
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    const eruptGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, reach);
    eruptGrad.addColorStop(0, withAlpha('#fffbeb', t * 0.85));
    eruptGrad.addColorStop(0.32, withAlpha('#fde047', t * 0.62));
    eruptGrad.addColorStop(0.7, withAlpha('#f97316', t * 0.42));
    eruptGrad.addColorStop(1, withAlpha('#dc2626', t * 0.14));
    ctx.fillStyle = eruptGrad;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, reach, e.angle - e.sectorRad * 0.5, e.angle + e.sectorRad * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = withAlpha('#fef08a', t * 0.88);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, reach, e.angle - e.sectorRad * 0.5, e.angle + e.sectorRad * 0.5);
    ctx.stroke();

    if (!settings.reducedEffects) {
      ctx.strokeStyle = withAlpha('#fff7ed', t * 0.58);
      ctx.lineWidth = 1.6;
      for (let rayIndex = -2; rayIndex <= 2; rayIndex++) {
        const ra = e.angle + rayIndex * e.sectorRad * 0.19;
        const jitter = Math.sin(nowSec * 18 + rayIndex * 3.1) * 12;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.quadraticCurveTo(
          e.x + Math.cos(ra) * reach * 0.5 - Math.sin(ra) * jitter,
          e.y + Math.sin(ra) * reach * 0.5 + Math.cos(ra) * jitter,
          e.x + Math.cos(ra) * reach * 0.96,
          e.y + Math.sin(ra) * reach * 0.96,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  for (const g of sim.gammaBursts) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(Math.atan2(g.dy, g.dx));
    if (g.warningLeft > 0) {
      const chargeProg = 1 - clamp(g.warningLeft / GAMMA_BURST_CONSTANTS.warningSec, 0, 1);
      ctx.fillStyle = withAlpha(palette.danger, 0.1 + Math.sin(nowSec * 18) * 0.05);
      ctx.fillRect(0, -g.halfWidth, 2400, g.halfWidth * 2);
      ctx.fillStyle = withAlpha('#fda4af', 0.24 * chargeProg);
      ctx.fillRect(0, -g.halfWidth * chargeProg, 2400, g.halfWidth * 2 * chargeProg);
      ctx.strokeStyle = withAlpha(palette.danger, 0.85);
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 8]);
      ctx.strokeRect(0, -g.halfWidth, 2400, g.halfWidth * 2);
    } else {
      if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
      const alpha = g.emissionLeft > 0 ? 0.85 : clamp(g.fadeLeft / 0.45, 0, 1) * 0.85;
      const beamLen = Math.max(48, g.frontDist);
      const beamGrad = ctx.createLinearGradient(0, -g.halfWidth, 0, g.halfWidth);
      beamGrad.addColorStop(0, withAlpha(palette.danger, 0));
      beamGrad.addColorStop(0.22, withAlpha(palette.danger, alpha * 0.58));
      beamGrad.addColorStop(0.5, withAlpha('#ffffff', alpha));
      beamGrad.addColorStop(0.78, withAlpha(palette.danger, alpha * 0.58));
      beamGrad.addColorStop(1, withAlpha(palette.danger, 0));
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, -g.halfWidth * 1.15, beamLen, g.halfWidth * 2.3);

      ctx.fillStyle = withAlpha('#ffffff', alpha);
      ctx.fillRect(0, -g.halfWidth * 0.24, beamLen, g.halfWidth * 0.48);
    }
    ctx.restore();
  }

  const byId = new Map<number, BodyEntity>();
  for (const b of sim.bodies) byId.set(b.id, b);
  for (const b of sim.bodies) {
    if (b.satelliteOf !== null) {
      const host = byId.get(b.satelliteOf);
      if (host) {
        ctx.save();
        ctx.strokeStyle = effectiveDark ? '#64748b' : palette.muted;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(host.x, host.y, b.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  for (const b of sim.bodies) {
    drawBody(
      ctx,
      b,
      palette,
      nowSec,
      sim.elapsedRunning,
      effectiveDark,
      settings.reducedEffects,
    );
  }

  for (const j of sim.pulsarJets) {
    const t = clamp(j.life / Math.max(0.01, j.maxLife), 0, 1);
    const endX = j.x + Math.cos(j.angle) * j.reach;
    const endY = j.y + Math.sin(j.angle) * j.reach;
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    const jetGrad = ctx.createLinearGradient(j.x, j.y, endX, endY);
    jetGrad.addColorStop(0, withAlpha('#ffffff', t));
    jetGrad.addColorStop(0.3, withAlpha(palette.chart5, t * 0.9));
    jetGrad.addColorStop(1, withAlpha(palette.chart2, t * 0.18));
    ctx.strokeStyle = jetGrad;
    ctx.lineCap = 'round';
    ctx.lineWidth = 14 * (0.65 + t * 0.35);
    ctx.beginPath();
    ctx.moveTo(j.x, j.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = withAlpha('#ffffff', t * 0.95);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(j.x, j.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of sim.pulsars) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.4, withAlpha(palette.chart5, 0.65));
    halo.addColorStop(1, withAlpha(palette.chart2, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(p.angle);
    ctx.strokeStyle = withAlpha('#f5d0fe', 0.72);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(0, 0, 26, 9, Math.PI * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const arc of sim.arcs) {
    const t = clamp(arc.life / Math.max(0.01, arc.maxLife), 0, 1);
    const dx = arc.x2 - arc.x1;
    const dy = arc.y2 - arc.y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const seed = Math.round(arc.x1 + arc.y1 + arc.x2 + Math.floor(nowSec * 36));
    const pts: Array<[number, number]> = [[arc.x1, arc.y1]];
    const segs = 6;
    for (let s = 1; s < segs; s++) {
      const frac = s / segs;
      const jitter = Math.sin(seed * 17.3 + s * 41.7) * 20;
      pts.push([arc.x1 + dx * frac + nx * jitter, arc.y1 + dy * frac + ny * jitter]);
    }
    pts.push([arc.x2, arc.y2]);

    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = withAlpha(palette.diamond, t * 0.58);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = withAlpha('#e0f2fe', t * 0.96);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (!settings.reducedEffects && pts.length > 3) {
      const branchStart = pts[2];
      const branchDir = Math.sin(seed * 9.1) >= 0 ? 1 : -1;
      const bx = branchStart[0] + dx * 0.16 + nx * 24 * branchDir;
      const by = branchStart[1] + dy * 0.16 + ny * 24 * branchDir;
      ctx.beginPath();
      ctx.moveTo(branchStart[0], branchStart[1]);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = withAlpha(palette.diamond, t * 0.72);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    const sparkGrad = ctx.createRadialGradient(arc.x2, arc.y2, 1, arc.x2, arc.y2, 11);
    sparkGrad.addColorStop(0, withAlpha('#ffffff', t));
    sparkGrad.addColorStop(0.5, withAlpha(palette.diamond, t * 0.72));
    sparkGrad.addColorStop(1, withAlpha(palette.diamond, 0));
    ctx.fillStyle = sparkGrad;
    ctx.beginPath();
    ctx.arc(arc.x2, arc.y2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const debris of sim.shatterShards) {
    const t = clamp(debris.life / Math.max(0.01, debris.maxLife), 0, 1);
    ctx.save();
    ctx.translate(debris.x, debris.y);
    ctx.rotate(debris.rotation);
    if (debris.isAdditive && effectiveDark) {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.globalAlpha = t * 0.92;
    ctx.beginPath();
    for (let i = 0; i < debris.vertices.length; i++) {
      const [vx, vy] = debris.vertices[i];
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = debris.fillColor;
    ctx.fill();
    ctx.strokeStyle = debris.edgeColor;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  if (sim.shards.length > 0) {
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    for (const s of sim.shards) {
      const ang = Math.atan2(s.vy, s.vx);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      ctx.fillStyle = palette.warning;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-5, 3.8);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5, -3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  for (const f of sim.fragments) {
    ctx.save();
    const fragColor =
      f.colorKind === 'gold'
        ? palette.gold
        : f.colorKind === 'diamond'
          ? palette.diamond
          : f.colorKind === 'stream'
            ? palette.chart3
            : palette.accentSoft;
    const baseAlpha = f.captured || f.magnetForced ? 0.96 : clamp(f.looseLeft * 0.55, 0.15, 0.95);
    ctx.globalAlpha = baseAlpha;
    if (effectiveDark && (f.captured || f.magnetForced || f.colorKind === 'gold' || f.colorKind === 'diamond')) {
      ctx.globalCompositeOperation = 'lighter';
    }

    const spd = Math.hypot(f.vx, f.vy);
    if ((f.captured || f.magnetForced) && spd > 110) {
      const ang = Math.atan2(f.vy, f.vx);
      const stretch = clamp(spd / 210, 1.4, 3.6);
      ctx.translate(f.x, f.y);
      ctx.rotate(ang);
      ctx.fillStyle = fragColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, f.size * stretch, f.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = baseAlpha * 0.75;
      ctx.beginPath();
      ctx.ellipse(f.size * 0.4, 0, f.size * stretch * 0.45, f.size * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = fragColor;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = baseAlpha * 0.65;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPlayerTrail(ctx, sim, palette, effectiveDark);

  for (const gr of sim.growthRipples) {
    const t = clamp(gr.life / Math.max(0.01, gr.maxLife), 0, 1);
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = gr.isBreakthrough ? palette.gold : palette.success;
    ctx.globalAlpha = t * 0.88;
    ctx.lineWidth = gr.isBreakthrough ? 4.5 : 2.8;
    ctx.beginPath();
    ctx.arc(gr.x, gr.y, gr.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = t * 0.45;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(gr.x, gr.y, Math.max(8, gr.radius * 0.84), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawPlayerForm(ctx, sim, palette, effectiveDark, settings.reducedEffects, nowSec);

  for (const fl of sim.impactFlashes) {
    const t = clamp(fl.life / Math.max(0.01, fl.maxLife), 0, 1);
    const color =
      fl.tone === 'crit'
        ? palette.warning
        : fl.tone === 'bounce'
          ? palette.muted
          : fl.tone === 'gold'
            ? palette.gold
            : fl.tone === 'diamond'
              ? palette.diamond
              : fl.tone === 'absorb'
                ? palette.chart2
                : palette.accentSoft;
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color;
    ctx.globalAlpha = t * 0.88;
    ctx.lineWidth = fl.tone === 'crit' || fl.tone === 'shatter' ? 3.2 : 2;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, fl.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of sim.burstParticles) {
    const t = clamp(pt.life / Math.max(0.01, pt.maxLife), 0, 1);
    ctx.save();
    if (effectiveDark) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = resolveBurstColor(pt.color, palette, effectiveDark);
    ctx.globalAlpha = t * 0.92;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.4 + t * 0.65), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const fn of sim.floatingNumbers) {
    ctx.save();
    ctx.globalAlpha = clamp(fn.life / Math.max(0.01, fn.maxLife), 0, 1);
    ctx.font = `${fn.isCrit ? 800 : 700} ${fn.fontSize}px "Noto Sans", sans-serif`;
    ctx.textAlign = 'center';
    const textColor =
      fn.color === 'warning'
        ? palette.warning
        : fn.color === 'accent'
          ? palette.accentSoft
          : fn.color === 'success'
            ? palette.success
            : fn.color === 'chart3'
              ? palette.chart3
              : fn.color === 'muted'
                ? palette.muted
                : effectiveDark
                  ? '#f8fafc'
                  : palette.foreground;
    ctx.strokeStyle = effectiveDark ? 'rgba(5, 8, 16, 0.88)' : 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.strokeText(fn.text, fn.x, fn.y);
    ctx.fillStyle = textColor;
    ctx.fillText(fn.text, fn.x, fn.y);
    ctx.restore();
  }

  ctx.restore();
}

export function renderIdlePreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  epochIndex: number,
  palette: PulseCanvasPalette,
  reducedEffects: boolean,
  nowSec: number,
  darkArenaBackdrop = false,
): void {
  const scale = computeCanvasScale(width, height);
  const isEventHorizon = epochIndex >= 9;
  const camX = Math.cos(nowSec * 0.14) * 110;
  const camY = Math.sin(nowSec * 0.11) * 70;

  ctx.save();
  const effectiveDark = drawSpaceBackdrop(
    ctx,
    width,
    height,
    camX,
    camY,
    scale,
    palette,
    reducedEffects,
    isEventHorizon,
    darkArenaBackdrop,
    nowSec,
  );

  ctx.translate(width * 0.5, height * 0.5);
  ctx.scale(scale, scale);

  const clampedEpoch = clamp(epochIndex, 0, 9);
  const targetMeta = EPOCH_TARGET_BY_EPOCH[clampedEpoch];
  if (!reducedEffects) {
    for (let i = 0; i < 7; i++) {
      const ang = nowSec * (0.12 + (i % 3) * 0.04) + (i * Math.PI * 2) / 7;
      const dist = 230 + (i % 2) * 125;
      const bx = Math.cos(ang) * dist;
      const by = Math.sin(ang) * dist * 0.7;
      const br = (targetMeta?.baseRadius ?? 22) * (0.85 + (i % 3) * 0.22);
      const celestialSprite = sharedCelestialSpriteAtlas.getTargetSprite(
        clampedEpoch,
        10 + i * 3,
        i === 5 && clampedEpoch >= 3 ? 'rare_gold' : '',
        effectiveDark,
      );
      ctx.save();
      ctx.globalAlpha = 0.56;
      ctx.translate(bx, by);
      ctx.rotate(ang * 0.7);
      if (celestialSprite) {
        const drawSize = br * 2 * celestialSprite.drawScale;
        ctx.drawImage(celestialSprite.canvas, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      }
      ctx.restore();
    }
  }

  const previewRadius = 42 + clampedEpoch * 4.5;
  ctx.save();
  ctx.globalAlpha = 0.85;
  drawCelestialPlayerCore(
    ctx,
    clampedEpoch,
    previewRadius,
    3,
    Math.sin(nowSec * 0.35) * 0.38,
    nowSec,
    palette,
    effectiveDark,
    reducedEffects,
  );
  ctx.restore();
  ctx.restore();
}
