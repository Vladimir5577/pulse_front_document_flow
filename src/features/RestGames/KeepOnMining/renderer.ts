import { ARTIFACT_BY_ID, ORE_BY_KIND } from './catalogData';
import {
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  MiningSessionSimulation,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './simulation';
import { sharedSpriteCache } from './spriteLoader';
import type { MiningAreaShape } from './types';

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
): void {
  ctx.save();
  ctx.translate(x, y);

  const strokeColor = isGolden
    ? '#facc15'
    : isEnergy
      ? '#4ade80'
      : isInflated
        ? '#38bdf8'
        : '#ffffff';
  const fillColor = isGolden
    ? 'rgba(250, 204, 21, 0.16)'
    : isEnergy
      ? 'rgba(74, 222, 128, 0.14)'
      : isInflated
        ? 'rgba(56, 189, 248, 0.16)'
        : 'rgba(255, 255, 255, 0.09)';

  ctx.beginPath();
  if (shape === 'square') {
    const half = radius * 1.04;
    drawRoundedRect(ctx, -half, -half, half * 2, half * 2, 14);
  } else if (shape === 'hexagon') {
    const r = radius * 1.1;
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i;
      const hx = Math.cos(a) * r;
      const hy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  } else {
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
  }

  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = isGolden ? 3.5 : 2.6;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = strokeColor;
  ctx.fill();

  ctx.restore();
}

