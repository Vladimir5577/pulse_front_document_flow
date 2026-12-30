import type { WormsAssetBundle } from './assets';
import { getTeamPalette } from './characters';
import { getDonbassMapSpec } from './maps';
import type { WormsSimulation } from './simulation';
import {
  FIGHTER_RADIUS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type DonbassMapSpec,
  type FighterUnit,
  type Projectile,
  type WeaponId,
} from './types';
import { WEAPON_MAP } from './weapons';

export interface CameraViewportState {
  centerX: number;
  centerY: number;
  zoom: number;
}

export function renderDonbassWormsFrame(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  simulation: WormsSimulation,
  assets: WormsAssetBundle,
  camera: CameraViewportState,
  hoverWorldPoint: { x: number; y: number } | null,
): void {
  const mapSpec = getDonbassMapSpec(simulation.config.mapId);
  const waterY = simulation.getWaterY();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const skyGradient = ctx.createLinearGradient(0, 0, 0, viewportHeight);
  skyGradient.addColorStop(0, mapSpec.skyTopColor);
  skyGradient.addColorStop(1, mapSpec.skyBottomColor);
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);

  if (assets.background && assets.background.complete && assets.background.naturalWidth > 0) {
    const bgAspect = assets.background.naturalWidth / assets.background.naturalHeight;
    const viewAspect = viewportWidth / Math.max(1, viewportHeight);
    let drawW = viewportWidth * 1.1;
    let drawH = drawW / bgAspect;
    if (viewAspect < bgAspect) {
      drawH = viewportHeight * 1.1;
      drawW = drawH * bgAspect;
    }
    const parallaxX = ((camera.centerX / WORLD_WIDTH) - 0.5) * (drawW - viewportWidth) * 0.45;
    const parallaxY = ((camera.centerY / WORLD_HEIGHT) - 0.5) * (drawH - viewportHeight) * 0.25;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      assets.background,
      (viewportWidth - drawW) / 2 - parallaxX,
      (viewportHeight - drawH) / 2 - parallaxY,
      drawW,
      drawH,
    );
    ctx.imageSmoothingEnabled = false;
  }

  drawAmbientMapParticles(
    ctx,
    viewportWidth,
    viewportHeight,
    simulation.elapsedSec,
    simulation.wind,
    camera,
    mapSpec.ambientParticleKind,
  );

  const shakeX = simulation.screenShake > 0.2
    ? (Math.sin(simulation.elapsedSec * 67) * simulation.screenShake)
    : 0;
  const shakeY = simulation.screenShake > 0.2
    ? (Math.cos(simulation.elapsedSec * 53) * simulation.screenShake * 0.7)
    : 0;

  ctx.translate(viewportWidth / 2 + shakeX, viewportHeight / 2 + shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.centerX, -camera.centerY);

  drawBackWater(ctx, waterY, simulation.elapsedSec, mapSpec.waterDeepColor, mapSpec.waterTopColor);

  const terrainCanvas = simulation.terrain.getCanvas();
  if (terrainCanvas) {
    ctx.drawImage(terrainCanvas, 0, 0);
  }

  drawGravestones(ctx, simulation, assets);
  drawBarrels(ctx, simulation, assets);
  drawMines(ctx, simulation, assets);
  drawCrates(ctx, simulation, assets);
  drawRope(ctx, simulation);
  drawFighters(ctx, simulation, assets);
  drawProjectiles(ctx, simulation);
  drawParticles(ctx, simulation);
  drawAimAndTargeting(ctx, simulation, hoverWorldPoint);
  drawFloatingTexts(ctx, simulation);
  drawSpeechBubbles(ctx, simulation);
  drawFrontWater(ctx, waterY, simulation.elapsedSec, mapSpec.waterTopColor, mapSpec.waterDeepColor, mapSpec.foamColor);

  ctx.restore();

  if (simulation.bannerText && simulation.bannerTimerSec > 0) {
    drawTopBanner(ctx, viewportWidth, simulation.bannerText, Math.min(1, simulation.bannerTimerSec * 2));
  }
}

