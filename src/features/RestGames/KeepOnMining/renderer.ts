import { ARTIFACT_BY_ID, ORE_BY_KIND } from './catalogData';
import {
  computeWorldViewportTransform,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  MiningSessionSimulation,
  TILE_ROW_COUNT,
  WORLD_WIDTH,
} from './simulation';
import { sharedSpriteCache } from './spriteLoader';
import type { MiningAreaShape } from './types';

let cachedMenuGridTile: HTMLCanvasElement | null = null;
let cachedMenuGridDpr = 0;

function getMenuDotGridPattern(
  ctx: CanvasRenderingContext2D,
  dpr: number,
): CanvasPattern | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const spacing = Math.max(14, Math.round(28 * dpr));
  if (!cachedMenuGridTile || cachedMenuGridDpr !== spacing) {
    const tile = document.createElement('canvas');
    tile.width = spacing;
    tile.height = spacing;
    const tileCtx = tile.getContext('2d');
    if (tileCtx) {
      const dotRadius = Math.max(0.75, 0.9 * dpr);
      tileCtx.fillStyle = 'rgba(255, 255, 255, 0.065)';
      tileCtx.beginPath();
      tileCtx.arc(spacing * 0.5, spacing * 0.5, dotRadius, 0, Math.PI * 2);
      tileCtx.fill();
    }
    cachedMenuGridTile = tile;
    cachedMenuGridDpr = spacing;
  }
  return ctx.createPattern(cachedMenuGridTile, 'repeat');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawMiningAreaShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  shape: MiningAreaShape,
  isGolden: boolean,
  isInflated: boolean,
  isEnergy: boolean,
  clockSec: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  const strokeColor = isGolden
    ? '#fbbf24'
    : isEnergy
      ? '#34d399'
      : isInflated
        ? '#60a5fa'
        : 'rgba(248, 250, 252, 0.92)';
  const fillColor = isGolden
    ? 'rgba(251, 191, 36, 0.14)'
    : isEnergy
      ? 'rgba(52, 211, 153, 0.12)'
      : isInflated
        ? 'rgba(96, 165, 250, 0.14)'
        : 'rgba(248, 250, 252, 0.06)';
  const haloStrokeColor = isGolden
    ? 'rgba(251, 191, 36, 0.24)'
    : isEnergy
      ? 'rgba(52, 211, 153, 0.22)'
      : isInflated
        ? 'rgba(96, 165, 250, 0.22)'
        : 'rgba(248, 250, 252, 0.16)';

  ctx.beginPath();
  if (shape === 'square') {
    const half = radius * 1.04;
    drawRoundedRect(ctx, -half, -half, half * 2, half * 2, 16);
  } else if (shape === 'hexagon') {
    const hexRadius = radius * 1.1;
    for (let vertexIndex = 0; vertexIndex < 6; vertexIndex += 1) {
      const angle = (Math.PI / 3) * vertexIndex;
      const hx = Math.cos(angle) * hexRadius;
      const hy = Math.sin(angle) * hexRadius;
      if (vertexIndex === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  } else {
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
  }

  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = isGolden ? 7.5 : 5.5;
  ctx.strokeStyle = haloStrokeColor;
  ctx.stroke();
  ctx.lineWidth = isGolden ? 2.6 : 2;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  if (shape === 'circle') {
    ctx.save();
    ctx.rotate(clockSec * 0.65);
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(8, radius - 5), 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = strokeColor;
  ctx.fill();

  ctx.restore();
}

function getRowWaveLift(elapsed: number): number {
  if (elapsed < 0 || elapsed >= 0.21) {
    return 0;
  }
  const half = 0.105;
  const ratio = elapsed <= half ? elapsed / half : 1 - (elapsed - half) / half;
  const smooth = ratio * ratio * (3 - 2 * ratio);
  return smooth * 26;
}

function computePickaxeSwingAngleRad(elapsed: number, side: 'left' | 'right'): number {
  const animTime = Math.max(0, elapsed - 0.02);
  let unityDeg: number;
  if (animTime <= 0.0667) {
    const t = animTime / 0.0667;
    const eased = 1 - Math.pow(1 - t, 2);
    unityDeg = side === 'right' ? 8 + (24.798 - 8) * eased : -8 + (-25 - -8) * eased;
  } else if (animTime <= 0.25) {
    const t = (animTime - 0.0667) / (0.25 - 0.0667);
    const eased = t * t * (2.2 - 1.2 * t);
    unityDeg =
      side === 'right'
        ? 24.798 + (-54.616 - 24.798) * eased
        : -25 + (55 - -25) * eased;
  } else {
    unityDeg = side === 'right' ? -54.616 : 55;
  }
  return (-unityDeg * Math.PI) / 180;
}

export function renderMiningWorld(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  sim: MiningSessionSimulation,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  const { scale, offsetX, offsetY } = computeWorldViewportTransform(canvasWidth, canvasHeight);
  const clockSec = performance.now() * 0.001;

  const backdrop = ctx.createRadialGradient(
    canvasWidth * 0.5,
    canvasHeight * 0.45,
    Math.min(canvasWidth, canvasHeight) * 0.1,
    canvasWidth * 0.5,
    canvasHeight * 0.5,
    Math.max(canvasWidth, canvasHeight) * 0.72,
  );
  backdrop.addColorStop(0, '#131722');
  backdrop.addColorStop(1, '#080a0f');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const shakeX = sim.shakeMagnitude > 0 ? (Math.random() - 0.5) * sim.shakeMagnitude * 2 : 0;
  const shakeY = sim.shakeMagnitude > 0 ? (Math.random() - 0.5) * sim.shakeMagnitude * 2 : 0;

  ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
  ctx.scale(scale, scale);

  const fieldW = FIELD_RIGHT - FIELD_LEFT;
  const fieldH = FIELD_BOTTOM - FIELD_TOP;

  ctx.save();
  drawRoundedRect(ctx, FIELD_LEFT - 24, FIELD_TOP - 6, fieldW + 48, fieldH + 46, 26);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fill();
  drawRoundedRect(ctx, FIELD_LEFT - 20, FIELD_TOP - 11, fieldW + 40, fieldH + 40, 24);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fill();
  drawRoundedRect(ctx, FIELD_LEFT - 18, FIELD_TOP - 16, fieldW + 36, fieldH + 38, 22);
  ctx.fillStyle = '#1b1d24';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.stroke();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, FIELD_LEFT - 10, FIELD_TOP - 10, fieldW + 20, fieldH + 20, 16);
  const dirtGrad = ctx.createLinearGradient(0, FIELD_TOP, 0, FIELD_BOTTOM);
  dirtGrad.addColorStop(0, '#3a2b1f');
  dirtGrad.addColorStop(1, '#261b14');
  ctx.fillStyle = dirtGrad;
  ctx.fill();
  ctx.clip();

  const cols = 16;
  const cellW = (fieldW + 20) / cols;
  const rowH = (fieldH + 20) / TILE_ROW_COUNT;
  const grassTile = sharedSpriteCache.get('fullgrass');

  for (let r = 0; r < TILE_ROW_COUNT; r += 1) {
    const waveLift = getRowWaveLift(sim.tileRowWaveElapsed[r] ?? -1);
    const rowY = FIELD_TOP - 10 + r * rowH - waveLift;

    const shade = r % 2 === 0 ? '#457c41' : '#3e733b';
    ctx.fillStyle = shade;
    ctx.fillRect(FIELD_LEFT - 10, rowY, fieldW + 20, rowH + 2);

    if (waveLift > 0.5) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(FIELD_LEFT - 10, rowY + rowH + 1, fieldW + 20, Math.min(8, waveLift * 0.4));
    }

    for (let c = 0; c < cols; c += 1) {
      const tx = FIELD_LEFT - 10 + c * cellW;
      if (grassTile) {
        ctx.globalAlpha = (r + c) % 2 === 0 ? 0.24 : 0.16;
        ctx.drawImage(grassTile, tx, rowY, cellW + 1.5, rowH + 2);
      } else if ((r + c) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fillRect(tx, rowY, cellW, rowH);
      }
    }
    ctx.globalAlpha = 1;
  }

  const vignette = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    (FIELD_TOP + FIELD_BOTTOM) * 0.5,
    fieldH * 0.35,
    WORLD_WIDTH * 0.5,
    (FIELD_TOP + FIELD_BOTTOM) * 0.5,
    fieldW * 0.68,
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(5, 10, 8, 0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(FIELD_LEFT - 10, FIELD_TOP - 10, fieldW + 20, fieldH + 20);
  ctx.restore();

  for (const flower of sim.flowers) {
    const fImg = sharedSpriteCache.get(flower.variant === 1 ? 'flower1' : 'flower2');
    if (fImg) {
      ctx.drawImage(fImg, flower.x - 16, flower.y - 12, 32, 24);
    }
  }

  if (sim.campfire) {
    const cf = sim.campfire;
    const pulse = 0.85 + 0.15 * Math.sin(clockSec * 14);
    const fireGlow = ctx.createRadialGradient(cf.x, cf.y, 10, cf.x, cf.y, cf.radius * pulse);
    fireGlow.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
    fireGlow.addColorStop(0.6, 'rgba(239, 68, 68, 0.22)');
    fireGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = fireGlow;
    ctx.beginPath();
    ctx.arc(cf.x, cf.y, cf.radius * pulse, 0, Math.PI * 2);
    ctx.fill();

    const cfImg = sharedSpriteCache.get('bonfire');
    if (cfImg) {
      ctx.drawImage(cfImg, cf.x - 32, cf.y - 26, 64, 52);
    }
  }

  for (const rock of sim.rocks) {
    if (rock.spawnDelay > 0 || rock.spawnAnim <= 0) {
      continue;
    }
    const rowLift = getRowWaveLift(sim.tileRowWaveElapsed[rock.rowIndex] ?? -1);
    ctx.save();
    ctx.translate(rock.x, rock.y - rowLift);
    ctx.scale(rock.flipped ? -rock.scaleX : rock.scaleX, rock.scaleY);

    const isBig = rock.tier === 'bigRock';
    const rw = isBig ? 296 : 64;
    const rh = isBig ? 256 : 51;

    ctx.fillStyle = 'rgba(7, 14, 10, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, rh * 0.38, rw * 0.44, rh * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    let primaryKey = 'rock_v2';
    let chunkKey: string | null = null;

    if (rock.tier === 'bigRock') {
      const ratio = rock.hp / rock.maxHp;
      primaryKey = ratio <= 0.34 ? 'bigrock_3' : ratio <= 0.67 ? 'bigrock_2' : 'bigrock_1';
    } else if (rock.tier === 'chest' || rock.tier === 'goldenChest') {
      if (rock.tier === 'goldenChest') {
        const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
        glow.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
      }
      primaryKey =
        rock.tier === 'goldenChest'
          ? rock.broken
            ? 'open_chest'
            : 'both_locked_chest'
          : rock.broken
            ? 'chest_opened'
            : 'chest_closed';
    } else if (rock.tier === 'full') {
      const oreDef = ORE_BY_KIND[rock.oreKind];
      primaryKey = rock.broken ? oreDef.brokenSprite : oreDef.fullSprite;
    } else {
      primaryKey = rock.broken ? 'rock_b2' : 'rock_v2';
      if (rock.tier === 'chunk') {
        chunkKey = ORE_BY_KIND[rock.oreKind].chunkSprite;
      }
    }

    const primaryImg = sharedSpriteCache.get(primaryKey);
    if (primaryImg) {
      ctx.drawImage(primaryImg, -rw / 2, -rh / 2, rw, rh);
    }

    if (chunkKey) {
      const chunkImg = sharedSpriteCache.get(chunkKey);
      if (chunkImg) {
        const cw = rw * 0.86 * (chunkImg.naturalWidth / 192);
        const ch = rh * 0.86 * (chunkImg.naturalHeight / 151);
        ctx.drawImage(chunkImg, -cw * 0.5, -ch * 0.5, cw, ch);
      }
    }

    if (rock.artifactId) {
      const art = ARTIFACT_BY_ID[rock.artifactId];
      const artGlow = ctx.createRadialGradient(0, -14, 4, 0, -14, 34);
      artGlow.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
      artGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = artGlow;
      ctx.beginPath();
      ctx.arc(0, -14, 34, 0, Math.PI * 2);
      ctx.fill();
      const artImg = sharedSpriteCache.get(art.stuckSprite) ?? sharedSpriteCache.get(art.iconSprite);
      if (artImg) {
        ctx.drawImage(artImg, -19, -34, 38, 38);
      }
    }

    if (rock.flashTimer > 0) {
      const flashAlpha = Math.min(0.88, (rock.flashTimer / 0.2) * 0.85);
      const whiteSilhouette = sharedSpriteCache.getCombinedRockSilhouette(primaryKey, chunkKey);
      if (whiteSilhouette) {
        ctx.globalAlpha = flashAlpha;
        if (chunkKey && primaryImg && whiteSilhouette.width > primaryImg.naturalWidth) {
          const ratioW = whiteSilhouette.width / primaryImg.naturalWidth;
          const ratioH = whiteSilhouette.height / primaryImg.naturalHeight;
          ctx.drawImage(
            whiteSilhouette,
            (-rw * ratioW) / 2,
            (-rh * ratioH) / 2,
            rw * ratioW,
            rh * ratioH,
          );
        } else {
          ctx.drawImage(whiteSilhouette, -rw / 2, -rh / 2, rw, rh);
        }
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore();
  }

  for (const dyn of sim.dynamites) {
    ctx.save();
    ctx.translate(dyn.x, dyn.y);
    if (!dyn.exploded) {
      const pulse = 1 + 0.14 * Math.sin(clockSec * 40);
      ctx.scale(pulse, pulse);
      const dynImg = sharedSpriteCache.get('dynamite');
      if (dynImg) {
        ctx.drawImage(dynImg, -18, -22, 36, 44);
      }
    } else {
      const t = dyn.explodeElapsed / dyn.explodeDuration;
      const alpha = Math.max(0, 1 - t);
      const scaleExp = 0.65 + t * 0.8;
      ctx.globalAlpha = alpha;
      const expImg = sharedSpriteCache.get(t < 0.4 ? 'explosion_normal_01' : 'explosion_normal_02');
      const d = dyn.radius * 2 * scaleExp;
      if (expImg) {
        ctx.drawImage(expImg, -d / 2, -d / 2, d, d);
      } else {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, 0, d / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  for (const beam of sim.beams) {
    const t = beam.elapsed / beam.duration;
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.globalAlpha = alpha;
    const beamImg = sharedSpriteCache.get(beam.variant === 'sec' ? 'bluelazer' : 'lazerorange');
    const w = beam.radius * 1.45;
    if (beamImg) {
      ctx.drawImage(beamImg, beam.x - w / 2, 0, w, beam.y + 32);
    } else {
      ctx.fillStyle = beam.variant === 'sec' ? '#38bdf8' : '#fb923c';
      ctx.fillRect(beam.x - w * 0.25, 0, w * 0.5, beam.y + 20);
    }
    ctx.beginPath();
    ctx.arc(beam.x, beam.y, beam.radius * (0.5 + t * 0.5), 0, Math.PI * 2);
    ctx.strokeStyle = beam.variant === 'sec' ? '#7dd3fc' : '#fdba74';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  for (const spark of sim.sparks) {
    const t = spark.elapsed / spark.duration;
    ctx.save();
    ctx.translate(spark.x, spark.y);
    ctx.rotate(spark.angle);
    ctx.globalAlpha = Math.max(0, 1 - t);
    const spImg = sharedSpriteCache.get(
      t < 0.33 ? 'electricity_cycle_5_01' : t < 0.66 ? 'electricity_cycle_5_02' : 'electricity_cycle_5_04',
    );
    if (spImg) {
      ctx.drawImage(spImg, -30, -30, 60, 60);
    }
    ctx.restore();
  }

  for (const ball of sim.plasmaBalls) {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    const frame = Math.floor(ball.elapsed * 12) % 3;
    const sprite =
      frame === 0
        ? 'magic_sphere_normal_02'
        : frame === 1
          ? 'magic_sphere_normal_04'
          : 'magic_sphere_normal_06';
    const fade = ball.duration - ball.elapsed < 0.25 ? (ball.duration - ball.elapsed) / 0.25 : 1;
    ctx.globalAlpha = Math.max(0.1, fade);
    const img = sharedSpriteCache.get(sprite);
    const d = ball.radius * 2.1;
    if (img) {
      ctx.drawImage(img, -d / 2, -d / 2, d, d);
    } else {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const swing of sim.swings) {
    const img = sharedSpriteCache.get(swing.spriteKey);
    if (!img) {
      continue;
    }
    const appearScale = Math.min(1, 0.55 + (swing.elapsed / 0.045) * 0.45);
    const fadeAlpha =
      swing.elapsed > swing.hitTime
        ? Math.max(0, 1 - (swing.elapsed - swing.hitTime) / Math.max(0.01, swing.duration - swing.hitTime))
        : 1;
    const angle = computePickaxeSwingAngleRad(swing.elapsed, swing.side);

    ctx.save();
    ctx.translate(swing.x, swing.y);
    ctx.globalAlpha = fadeAlpha;

    if (swing.elapsed > 0.13 && swing.elapsed < swing.hitTime + 0.02) {
      ctx.save();
      ctx.beginPath();
      const arcR = 38 * swing.scale;
      if (swing.side === 'right') {
        ctx.arc(0, 0, arcR, -Math.PI * 0.72, angle - Math.PI * 0.5, false);
      } else {
        ctx.arc(0, 0, arcR, -Math.PI * 0.28, angle - Math.PI * 0.5, true);
      }
      ctx.strokeStyle = swing.isHammer
        ? 'rgba(251, 191, 36, 0.42)'
        : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 4.5 * swing.scale;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    const swingScale = swing.scale * appearScale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2, 6, 13 * swingScale, 5 * swingScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);
    if (swing.isHammer) {
      ctx.scale(swing.side === 'right' ? -swingScale : swingScale, swingScale);
      ctx.rotate(0.666);
      ctx.drawImage(img, -39.8, -44.7, 48.5, 52);
    } else {
      ctx.scale(swingScale, swingScale);
      ctx.drawImage(img, -22, -46, 44, 52);
    }
    ctx.restore();
  }

  for (const p of sim.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    if (p.kind === 'ring') {
      const progress = p.elapsed / p.duration;
      const radius = 8 + p.size * progress;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, 3 * (1 - progress));
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
    } else {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size * 0.55, -p.size * 0.4);
      ctx.lineTo(p.size * 0.45, -p.size * 0.5);
      ctx.lineTo(p.size * 0.55, p.size * 0.35);
      ctx.lineTo(-p.size * 0.25, p.size * 0.52);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  for (const circle of sim.flyingCircles) {
    drawMiningAreaShape(ctx, circle.x, circle.y, circle.radius, 'circle', false, true, false, clockSec);
  }

  if (sim.phase === 'playing') {
    drawMiningAreaShape(
      ctx,
      sim.cursorX,
      sim.cursorY,
      sim.getCurrentMiningRadius(),
      sim.areaShape,
      sim.isGoldenCursor,
      sim.isInflateActive(),
      sim.isEnergyActive(),
      clockSec,
    );
  }

  const useDropGlow = sim.oreDrops.length <= 64;
  for (const drop of sim.oreDrops) {
    if (drop.stage === 'delay' || drop.currentScale <= 0.01) {
      continue;
    }
    const oreDef = ORE_BY_KIND[drop.oreKind];
    const img = sharedSpriteCache.get(oreDef.oreSprite);
    if (!img) {
      continue;
    }
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.scale(drop.currentScale, drop.currentScale);
    if (drop.stage !== 'fly') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 10, 11, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (useDropGlow) {
      ctx.globalAlpha = drop.stage === 'fly' ? 0.22 : 0.16;
      ctx.fillStyle = oreDef.glowColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.rotate(drop.stage === 'fly' ? drop.rotation * 0.3 : drop.rotation);
    ctx.drawImage(img, -14, -12, 28, 24);
    ctx.restore();
  }

  for (const floatingText of sim.floatingTexts) {
    const alpha = Math.max(0, 1 - Math.pow(floatingText.elapsed / floatingText.duration, 1.8));
    const fontSize = Math.round(15 * floatingText.scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(9, 11, 15, 0.88)';
    ctx.strokeText(floatingText.text, floatingText.x, floatingText.y);
    ctx.fillStyle = floatingText.color;
    ctx.fillText(floatingText.text, floatingText.x, floatingText.y);
    ctx.restore();
  }

  ctx.restore();
}

export function renderMenuBackgroundPreview(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  clockSec: number,
  dpr = 1,
): void {
  const safeDpr = Math.max(1, dpr);
  const cssWidth = canvasWidth / safeDpr;
  const cssHeight = canvasHeight / safeDpr;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const grad = ctx.createRadialGradient(
    canvasWidth * 0.5,
    canvasHeight * 0.35,
    40 * safeDpr,
    canvasWidth * 0.5,
    canvasHeight * 0.5,
    Math.max(canvasWidth, canvasHeight) * 0.78,
  );
  grad.addColorStop(0, '#131722');
  grad.addColorStop(0.55, '#0c0f16');
  grad.addColorStop(1, '#07090d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const dotPattern = getMenuDotGridPattern(ctx, safeDpr);
  if (dotPattern) {
    ctx.fillStyle = dotPattern;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  ctx.scale(safeDpr, safeDpr);

  const samples = ['rock_gold', 'copper_lv3', 'iron_lv3', 'cobalt_lv3', 'ismium_lv3', 'iridium_lv3', 'painite_lv3'];
  for (let i = 0; i < 10; i += 1) {
    const key = samples[i % samples.length];
    const img = sharedSpriteCache.get(key);
    if (!img) {
      continue;
    }
    const x = ((i * 211 + clockSec * (8 + (i % 3) * 4)) % (cssWidth + 140)) - 70;
    const y =
      ((i * 137) % Math.max(120, cssHeight - 100)) +
      50 +
      Math.sin(clockSec * 1.1 + i) * 8;
    const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1.25;
    const drawH = 48;
    const drawW = Math.round(drawH * aspect);
    ctx.globalAlpha = 0.14;
    ctx.drawImage(img, x, y, drawW, drawH);
  }
  ctx.restore();
}