export function renderMiningWorld(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  sim: MiningSessionSimulation,
): void {
  ctx.save();
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  const scaleX = canvasWidth / WORLD_WIDTH;
  const scaleY = canvasHeight / WORLD_HEIGHT;
  const scale = Math.min(scaleX, scaleY);
  const offsetX = (canvasWidth - WORLD_WIDTH * scale) / 2;
  const offsetY = (canvasHeight - WORLD_HEIGHT * scale) / 2;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  skyGrad.addColorStop(0, '#10212e');
  skyGrad.addColorStop(1, '#1a362b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const shakeX = sim.shakeMagnitude > 0 ? (Math.random() - 0.5) * sim.shakeMagnitude * 2 : 0;
  const shakeY = sim.shakeMagnitude > 0 ? (Math.random() - 0.5) * sim.shakeMagnitude * 2 : 0;

  ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
  ctx.scale(scale, scale);

  const bgImg = sharedSpriteCache.get('background_2');
  if (bgImg) {
    ctx.globalAlpha = 0.25;
    ctx.drawImage(bgImg, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.globalAlpha = 1;
  }

  const fieldW = FIELD_RIGHT - FIELD_LEFT;
  const fieldH = FIELD_BOTTOM - FIELD_TOP;

  ctx.save();
  drawRoundedRect(ctx, FIELD_LEFT - 18, FIELD_TOP - 16, fieldW + 36, fieldH + 40, 26);
  ctx.fillStyle = '#3b2b1f';
  ctx.fill();

  drawRoundedRect(ctx, FIELD_LEFT - 12, FIELD_TOP - 12, fieldW + 24, fieldH + 24, 22);
  const meadowGrad = ctx.createLinearGradient(0, FIELD_TOP, 0, FIELD_BOTTOM);
  meadowGrad.addColorStop(0, '#4f8f47');
  meadowGrad.addColorStop(0.5, '#427c3d');
  meadowGrad.addColorStop(1, '#346632');
  ctx.fillStyle = meadowGrad;
  ctx.fill();
  ctx.clip();

  const cols = 14;
  const rows = 9;
  const cellW = (fieldW + 24) / cols;
  const cellH = (fieldH + 24) / rows;
  const grassTile = sharedSpriteCache.get('fullgrass');

  for (let r = 0; r < rows; r += 1) {
    const waveLift =
      sim.phase === 'intro'
        ? Math.sin(Math.max(0, Math.min(1, sim.waveProgress * 1.4 - r * 0.06)) * Math.PI) * 14
        : 0;
    for (let c = 0; c < cols; c += 1) {
      const tx = FIELD_LEFT - 12 + c * cellW;
      const ty = FIELD_TOP - 12 + r * cellH - waveLift;
      if (grassTile) {
        ctx.globalAlpha = (r + c) % 2 === 0 ? 0.24 : 0.16;
        ctx.drawImage(grassTile, tx, ty, cellW + 2, cellH + 2);
      } else {
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
        ctx.fillRect(tx, ty, cellW, cellH);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  for (const flower of sim.flowers) {
    const fImg = sharedSpriteCache.get(flower.variant === 1 ? 'flower1' : 'flower2');
    if (fImg) {
      ctx.drawImage(fImg, flower.x - 16, flower.y - 12, 32, 24);
    }
  }

  if (sim.campfire) {
    const cf = sim.campfire;
    const pulse = 0.85 + 0.15 * Math.sin(performance.now() * 0.014);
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

  const sortedRocks = [...sim.rocks].sort((a, b) => a.y - b.y);
  for (const rock of sortedRocks) {
    if (rock.spawnAnim <= 0) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.scale(rock.flipped ? -rock.scaleX : rock.scaleX, rock.scaleY);

    const isBig = rock.tier === 'bigRock';
    const rw = isBig ? 270 : 62;
    const rh = isBig ? 256 : 50;

    ctx.fillStyle = 'rgba(10, 20, 12, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, rh * 0.38, rw * 0.44, rh * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rock.tier === 'bigRock') {
      const ratio = rock.hp / rock.maxHp;
      const key = ratio <= 0.34 ? 'bigrock_3' : ratio <= 0.67 ? 'bigrock_2' : 'bigrock_1';
      const img = sharedSpriteCache.get(key);
      if (img) {
        ctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
      }
    } else if (rock.tier === 'chest' || rock.tier === 'goldenChest') {
      if (rock.tier === 'goldenChest') {
        const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
        glow.addColorStop(0, 'rgba(250, 204, 21, 0.7)');
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
      }
      const key =
        rock.tier === 'goldenChest'
          ? rock.broken
            ? 'open_chest'
            : 'both_locked_chest'
          : rock.broken
            ? 'chest_opened'
            : 'chest_closed';
      const img = sharedSpriteCache.get(key);
      if (img) {
        ctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
      }
    } else if (rock.tier === 'full') {
      const oreDef = ORE_BY_KIND[rock.oreKind];
      const img = sharedSpriteCache.get(rock.broken ? oreDef.brokenSprite : oreDef.fullSprite);
      if (img) {
        ctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
      }
    } else {
      const baseImg = sharedSpriteCache.get(rock.broken ? 'rock_b2' : 'rock_v2');
      if (baseImg) {
        ctx.drawImage(baseImg, -rw / 2, -rh / 2, rw, rh);
      }
      if (rock.tier === 'chunk') {
        const chunkImg = sharedSpriteCache.get(ORE_BY_KIND[rock.oreKind].chunkSprite);
        if (chunkImg) {
          ctx.drawImage(chunkImg, -rw * 0.44, -rh * 0.44, rw * 0.88, rh * 0.88);
        }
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
      ctx.globalAlpha = Math.min(0.75, (rock.flashTimer / 0.16) * 0.7);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, rw * 0.42, rh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  for (const dyn of sim.dynamites) {
    ctx.save();
    ctx.translate(dyn.x, dyn.y);
    if (!dyn.exploded) {
      const pulse = 1 + 0.15 * Math.sin(performance.now() * 0.04);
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
    ctx.lineWidth = 3;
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
    const t = Math.min(1, swing.elapsed / swing.duration);
    const img = sharedSpriteCache.get(swing.spriteKey);
    if (!img) continue;
    ctx.save();
    ctx.translate(swing.x, swing.y);
    const dir = swing.side === 'left' ? 1 : -1;
    const swingAngle =
      t < 0.65
        ? -0.95 * dir + (t / 0.65) * 1.65 * dir
        : 0.7 * dir - ((t - 0.65) / 0.35) * 0.25 * dir;
    ctx.rotate(swingAngle);
    ctx.scale(swing.side === 'left' ? -swing.scale : swing.scale, swing.scale);
    ctx.globalAlpha = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.2) : 1;
    ctx.drawImage(img, -22, -32, 44, 52);
    ctx.restore();
  }

  for (const drop of sim.oreDrops) {
    const img = sharedSpriteCache.get(ORE_BY_KIND[drop.oreKind].oreSprite);
    const alpha = Math.max(0, 1 - Math.pow(drop.elapsed / drop.duration, 2));
    ctx.save();
    ctx.globalAlpha = alpha;
    if (img) {
      ctx.drawImage(img, drop.x - 13, drop.y - 11, 26, 22);
    }
    ctx.restore();
  }

  for (const p of sim.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }

  for (const circle of sim.flyingCircles) {
    drawMiningAreaShape(ctx, circle.x, circle.y, circle.radius, 'circle', false, true, false);
  }

  if (sim.phase === 'playing') {
    drawMiningAreaShape(
      ctx,
      sim.cursorX,
      sim.cursorY,
      sim.getCurrentMiningRadius(),
      sim.areaShape,
      sim.isGoldenCursor,
      sim.getHudSnapshot().isInflateActive,
      sim.getHudSnapshot().isEnergyActive,
    );
  }

  for (const ft of sim.floatingTexts) {
    const alpha = Math.max(0, 1 - Math.pow(ft.elapsed / ft.duration, 1.8));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.round(16 * ft.scale)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(10, 18, 28, 0.85)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();
}

export function renderMenuBackgroundPreview(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  clockSec: number,
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  grad.addColorStop(0, '#0c1c28');
  grad.addColorStop(0.55, '#193b2c');
  grad.addColorStop(1, '#10261d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const bg = sharedSpriteCache.get('background_2');
  if (bg) {
    ctx.globalAlpha = 0.22;
    ctx.drawImage(bg, 0, 0, canvasWidth, canvasHeight);
    ctx.globalAlpha = 1;
  }

  const samples = ['rock_gold', 'copper_lv3', 'iron_lv3', 'cobalt_lv3', 'ismium_lv3', 'iridium_lv3', 'painite_lv3'];
  for (let i = 0; i < 14; i += 1) {
    const key = samples[i % samples.length];
    const img = sharedSpriteCache.get(key);
    if (!img) continue;
    const x = ((i * 173 + clockSec * (12 + (i % 4) * 5)) % (canvasWidth + 140)) - 70;
    const y = ((i * 119) % Math.max(120, canvasHeight - 80)) + 40 + Math.sin(clockSec * 1.4 + i) * 10;
    ctx.globalAlpha = 0.22;
    ctx.drawImage(img, x, y, 64, 52);
  }
  ctx.restore();
}