export function screenToWorldPoint(
  screenX: number,
  screenY: number,
  viewportWidth: number,
  viewportHeight: number,
  camera: CameraViewportState,
): { x: number; y: number } {
  return {
    x: (screenX - viewportWidth / 2) / camera.zoom + camera.centerX,
    y: (screenY - viewportHeight / 2) / camera.zoom + camera.centerY,
  };
}

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function drawAmbientMapParticles(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  elapsedSec: number,
  windRatio: number,
  camera: CameraViewportState,
  ambientParticleKind: DonbassMapSpec['ambientParticleKind'],
): void {
  if (isReducedMotionPreferred()) {
    return;
  }
  const particleCount = 22;
  const spanWidth = Math.max(320, viewportWidth + 120);
  const spanHeight = Math.max(240, viewportHeight + 120);
  const cameraShiftX = camera.centerX * 0.22;
  const cameraShiftY = camera.centerY * 0.14;

  ctx.save();
  for (let index = 0; index < particleCount; index += 1) {
    const seedPhase = index * 137.508;
    const baseSpeedX = windRatio * 24;
    let driftX = baseSpeedX;
    let driftY = 14;
    let primaryColor = '#cbd5e1';
    let particleSize = 2.4;
    let baseAlpha = 0.24;

    if (ambientParticleKind === 'sparks') {
      driftX += Math.sin(elapsedSec * 1.4 + index) * 16;
      driftY = -28 - (index % 4) * 6;
      primaryColor = index % 2 === 0 ? '#fb923c' : '#fde047';
      particleSize = 2 + (index % 3) * 0.7;
      baseAlpha = 0.28;
    } else if (ambientParticleKind === 'petals') {
      driftX += 15 + Math.sin(elapsedSec * 1.1 + index) * 12;
      driftY = 18 + (index % 3) * 5;
      primaryColor = index % 2 === 0 ? '#fda4af' : '#fb7185';
      particleSize = 3.2;
      baseAlpha = 0.25;
    } else if (ambientParticleKind === 'ash') {
      driftX += Math.cos(elapsedSec * 0.8 + index) * 9;
      driftY = 16 + (index % 4) * 4;
      primaryColor = index % 2 === 0 ? '#cbd5e1' : '#94a3b8';
      particleSize = 2.2;
      baseAlpha = 0.22;
    } else if (ambientParticleKind === 'spray') {
      driftX += 34 + (index % 3) * 9;
      driftY = -6 + Math.sin(elapsedSec * 1.8 + index) * 8;
      primaryColor = index % 2 === 0 ? '#bae6fd' : '#e0f2fe';
      particleSize = 2.3;
      baseAlpha = 0.24;
    } else if (ambientParticleKind === 'dust') {
      driftX += 22 + (index % 4) * 6;
      driftY = 7 + Math.cos(elapsedSec * 0.9 + index) * 5;
      primaryColor = index % 2 === 0 ? '#fcd34d' : '#d6d3d1';
      particleSize = 2.1;
      baseAlpha = 0.2;
    } else {
      driftX = Math.sin(elapsedSec * 0.35 + index) * 6;
      driftY = Math.cos(elapsedSec * 0.3 + index) * 5;
      primaryColor = index % 2 === 0 ? '#38bdf8' : '#fde047';
      particleSize = 3 + (index % 3);
      baseAlpha = 0.16;
    }

    const wrappedX =
      ((((seedPhase * 19.7 + elapsedSec * driftX - cameraShiftX) % spanWidth) + spanWidth) % spanWidth) - 60;
    const wrappedY =
      ((((seedPhase * 11.3 + elapsedSec * driftY - cameraShiftY) % spanHeight) + spanHeight) % spanHeight) - 60;
    const pulse = 0.65 + 0.35 * Math.sin(elapsedSec * 2.3 + index * 1.7);

    ctx.globalAlpha = baseAlpha * pulse;
    ctx.fillStyle = primaryColor;
    if (ambientParticleKind === 'lights' || ambientParticleKind === 'petals') {
      ctx.beginPath();
      ctx.arc(wrappedX, wrappedY, particleSize * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(Math.round(wrappedX), Math.round(wrappedY), Math.round(particleSize), Math.round(particleSize));
    }
  }
  ctx.restore();
}

function drawBackWater(
  ctx: CanvasRenderingContext2D,
  waterY: number,
  elapsedSec: number,
  deepColor: string,
  topColor: string,
): void {
  ctx.save();
  ctx.fillStyle = deepColor;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(-1200, WORLD_HEIGHT + 300);
  for (let x = -1200; x <= WORLD_WIDTH + 1200; x += 48) {
    const waveY = waterY - 5 + Math.sin(x * 0.018 + elapsedSec * 2.1) * 4;
    ctx.lineTo(x, waveY);
  }
  ctx.lineTo(WORLD_WIDTH + 1200, WORLD_HEIGHT + 300);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = topColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawFrontWater(
  ctx: CanvasRenderingContext2D,
  waterY: number,
  elapsedSec: number,
  topColor: string,
  deepColor: string,
  foamColor: string,
): void {
  ctx.save();
  const gradient = ctx.createLinearGradient(0, waterY, 0, WORLD_HEIGHT + 240);
  gradient.addColorStop(0, topColor);
  gradient.addColorStop(0.5, deepColor);
  gradient.addColorStop(1, '#020617');
  ctx.globalAlpha = 0.68;
  ctx.fillStyle = gradient;

  ctx.beginPath();
  ctx.moveTo(-1200, WORLD_HEIGHT + 300);
  for (let x = -1200; x <= WORLD_WIDTH + 1200; x += 36) {
    const waveY = waterY + Math.sin(x * 0.025 - elapsedSec * 3.1) * 4.5 + Math.cos(x * 0.01 + elapsedSec * 1.6) * 2.5;
    ctx.lineTo(x, waveY);
  }
  ctx.lineTo(WORLD_WIDTH + 1200, WORLD_HEIGHT + 300);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = foamColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawGravestones(
  ctx: CanvasRenderingContext2D,
  simulation: WormsSimulation,
  assets: WormsAssetBundle,
): void {
  for (const stone of simulation.gravestones) {
    if (assets.gravestone && assets.gravestone.complete && assets.gravestone.naturalWidth > 0) {
      ctx.drawImage(assets.gravestone, Math.round(stone.x - 16), Math.round(stone.y - 22), 32, 36);
    } else {
      ctx.fillStyle = '#475569';
      ctx.fillRect(stone.x - 9, stone.y - 12, 18, 22);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(stone.x - 6, stone.y - 9, 12, 8);
    }
  }
}

function drawBarrels(
  ctx: CanvasRenderingContext2D,
  simulation: WormsSimulation,
  assets: WormsAssetBundle,
): void {
  for (const barrel of simulation.barrels) {
    if (assets.barrel && assets.barrel.complete && assets.barrel.naturalWidth > 0) {
      ctx.drawImage(assets.barrel, Math.round(barrel.x - 14), Math.round(barrel.y - 18), 28, 32);
    } else {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(barrel.x - 9, barrel.y - 12, 18, 24);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(barrel.x - 4, barrel.y - 3, 8, 6);
    }
  }
}

function drawMines(
  ctx: CanvasRenderingContext2D,
  simulation: WormsSimulation,
  assets: WormsAssetBundle,
): void {
  const blinkOn = Math.floor(simulation.elapsedSec * 10) % 2 === 0;
  for (const mine of simulation.mines) {
    if (assets.mine && assets.mine.complete && assets.mine.naturalWidth > 0) {
      ctx.drawImage(assets.mine, Math.round(mine.x - 11), Math.round(mine.y - 11), 22, 22);
    } else {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(mine.x, mine.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (mine.isTriggered || blinkOn) {
      ctx.fillStyle = mine.isTriggered ? '#ef4444' : '#f97316';
      ctx.beginPath();
      ctx.arc(mine.x, mine.y - 4, mine.isTriggered ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (mine.isTriggered) {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(Math.max(0.1, mine.fuseSec).toFixed(1), mine.x, mine.y - 14);
    }
  }
}

function drawCrates(
  ctx: CanvasRenderingContext2D,
  simulation: WormsSimulation,
  assets: WormsAssetBundle,
): void {
  for (const crate of simulation.crates) {
    if (!crate.isGrounded) {
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(crate.x - 12, crate.y - 24);
      ctx.lineTo(crate.x - 6, crate.y - 8);
      ctx.moveTo(crate.x + 12, crate.y - 24);
      ctx.lineTo(crate.x + 6, crate.y - 8);
      ctx.stroke();
      ctx.fillStyle = crate.kind === 'medkit' ? '#f8fafc' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(crate.x, crate.y - 24, 15, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    }

    const sprite = crate.kind === 'medkit' ? assets.crateMedkit : assets.crateWeapon;
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.drawImage(sprite, Math.round(crate.x - 14), Math.round(crate.y - 16), 28, 28);
    } else {
      ctx.fillStyle = crate.kind === 'medkit' ? '#f8fafc' : '#b45309';
      ctx.fillRect(crate.x - 11, crate.y - 11, 22, 22);
      ctx.fillStyle = crate.kind === 'medkit' ? '#ef4444' : '#facc15';
      ctx.fillRect(crate.x - 2, crate.y - 7, 4, 14);
      ctx.fillRect(crate.x - 7, crate.y - 2, 14, 4);
    }
  }
}

function drawRope(ctx: CanvasRenderingContext2D, simulation: WormsSimulation): void {
  if (!simulation.rope.isAttached) {
    return;
  }
  const unit = simulation.fighters.find((candidate) => candidate.id === simulation.rope.unitId && candidate.isAlive);
  if (!unit) {
    return;
  }
  ctx.save();
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(unit.x, unit.y - 4);
  ctx.lineTo(simulation.rope.anchorX, simulation.rope.anchorY);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(simulation.rope.anchorX, simulation.rope.anchorY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFighters(
  ctx: CanvasRenderingContext2D,
  simulation: WormsSimulation,
  assets: WormsAssetBundle,
): void {
  const activeUnit = simulation.getActiveUnit();

  for (const unit of simulation.fighters) {
    if (!unit.isAlive) {
      continue;
    }
    const isActive = activeUnit?.id === unit.id;
    const palette = getTeamPalette(unit.teamIndex);
    const sprite = assets.characters[unit.classId];
    const bobOffset = unit.isGrounded && Math.abs(unit.vx) < 2 ? Math.sin(unit.walkCycle) * 2 : 0;

    ctx.save();
    ctx.translate(Math.round(unit.x), Math.round(unit.y + bobOffset));

    if (isActive && simulation.jetpack.isActive && simulation.jetpack.unitId === unit.id) {
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(unit.facing === 1 ? -14 : 6, -12, 8, 18);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(unit.facing === 1 ? -13 : 7, -10, 6, 4);
    }

    ctx.save();
    ctx.scale(unit.facing, 1);
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.drawImage(sprite, -20, -28, 40, 42);
    } else {
      ctx.fillStyle = palette.primaryColor;
      ctx.beginPath();
      ctx.arc(0, -4, FIGHTER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, -10, 5, 5);
    }

    if (unit.hurtFlashSec > 0) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.52)';
      ctx.beginPath();
      ctx.arc(0, -5, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (isActive && simulation.turnPhase === 'aiming') {
      drawHeldWeapon(ctx, unit, simulation.selectedWeaponId);
    }

    ctx.restore();

    drawFighterNameplate(ctx, unit, palette.primaryColor, palette.borderColor, isActive, simulation.elapsedSec);
  }
}

function drawHeldWeapon(ctx: CanvasRenderingContext2D, unit: FighterUnit, weaponId: WeaponId): void {
  if (weaponId === 'skip_turn' || weaponId === 'teleport' || weaponId === 'jetpack') {
    return;
  }
  ctx.save();
  ctx.translate(0, -6);
  ctx.rotate(unit.aimAngleRad);
  const recoilOffset = unit.recoilSec > 0 ? -4 : 0;

  if (weaponId === 'bazooka' || weaponId === 'homing_missile') {
    ctx.fillStyle = weaponId === 'homing_missile' ? '#0284c7' : '#3f6212';
    ctx.fillRect(-6 + recoilOffset, -4, 24, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(15 + recoilOffset, -5, 5, 10);
  } else if (weaponId === 'shotgun' || weaponId === 'uzi') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0 + recoilOffset, -3, weaponId === 'shotgun' ? 22 : 16, 5);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-4 + recoilOffset, -1, 7, 5);
  } else if (weaponId === 'baseball_bat') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(2, -3, 20, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(16, -4, 7, 7);
  } else if (weaponId === 'blowtorch') {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, -3, 18, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(18, -2, 6, 4);
  } else if (weaponId === 'pneumatic_drill') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-3, 2, 6, 18);
  } else if (weaponId === 'grenade' || weaponId === 'cluster_bomb' || weaponId === 'holy_grenade' || weaponId === 'banana_bomb') {
    ctx.fillStyle = WEAPON_MAP[weaponId].accentColor;
    ctx.beginPath();
    ctx.arc(10, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (weaponId === 'ninja_rope') {
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(2, -2, 14, 4);
  }

  ctx.restore();
}

function drawFighterNameplate(
  ctx: CanvasRenderingContext2D,
  unit: FighterUnit,
  primaryColor: string,
  borderColor: string,
  isActive: boolean,
  elapsedSec: number,
): void {
  const plateY = unit.y - 42;
  ctx.save();
  ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  const label = `${unit.name} · ${unit.hp}`;
  const textWidth = ctx.measureText(label).width;
  const boxW = textWidth + 12;
  const boxH = 17;

  ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
  ctx.fillRect(unit.x - boxW / 2, plateY - boxH / 2, boxW, boxH);
  ctx.strokeStyle = isActive ? '#fde047' : borderColor;
  ctx.lineWidth = isActive ? 1.8 : 1.1;
  ctx.strokeRect(unit.x - boxW / 2, plateY - boxH / 2, boxW, boxH);

  ctx.fillStyle = primaryColor;
  ctx.fillText(label, unit.x, plateY + 4);

  if (isActive) {
    const arrowBounce = Math.sin(elapsedSec * 7) * 4;
    const tipY = plateY - 14 + arrowBounce;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(unit.x, tipY);
    ctx.lineTo(unit.x - 6, tipY - 9);
    ctx.lineTo(unit.x + 6, tipY - 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawProjectiles(ctx: CanvasRenderingContext2D, simulation: WormsSimulation): void {
  for (const proj of simulation.projectiles) {
    drawSingleProjectile(ctx, proj, simulation.elapsedSec);
  }
}

function drawSingleProjectile(ctx: CanvasRenderingContext2D, proj: Projectile, elapsedSec: number): void {
  ctx.save();
  ctx.translate(proj.x, proj.y);

  if (proj.kind === 'rocket' || proj.kind === 'homing' || proj.kind === 'airstrike_missile') {
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.rotate(angle);
    ctx.fillStyle = proj.kind === 'homing' ? '#38bdf8' : proj.kind === 'airstrike_missile' ? '#e2e8f0' : '#ef4444';
    ctx.fillRect(-9, -3, 16, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(5, -2, 5, 4);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-13, -2, 4, 4);
  } else if (proj.kind === 'dynamite') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-4, -9, 8, 16);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -11, 3 + Math.sin(elapsedSec * 24) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'drone_sheep') {
    ctx.scale(proj.facing ?? 1, 1);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(6, -6, 6, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(9, -5, 2, 2);
  } else if (proj.kind === 'holy') {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -5);
    ctx.moveTo(-4, -9);
    ctx.lineTo(4, -9);
    ctx.stroke();
  } else if (proj.kind === 'banana_parent' || proj.kind === 'banana_shard') {
    ctx.rotate(proj.ageSec * 12);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 6, -0.4, 2.2);
    ctx.stroke();
  } else if (proj.kind === 'napalm_drop') {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = proj.kind === 'cluster_parent' || proj.kind === 'cluster_shard' ? '#eab308' : '#22c55e';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();

  if (proj.fuseSec !== null && proj.kind !== 'napalm_drop') {
    ctx.save();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(String(Math.max(1, Math.ceil(proj.fuseSec))), proj.x + 1, proj.y - 13);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(String(Math.max(1, Math.ceil(proj.fuseSec))), proj.x, proj.y - 14);
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, simulation: WormsSimulation): void {
  for (const particle of simulation.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.alpha));
    if (particle.kind === 'ring') {
      const progress = 1 - particle.lifeSec / particle.maxLifeSec;
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = Math.max(1.5, 6 * (1 - progress));
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, Math.max(4, particle.size * (0.3 + progress * 0.95)), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = particle.color;
      ctx.fillRect(
        Math.round(particle.x - particle.size / 2),
        Math.round(particle.y - particle.size / 2),
        Math.round(particle.size),
        Math.round(particle.size),
      );
    }
    ctx.restore();
  }
}

function drawAimAndTargeting(
  ctx: CanvasRenderingContext2D,
  simulation: WormsSimulation,
  hoverWorldPoint: { x: number; y: number } | null,
): void {
  const unit = simulation.getActiveUnit();
  if (!unit || simulation.turnPhase !== 'aiming') {
    return;
  }

  const spec = WEAPON_MAP[simulation.selectedWeaponId];
  if (spec.isTargetSelected) {
    const marker = simulation.targetPoint ?? hoverWorldPoint;
    if (marker) {
      ctx.save();
      if (simulation.selectedWeaponId === 'girder') {
        ctx.translate(marker.x, marker.y);
        ctx.rotate(simulation.girderAngleRad);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2;
        ctx.fillRect(-48, -8, 96, 16);
        ctx.strokeRect(-48, -8, 96, 16);
      } else {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(marker.x, marker.y, 16, 0, Math.PI * 2);
        ctx.moveTo(marker.x - 22, marker.y);
        ctx.lineTo(marker.x + 22, marker.y);
        ctx.moveTo(marker.x, marker.y - 22);
        ctx.lineTo(marker.x, marker.y + 22);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (!spec.isTargetSelected || simulation.selectedWeaponId === 'homing_missile') {
    const crosshairDist = 48;
    const cx = unit.x + Math.cos(unit.aimAngleRad) * crosshairDist;
    const cy = unit.y - 6 + Math.sin(unit.aimAngleRad) * crosshairDist;
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.moveTo(cx - 11, cy);
    ctx.lineTo(cx + 11, cy);
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx, cy + 11);
    ctx.stroke();

    if (simulation.isCharging && simulation.chargeRatio > 0) {
      const steps = Math.max(2, Math.ceil(simulation.chargeRatio * 12));
      for (let i = 1; i <= steps; i += 1) {
        const ratio = i / 12;
        const dist = 16 + ratio * 66;
        const px = unit.x + Math.cos(unit.aimAngleRad) * dist;
        const py = unit.y - 6 + Math.sin(unit.aimAngleRad) * dist;
        ctx.fillStyle = ratio > 0.72 ? '#ef4444' : ratio > 0.4 ? '#f97316' : '#facc15';
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + ratio * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, simulation: WormsSimulation): void {
  ctx.save();
  ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  for (const text of simulation.floatingTexts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, text.lifeSec / text.maxLifeSec));
    ctx.fillStyle = '#020617';
    ctx.fillText(text.text, text.x + 1, text.y + 1);
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, text.x, text.y);
  }
  ctx.restore();
}

function drawSpeechBubbles(ctx: CanvasRenderingContext2D, simulation: WormsSimulation): void {
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const bubble of simulation.speechBubbles) {
    const unit = simulation.fighters.find((candidate) => candidate.id === bubble.unitId && candidate.isAlive);
    if (!unit) {
      continue;
    }
    const textW = ctx.measureText(bubble.text).width;
    const bx = unit.x;
    const by = unit.y - 64;
    const padX = 8;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx - textW / 2 - padX, by - 11, textW + padX * 2, 20);
    ctx.strokeRect(bx - textW / 2 - padX, by - 11, textW + padX * 2, 20);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(bubble.text, bx, by + 3);
  }
  ctx.restore();
}

function drawTopBanner(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  text: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 44;
  const x = (viewportWidth - w) / 2;
  const y = 76;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, w, 38);
  ctx.strokeRect(x, y, w, 38);
  ctx.fillStyle = '#fef08a';
  ctx.fillText(text, viewportWidth / 2, y + 25);
  ctx.restore();
}
