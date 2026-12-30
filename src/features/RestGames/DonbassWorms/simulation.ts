import { IT_CHARACTER_CLASSES, getItCharacterClassSpec } from './characters';
import { getDonbassMapSpec } from './maps';
import { SeededRandom, computeTurnWind } from './prng';
import type { DonbassWormsAudio } from './sound';
import { DestructibleTerrain } from './terrain';
import {
  BASE_WATER_Y,
  FIGHTER_RADIUS,
  GRAVITY_PX_PER_SEC_SQ,
  MAX_WIND_ACCEL,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type BlowtorchState,
  type DrillState,
  type FighterUnit,
  type FireEventPayload,
  type FloatingTextEffect,
  type FuelBarrel,
  type Gravestone,
  type JetpackState,
  type LiveSyncFrame,
  type MatchSnapshot,
  type PlacedMine,
  type Projectile,
  type RopeState,
  type SpeechBubbleEffect,
  type SupplyCrate,
  type TerrainOperation,
  type TurnPhase,
  type VisualParticle,
  type WeaponId,
  type WormsBattleConfig,
} from './types';
import {
  CRATE_REWARD_WEAPONS,
  INFINITE_AMMO,
  WEAPON_MAP,
  cloneSchemeAmmo,
  getWormsSchemeSpec,
} from './weapons';

export interface SimulationInputState {
  moveLeft: boolean;
  moveRight: boolean;
  aimUp: boolean;
  aimDown: boolean;
  jetUp: boolean;
  jetLeft: boolean;
  jetRight: boolean;
}

interface PendingUziShot {
  delaySec: number;
  unitId: string;
  angleRad: number;
  teamIndex: number;
}

interface PendingAirstrikeMissile {
  delaySec: number;
  x: number;
  vx: number;
  ownerUnitId: string;
  ownerTeamIndex: number;
  isNapalm: boolean;
}

export interface TurnCommitReadyEvent {
  nextActiveSlot: number;
  nextRoundNumber: number;
  nextTurnNumber: number;
  nextWaterRise: number;
  winnerTeam: number | null;
  reason: string | null;
  snapshot: MatchSnapshot;
  terrainOps: TerrainOperation[];
}

export class WormsSimulation {
  readonly config: WormsBattleConfig;
  readonly terrain: DestructibleTerrain;
  readonly audio: DonbassWormsAudio | null;

  fighters: FighterUnit[] = [];
  projectiles: Projectile[] = [];
  mines: PlacedMine[] = [];
  crates: SupplyCrate[] = [];
  barrels: FuelBarrel[] = [];
  gravestones: Gravestone[] = [];
  particles: VisualParticle[] = [];
  floatingTexts: FloatingTextEffect[] = [];
  speechBubbles: SpeechBubbleEffect[] = [];

  ammoByTeam: Record<number, Record<WeaponId, number>> = {};
  activeUnitBySlot: Record<number, number> = {};
  activeSlot = 0;
  activeUnitId: string | null = null;
  turnPhase: TurnPhase = 'aiming';
  turnTimerSec = 45;
  retreatTimerSec = 0;
  resolveHoldSec = 0;
  transitionTimerSec = 0;

  turnNumber = 1;
  roundNumber = 1;
  wind = 0;
  waterRise = 0;
  isSuddenDeath = false;
  elapsedSec = 0;

  selectedWeaponId: WeaponId = 'bazooka';
  grenadeFuseSec = 3;
  girderAngleRad = 0;
  targetPoint: { x: number; y: number } | null = null;
  isCharging = false;
  chargeRatio = 0;
  remainingShotsThisTurn = 1;

  rope: RopeState = { isAttached: false, anchorX: 0, anchorY: 0, length: 100, unitId: '' };
  jetpack: JetpackState = { isActive: false, fuel: 1, unitId: '' };
  blowtorch: BlowtorchState = { isActive: false, remainingSec: 0, unitId: '', angleRad: 0 };
  drill: DrillState = { isActive: false, remainingSec: 0, unitId: '' };

  screenShake = 0;
  cameraFocusX = WORLD_WIDTH / 2;
  cameraFocusY = WORLD_HEIGHT / 2;
  bannerText: string | null = null;
  bannerTimerSec = 0;

  winnerTeam: number | null = null;
  endReason: string | null = null;

  fireSequence = 0;
  turnTerrainOps: TerrainOperation[] = [];
  allTerrainOps: TerrainOperation[] = [];

  private pendingUziShots: PendingUziShot[] = [];
  private pendingAirstrikes: PendingAirstrikeMissile[] = [];
  private pendingCommitEvent: TurnCommitReadyEvent | null = null;
  private rng: SeededRandom;
  private walkSoundTimer = 0;
  private lastTimerWholeSec = 45;
  private nextEntitySeq = 1;

  constructor(config: WormsBattleConfig, audio: DonbassWormsAudio | null = null) {
    this.config = config;
    this.audio = audio;
    this.terrain = new DestructibleTerrain();
    this.rng = new SeededRandom(config.seed);
    this.terrain.buildProceduralFallback(config.mapId, config.seed);
    this.initializeMatchEntities();
  }

  getWaterY(): number {
    return BASE_WATER_Y - this.waterRise;
  }

  getActiveUnit(): FighterUnit | null {
    if (!this.activeUnitId) {
      return null;
    }
    return this.fighters.find((unit) => unit.id === this.activeUnitId && unit.isAlive) ?? null;
  }

  getActiveParticipant() {
    return this.config.participants[this.activeSlot] ?? this.config.participants[0];
  }

  canLocalHumanControl(): boolean {
    if (this.turnPhase !== 'aiming' && this.turnPhase !== 'retreat') {
      return false;
    }
    const activeParticipant = this.getActiveParticipant();
    if (!activeParticipant || activeParticipant.isBot) {
      return false;
    }
    if (!this.config.isOnline) {
      return true;
    }
    return this.config.localSlotIndex === this.activeSlot;
  }

  canCurrentClientSimulateBot(): boolean {
    const activeParticipant = this.getActiveParticipant();
    if (!activeParticipant || !activeParticipant.isBot) {
      return false;
    }
    if (!this.config.isOnline) {
      return true;
    }
    return this.config.isOnlineHost;
  }

  consumePendingTurnCommit(): TurnCommitReadyEvent | null {
    const event = this.pendingCommitEvent;
    this.pendingCommitEvent = null;
    return event;
  }

  applyTerrainArtwork(terrainImage: HTMLImageElement): void {
    const loaded = this.terrain.loadFromImage(this.config.mapId, terrainImage);
    if (!loaded) {
      return;
    }
    if (this.allTerrainOps.length > 0) {
      this.terrain.applyOperations(this.allTerrainOps);
    } else if (this.turnNumber === 1 && this.turnPhase === 'aiming') {
      this.realignEntitiesToTerrain();
    }
  }

  isWeaponUnlocked(weaponId: WeaponId): boolean {
    const delayRounds = WEAPON_MAP[weaponId].delayRounds ?? 0;
    return this.roundNumber > delayRounds;
  }

  isValidTeleportTarget(targetX: number, targetY: number): boolean {
    if (
      targetX < FIGHTER_RADIUS + 4
      || targetX > WORLD_WIDTH - FIGHTER_RADIUS - 4
      || targetY < FIGHTER_RADIUS + 4
      || targetY >= this.getWaterY() - 8
    ) {
      return false;
    }
    return !this.terrain.isCircleColliding(targetX, targetY, FIGHTER_RADIUS - 2);
  }

  isValidGirderPlacement(
    activeUnit: FighterUnit,
    targetX: number,
    targetY: number,
    angleRad: number,
  ): boolean {
    if (targetY < 20 || targetY >= this.getWaterY() - 8) {
      return false;
    }
    if (Math.hypot(targetX - activeUnit.x, targetY - activeUnit.y) > 520) {
      return false;
    }
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const halfWidth = 48;
    const halfHeight = 8;
    for (const fighter of this.fighters) {
      if (!fighter.isAlive) {
        continue;
      }
      const dx = fighter.x - targetX;
      const dy = fighter.y - targetY;
      const localX = dx * cos + dy * sin;
      const localY = -dx * sin + dy * cos;
      const clampedX = Math.max(-halfWidth, Math.min(halfWidth, localX));
      const clampedY = Math.max(-halfHeight, Math.min(halfHeight, localY));
      if (Math.hypot(localX - clampedX, localY - clampedY) < FIGHTER_RADIUS + 2) {
        return false;
      }
    }
    return true;
  }

  selectWeapon(weaponId: WeaponId): boolean {
    const activeUnit = this.getActiveUnit();
    if (!activeUnit || this.turnPhase !== 'aiming') {
      return false;
    }
    if (this.isToolBusy() || !this.isWeaponUnlocked(weaponId)) {
      return false;
    }
    const teamAmmo = this.ammoByTeam[activeUnit.teamIndex];
    const count = teamAmmo?.[weaponId] ?? 0;
    if (count === 0) {
      return false;
    }
    this.selectedWeaponId = weaponId;
    this.isCharging = false;
    this.chargeRatio = 0;
    const spec = WEAPON_MAP[weaponId];
    this.remainingShotsThisTurn = spec.shotsPerTurn;
    if (spec.hasFuse) {
      this.grenadeFuseSec = spec.defaultFuseSec;
    }
    this.audio?.play('cursorSelect', 0.7);
    return true;
  }

  setGrenadeFuse(seconds: number): void {
    this.grenadeFuseSec = Math.max(1, Math.min(5, Math.round(seconds)));
    this.audio?.play('keyclick', 0.65);
  }

  rotateGirder(deltaRad: number): void {
    this.girderAngleRad += deltaRad;
    this.audio?.play('keyclick', 0.5);
  }

  setTargetPoint(x: number, y: number): void {
    this.targetPoint = {
      x: Math.max(24, Math.min(WORLD_WIDTH - 24, x)),
      y: Math.max(24, Math.min(this.getWaterY() - 12, y)),
    };
    this.audio?.play('cursorSelect', 0.55);
  }

  aimTowardWorldPoint(worldX: number, worldY: number): void {
    const unit = this.getActiveUnit();
    if (!unit || this.turnPhase !== 'aiming') {
      return;
    }
    const dx = worldX - unit.x;
    const dy = worldY - (unit.y - 6);
    if (Math.hypot(dx, dy) < 6) {
      return;
    }
    unit.facing = dx >= 0 ? 1 : -1;
    unit.aimAngleRad = Math.atan2(dy, dx);
  }

  jumpForward(): void {
    const unit = this.getActiveUnit();
    if (!unit || !unit.isGrounded || this.isToolBusy()) {
      return;
    }
    if (this.turnPhase !== 'aiming' && this.turnPhase !== 'retreat') {
      return;
    }
    unit.vx = unit.facing * 135;
    unit.vy = -255;
    unit.isGrounded = false;
    unit.fallStartY = unit.y;
    this.audio?.play('wormSpring', 0.85);
  }

  backflip(): void {
    const unit = this.getActiveUnit();
    if (!unit || !unit.isGrounded || this.isToolBusy()) {
      return;
    }
    if (this.turnPhase !== 'aiming' && this.turnPhase !== 'retreat') {
      return;
    }
    unit.vx = -unit.facing * 85;
    unit.vy = -340;
    unit.isGrounded = false;
    unit.fallStartY = unit.y;
    this.audio?.play('wormSpring', 0.95);
  }

  startCharge(): void {
    const unit = this.getActiveUnit();
    if (!unit || this.turnPhase !== 'aiming') {
      return;
    }
    if (this.rope.isAttached) {
      this.detachRope();
      return;
    }
    if (this.jetpack.isActive) {
      this.jetpack.isActive = false;
      return;
    }
    const spec = WEAPON_MAP[this.selectedWeaponId];
    if (spec.isChargeable) {
      this.isCharging = true;
      this.chargeRatio = 0.08;
      this.audio?.play('rocketPowerup', 0.55, 220);
    }
  }

  buildCurrentFirePayload(overridePower?: number): FireEventPayload | null {
    const unit = this.getActiveUnit();
    if (!unit || this.turnPhase !== 'aiming') {
      return null;
    }
    if (!this.isWeaponUnlocked(this.selectedWeaponId)) {
      return null;
    }
    const spec = WEAPON_MAP[this.selectedWeaponId];
    const teamAmmo = this.ammoByTeam[unit.teamIndex];
    if ((teamAmmo?.[this.selectedWeaponId] ?? 0) === 0) {
      return null;
    }
    if (spec.isTargetSelected && !this.targetPoint) {
      return null;
    }
    const power = overridePower !== undefined
      ? Math.max(0.08, Math.min(1, overridePower))
      : Math.max(0.12, Math.min(1, this.chargeRatio || 0.55));
    this.fireSequence += 1;
    return {
      seq: this.fireSequence,
      actorSlot: this.activeSlot,
      turnNumber: this.turnNumber,
      unitId: unit.id,
      weaponId: this.selectedWeaponId,
      originX: Math.round(unit.x * 10) / 10,
      originY: Math.round(unit.y * 10) / 10,
      angleRad: Math.round(unit.aimAngleRad * 1000) / 1000,
      power: Math.round(power * 1000) / 1000,
      fuseSec: this.grenadeFuseSec,
      facing: unit.facing,
      targetX: this.targetPoint ? Math.round(this.targetPoint.x) : undefined,
      targetY: this.targetPoint ? Math.round(this.targetPoint.y) : undefined,
      girderAngleRad: this.girderAngleRad,
      randomSeed: (this.config.seed ^ Math.imul(this.turnNumber, 7919) ^ Math.imul(this.fireSequence, 104729)) >>> 0,
    };
  }

  executeFireEvent(payload: FireEventPayload): boolean {
    const unit = this.fighters.find((candidate) => candidate.id === payload.unitId && candidate.isAlive);
    if (!unit) {
      return false;
    }
    this.isCharging = false;
    this.chargeRatio = 0;

    unit.x = payload.originX;
    unit.y = payload.originY;
    unit.facing = payload.facing;
    unit.aimAngleRad = payload.angleRad;
    const weaponId = payload.weaponId;
    if (!this.isWeaponUnlocked(weaponId)) {
      return false;
    }
    const spec = WEAPON_MAP[weaponId];
    const teamAmmo = this.ammoByTeam[unit.teamIndex];
    if (!teamAmmo || teamAmmo[weaponId] === 0) {
      return false;
    }

    if (weaponId === 'teleport') {
      const targetX = payload.targetX ?? unit.x;
      const targetY = payload.targetY ?? unit.y;
      if (!this.isValidTeleportTarget(targetX, targetY)) {
        return false;
      }
      if (teamAmmo[weaponId] > 0) {
        teamAmmo[weaponId] -= 1;
      }
      unit.recoilSec = 0.25;
      this.spawnTeleportBurst(unit.x, unit.y);
      unit.x = targetX;
      unit.y = targetY;
      unit.vx = 0;
      unit.vy = 0;
      unit.isGrounded = false;
      unit.fallStartY = targetY;
      this.spawnTeleportBurst(unit.x, unit.y);
      this.audio?.play('teleport', 0.95);
      this.startResolvePhase();
      return true;
    }

    if (weaponId === 'girder') {
      const targetX = Math.round(payload.targetX ?? unit.x + unit.facing * 60);
      const targetY = Math.round(payload.targetY ?? unit.y - 30);
      const angleRad = Math.round((payload.girderAngleRad ?? 0) * 1000) / 1000;
      if (!this.isValidGirderPlacement(unit, targetX, targetY, angleRad)) {
        return false;
      }
      if (teamAmmo[weaponId] > 0) {
        teamAmmo[weaponId] -= 1;
      }
      unit.recoilSec = 0.25;
      const girderOp: TerrainOperation = {
        kind: 'girder',
        x: targetX,
        y: targetY,
        width: 96,
        height: 16,
        angleRad,
      };
      this.terrain.placeGirder(girderOp.x, girderOp.y, girderOp.width, girderOp.height, girderOp.angleRad);
      this.recordTerrainOp(girderOp);
      this.audio?.play('girderImpact', 0.9);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    unit.recoilSec = 0.25;

    if (weaponId === 'ninja_rope') {
      const fired = this.tryAttachRope(unit, payload.angleRad);
      if (fired && teamAmmo[weaponId] > 0) {
        teamAmmo[weaponId] -= 1;
      }
      return fired;
    }

    if (weaponId === 'jetpack') {
      this.jetpack = { isActive: true, isThrusting: false, fuel: 1, unitId: unit.id };
      if (teamAmmo[weaponId] > 0) {
        teamAmmo[weaponId] -= 1;
      }
      this.audio?.play('jetpackStart', 0.85);
      return true;
    }

    if (weaponId === 'skip_turn') {
      this.showSpeech(unit.id, 'Пропускаю ход!');
      this.startResolvePhase();
      return true;
    }

    const isLastShotOfMulti = this.remainingShotsThisTurn <= 1;
    if (teamAmmo[weaponId] > 0 && isLastShotOfMulti) {
      teamAmmo[weaponId] -= 1;
    }

    const shotRng = new SeededRandom(payload.randomSeed || 1);
    const classSpec = getItCharacterClassSpec(unit.classId);
    if (shotRng.next() < 0.72) {
      this.showSpeech(unit.id, shotRng.pick(classSpec.fireLines));
    }

    if (weaponId === 'bazooka' || weaponId === 'homing_missile') {
      const speed = spec.projectileSpeedMin + (spec.projectileSpeedMax - spec.projectileSpeedMin) * payload.power;
      this.projectiles.push({
        id: this.nextId('proj'),
        weaponId,
        ownerUnitId: unit.id,
        ownerTeamIndex: unit.teamIndex,
        kind: weaponId === 'homing_missile' ? 'homing' : 'rocket',
        x: unit.x + Math.cos(payload.angleRad) * 18,
        y: unit.y - 6 + Math.sin(payload.angleRad) * 18,
        vx: Math.cos(payload.angleRad) * speed,
        vy: Math.sin(payload.angleRad) * speed,
        radius: 5,
        damage: spec.damage,
        blastRadius: spec.blastRadius,
        knockback: spec.knockback,
        ageSec: 0,
        fuseSec: null,
        bounces: false,
        bounciness: 0,
        isWindAffected: spec.isWindAffected,
        targetX: payload.targetX,
        targetY: payload.targetY,
        trailTimer: 0,
      });
      this.audio?.play('rocketRelease', 0.9);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (
      weaponId === 'grenade'
      || weaponId === 'cluster_bomb'
      || weaponId === 'holy_grenade'
      || weaponId === 'banana_bomb'
    ) {
      const speed = spec.projectileSpeedMin + (spec.projectileSpeedMax - spec.projectileSpeedMin) * payload.power;
      const kindMap: Record<string, Projectile['kind']> = {
        grenade: 'grenade',
        cluster_bomb: 'cluster_parent',
        holy_grenade: 'holy',
        banana_bomb: 'banana_parent',
      };
      this.projectiles.push({
        id: this.nextId('proj'),
        weaponId,
        ownerUnitId: unit.id,
        ownerTeamIndex: unit.teamIndex,
        kind: kindMap[weaponId],
        x: unit.x + Math.cos(payload.angleRad) * 16,
        y: unit.y - 8 + Math.sin(payload.angleRad) * 16,
        vx: Math.cos(payload.angleRad) * speed,
        vy: Math.sin(payload.angleRad) * speed,
        radius: weaponId === 'holy_grenade' ? 7 : 6,
        damage: spec.damage,
        blastRadius: spec.blastRadius,
        knockback: spec.knockback,
        ageSec: 0,
        fuseSec: Math.max(1, Math.min(5, payload.fuseSec || spec.defaultFuseSec)),
        bounces: true,
        bounciness: weaponId === 'banana_bomb' ? 0.8 : 0.56,
        isWindAffected: false,
        trailTimer: 0,
      });
      this.audio?.play('throwRelease', 0.9);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'shotgun') {
      this.fireHitscanBullet(unit, payload.angleRad, spec.damage, spec.blastRadius, spec.knockback);
      this.audio?.play('shotgunFire', 0.95);
      this.remainingShotsThisTurn -= 1;
      const survivingTeamCount = this.countAliveTeams();
      if (survivingTeamCount <= 1) {
        if (!isLastShotOfMulti && teamAmmo[weaponId] > 0) {
          teamAmmo[weaponId] -= 1;
        }
        this.remainingShotsThisTurn = 0;
        this.startResolvePhase();
      } else if (this.remainingShotsThisTurn <= 0) {
        this.beginRetreatOrResolve(spec.retreatSec);
      } else {
        this.audio?.play('shotgunReload', 0.75);
      }
      return true;
    }

    if (weaponId === 'uzi') {
      for (let index = 0; index < 14; index += 1) {
        const jitter = (shotRng.next() - 0.5) * 0.095;
        this.pendingUziShots.push({
          delaySec: index * 0.052,
          unitId: unit.id,
          angleRad: payload.angleRad + jitter,
          teamIndex: unit.teamIndex,
        });
      }
      this.audio?.play('uziFire', 0.9);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'baseball_bat' || weaponId === 'fire_punch') {
      const hitX = unit.x + Math.cos(payload.angleRad) * 26;
      const hitY = unit.y - 6 + Math.sin(payload.angleRad) * 20;
      let didHitTarget = false;
      for (const candidate of this.fighters) {
        if (!candidate.isAlive || candidate.id === unit.id) {
          continue;
        }
        const dist = Math.hypot(candidate.x - hitX, candidate.y - hitY);
        if (dist <= spec.blastRadius + FIGHTER_RADIUS + 8) {
          didHitTarget = true;
          this.applyDamageToFighter(candidate, spec.damage);
          if (weaponId === 'baseball_bat') {
            candidate.vx = Math.cos(payload.angleRad) * spec.knockback;
            candidate.vy = Math.sin(payload.angleRad) * spec.knockback - 190;
          } else {
            candidate.vx = unit.facing * 170;
            candidate.vy = -spec.knockback;
          }
          candidate.isGrounded = false;
          candidate.fallStartY = candidate.y;
        }
      }
      if (weaponId === 'fire_punch') {
        unit.vx = unit.facing * 65;
        unit.vy = -270;
        unit.isGrounded = false;
        this.carveTerrainCrater(hitX, hitY - 6, 22);
        this.spawnExplosionParticles(hitX, hitY, 28, '#f97316');
        this.audio?.play('firePunch', 0.95);
      } else {
        this.audio?.play(didHitTarget ? 'batImpact' : 'batRelease', 0.95);
        this.spawnExplosionParticles(hitX, hitY, 18, '#fbbf24');
      }
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'dynamite') {
      this.projectiles.push({
        id: this.nextId('dyn'),
        weaponId,
        ownerUnitId: unit.id,
        ownerTeamIndex: unit.teamIndex,
        kind: 'dynamite',
        x: unit.x + unit.facing * 12,
        y: unit.y - 2,
        vx: unit.facing * 18,
        vy: -30,
        radius: 6,
        damage: spec.damage,
        blastRadius: spec.blastRadius,
        knockback: spec.knockback,
        ageSec: 0,
        fuseSec: 5,
        bounces: false,
        bounciness: 0.1,
        isWindAffected: false,
        trailTimer: 0,
      });
      this.audio?.play('fuse', 0.85);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'mine') {
      this.mines.push({
        id: this.nextId('mine'),
        x: unit.x + unit.facing * 14,
        y: unit.y - 4,
        vx: unit.facing * 24,
        vy: -40,
        isGrounded: false,
        isTriggered: false,
        fuseSec: spec.defaultFuseSec,
        armDelaySec: 1.5,
      });
      this.audio?.play('mineArm', 0.85);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'drone_sheep') {
      this.projectiles.push({
        id: this.nextId('sheep'),
        weaponId,
        ownerUnitId: unit.id,
        ownerTeamIndex: unit.teamIndex,
        kind: 'drone_sheep',
        x: unit.x + unit.facing * 18,
        y: unit.y - 8,
        vx: unit.facing * 145,
        vy: -130,
        radius: 9,
        damage: spec.damage,
        blastRadius: spec.blastRadius,
        knockback: spec.knockback,
        ageSec: 0,
        fuseSec: 7.2,
        bounces: true,
        bounciness: 0.6,
        isWindAffected: false,
        facing: unit.facing,
        trailTimer: 0,
      });
      this.audio?.play('sheepBaa', 0.95);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'airstrike' || weaponId === 'napalm_strike') {
      const targetX = payload.targetX ?? unit.x + unit.facing * 240;
      const isNapalm = weaponId === 'napalm_strike';
      const missileCount = isNapalm ? 7 : 5;
      const spacing = isNapalm ? 26 : 42;
      const baseVx = payload.facing * 95;
      const formationHalfSpan = ((missileCount - 1) / 2) * spacing;
      const rawCenterX = targetX - baseVx * 0.9;
      const clampedCenterX = Math.max(
        40 + formationHalfSpan,
        Math.min(WORLD_WIDTH - 40 - formationHalfSpan, rawCenterX),
      );
      for (let i = 0; i < missileCount; i += 1) {
        this.pendingAirstrikes.push({
          delaySec: 0.35 + i * 0.14,
          x: clampedCenterX + (i - (missileCount - 1) / 2) * spacing,
          vx: baseVx,
          ownerUnitId: unit.id,
          ownerTeamIndex: unit.teamIndex,
          isNapalm,
        });
      }
      this.audio?.play('airstrike', 0.95);
      this.beginRetreatOrResolve(spec.retreatSec);
      return true;
    }

    if (weaponId === 'blowtorch') {
      this.blowtorch = {
        isActive: true,
        remainingSec: 2.1,
        unitId: unit.id,
        angleRad: payload.angleRad,
        lastRecordedX: Number.POSITIVE_INFINITY,
        lastRecordedY: Number.POSITIVE_INFINITY,
        damageAccumulatorByUnitId: {},
        totalDamageByUnitId: {},
      };
      this.audio?.play('blowtorch', 0.9);
      return true;
    }

    if (weaponId === 'pneumatic_drill') {
      this.drill = {
        isActive: true,
        remainingSec: 2.1,
        unitId: unit.id,
        lastRecordedX: Number.POSITIVE_INFINITY,
        lastRecordedY: Number.POSITIVE_INFINITY,
        damageAccumulatorByUnitId: {},
        totalDamageByUnitId: {},
      };
      this.audio?.play('drill', 0.9);
      return true;
    }

    return false;
  }

  detonateActiveSheep(): boolean {
    const sheep = this.projectiles.find((proj) => proj.kind === 'drone_sheep');
    if (!sheep) {
      return false;
    }
    sheep.fuseSec = 0;
    return true;
  }

  detachRope(): void {
    if (!this.rope.isAttached) {
      return;
    }
    this.rope.isAttached = false;
    const unit = this.getActiveUnit();
    if (unit) {
      unit.fallStartY = unit.y;
    }
  }

  exportLiveSyncFrame(): LiveSyncFrame | null {
    const unit = this.getActiveUnit();
    if (!unit) {
      return null;
    }
    return {
      unitId: unit.id,
      x: Math.round(unit.x * 10) / 10,
      y: Math.round(unit.y * 10) / 10,
      vx: Math.round(unit.vx),
      vy: Math.round(unit.vy),
      facing: unit.facing,
      aimAngleRad: Math.round(unit.aimAngleRad * 1000) / 1000,
      weaponId: this.selectedWeaponId,
      chargeRatio: Math.round(this.chargeRatio * 100) / 100,
      isMoving: Math.abs(unit.vx) > 4 || !unit.isGrounded,
      ropeAnchorX: this.rope.isAttached ? Math.round(this.rope.anchorX) : null,
      ropeAnchorY: this.rope.isAttached ? Math.round(this.rope.anchorY) : null,
      isJetpacking: this.jetpack.isActive,
    };
  }

  applyLiveSyncFrame(frame: LiveSyncFrame): void {
    const unit = this.fighters.find((candidate) => candidate.id === frame.unitId && candidate.isAlive);
    if (!unit) {
      return;
    }
    unit.x = frame.x;
    unit.y = frame.y;
    unit.vx = frame.vx;
    unit.vy = frame.vy;
    unit.facing = frame.facing;
    unit.aimAngleRad = frame.aimAngleRad;
    this.selectedWeaponId = frame.weaponId;
    this.chargeRatio = frame.chargeRatio;
    this.isCharging = frame.chargeRatio > 0.05;
    if (frame.ropeAnchorX !== null && frame.ropeAnchorY !== null) {
      this.rope = {
        isAttached: true,
        anchorX: frame.ropeAnchorX,
        anchorY: frame.ropeAnchorY,
        length: Math.hypot(unit.x - frame.ropeAnchorX, unit.y - frame.ropeAnchorY),
        unitId: unit.id,
      };
    } else {
      this.rope.isAttached = false;
    }
    this.jetpack.isActive = frame.isJetpacking;
    this.cameraFocusX = unit.x;
    this.cameraFocusY = unit.y;
  }

  exportSnapshot(): MatchSnapshot {
    const clonedAmmo: Record<number, Record<WeaponId, number>> = {};
    for (const key of Object.keys(this.ammoByTeam)) {
      const numericKey = Number(key);
      clonedAmmo[numericKey] = { ...this.ammoByTeam[numericKey] };
    }
    return {
      units: this.fighters.map((unit) => ({
        id: unit.id,
        x: Math.round(unit.x * 10) / 10,
        y: Math.round(unit.y * 10) / 10,
        facing: unit.facing,
        hp: unit.hp,
        isAlive: unit.isAlive,
      })),
      crates: this.crates.map((crate) => ({ ...crate })),
      mines: this.mines.map((mine) => ({ ...mine })),
      barrels: this.barrels.map((barrel) => ({ ...barrel })),
      gravestones: this.gravestones.map((stone) => ({ ...stone })),
      ammoByTeam: clonedAmmo,
      activeUnitBySlot: { ...this.activeUnitBySlot },
      turnNumber: this.turnNumber,
      roundNumber: this.roundNumber,
      activeSlot: this.activeSlot,
      wind: this.wind,
      waterRise: this.waterRise,
      isSuddenDeath: this.isSuddenDeath,
    };
  }

  restoreFromSnapshot(snapshot: MatchSnapshot, terrainOps: readonly TerrainOperation[]): void {
    if (terrainOps.length > this.allTerrainOps.length) {
      const missingOps = terrainOps.slice(this.allTerrainOps.length);
      this.terrain.applyOperations(missingOps);
      this.allTerrainOps = [...terrainOps];
    }

    for (const unitState of snapshot.units) {
      const existing = this.fighters.find((candidate) => candidate.id === unitState.id);
      if (existing) {
        existing.x = unitState.x;
        existing.y = unitState.y;
        existing.vx = 0;
        existing.vy = 0;
        existing.facing = unitState.facing;
        existing.hp = unitState.hp;
        existing.isAlive = unitState.isAlive;
        existing.isGrounded = true;
        existing.damageThisTurn = 0;
      }
    }

    this.crates = snapshot.crates.map((crate) => ({ ...crate }));
    this.mines = snapshot.mines.map((mine) => ({ ...mine }));
    this.barrels = snapshot.barrels.map((barrel) => ({ ...barrel }));
    this.gravestones = snapshot.gravestones.map((stone) => ({ ...stone }));
    this.ammoByTeam = {};
    for (const key of Object.keys(snapshot.ammoByTeam)) {
      const numericKey = Number(key);
      this.ammoByTeam[numericKey] = { ...snapshot.ammoByTeam[numericKey] };
    }
    this.activeUnitBySlot = { ...snapshot.activeUnitBySlot };
    this.turnNumber = snapshot.turnNumber;
    this.roundNumber = snapshot.roundNumber;
    this.activeSlot = snapshot.activeSlot;
    this.wind = snapshot.wind;
    this.waterRise = snapshot.waterRise;
    this.isSuddenDeath = snapshot.isSuddenDeath;

    this.projectiles = [];
    this.pendingUziShots = [];
    this.pendingAirstrikes = [];
    this.rope.isAttached = false;
    this.jetpack.isActive = false;
    this.blowtorch.isActive = false;
    this.drill.isActive = false;
    this.turnTerrainOps = [];

    this.selectActiveUnitForCurrentSlot();
    const scheme = getWormsSchemeSpec(this.config.schemeId);
    this.turnTimerSec = scheme.turnTimeSec;
    this.lastTimerWholeSec = scheme.turnTimeSec;
    this.turnPhase = this.winnerTeam !== null ? 'finished' : 'aiming';
    this.selectedWeaponId = 'bazooka';
    this.remainingShotsThisTurn = 1;
    this.isCharging = false;
    this.chargeRatio = 0;
  }

  step(dtRaw: number, input: SimulationInputState): FireEventPayload | null {
    const dt = Math.min(0.033, Math.max(0.001, dtRaw));
    this.elapsedSec += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dt);
      if (this.bannerTimerSec === 0) {
        this.bannerText = null;
      }
    }

    let autoReleasedFire: FireEventPayload | null = null;
    const activeUnit = this.getActiveUnit();
    const canControl = this.canLocalHumanControl();

    if (canControl && activeUnit) {
      if (this.isCharging) {
        this.chargeRatio = Math.min(1, this.chargeRatio + dt * 0.92);
        if (this.chargeRatio >= 1) {
          autoReleasedFire = this.buildCurrentFirePayload(1);
        }
      } else {
        this.applyActiveUnitInput(activeUnit, input, dt);
      }
    }

    this.updateActiveTools(dt);
    this.updatePendingUziShots(dt);
    this.updatePendingAirstrikes(dt);
    this.updateFightersPhysics(dt);
    this.updateProjectiles(dt);
    this.updateMines(dt);
    this.updateCrates(dt);
    this.updateBarrels(dt);
    this.updateGravestones(dt);
    this.updateParticles(dt);
    this.updateFloatingEffects(dt);
    this.updateTurnFlow(dt);
    this.updateCameraFocus(dt);

    return autoReleasedFire;
  }

  private initializeMatchEntities(): void {
    const scheme = getWormsSchemeSpec(this.config.schemeId);
    const totalFighters = this.config.participants.length * scheme.fightersPerTeam;
    const totalBarrels = 5;
    const totalMines = 4;
    const spawns = this.terrain.findSpawnPositions(totalFighters + totalBarrels + totalMines, this.config.seed);

    let spawnCursor = 0;
    const uniqueTeams = new Set<number>();
    this.fighters = [];
    for (const participant of this.config.participants) {
      uniqueTeams.add(participant.teamIndex);
      if (!this.ammoByTeam[participant.teamIndex]) {
        this.ammoByTeam[participant.teamIndex] = cloneSchemeAmmo(this.config.schemeId);
      }
      this.activeUnitBySlot[participant.slotIndex] = 0;

      for (let i = 0; i < scheme.fightersPerTeam; i += 1) {
        const classSpec = IT_CHARACTER_CLASSES[(participant.slotIndex * 2 + i) % IT_CHARACTER_CLASSES.length];
        const point = spawns[spawnCursor % spawns.length];
        spawnCursor += 1;
        const callsign = classSpec.callsigns[(participant.slotIndex + i) % classSpec.callsigns.length];
        this.fighters.push({
          id: `u_${participant.slotIndex}_${i}`,
          name: `${classSpec.shortTag} ${callsign}`,
          classId: classSpec.id,
          slotIndex: participant.slotIndex,
          teamIndex: participant.teamIndex,
          x: point.x,
          y: point.y,
          vx: 0,
          vy: 0,
          facing: point.x < WORLD_WIDTH / 2 ? 1 : -1,
          aimAngleRad: point.x < WORLD_WIDTH / 2 ? -0.35 : Math.PI + 0.35,
          hp: scheme.startingHealth,
          maxHp: scheme.startingHealth,
          isAlive: true,
          isGrounded: false,
          walkCycle: 0,
          fallStartY: null,
          damageThisTurn: 0,
          hurtFlashSec: 0,
          recoilSec: 0,
        });
      }
    }

    this.barrels = [];
    for (let i = 0; i < totalBarrels; i += 1) {
      const point = spawns[(spawnCursor + i) % spawns.length];
      this.barrels.push({
        id: this.nextId('barrel'),
        x: point.x,
        y: point.y - 4,
        vy: 0,
        hp: 20,
        isGrounded: false,
      });
    }
    spawnCursor += totalBarrels;

    this.mines = [];
    for (let i = 0; i < totalMines; i += 1) {
      const point = spawns[(spawnCursor + i) % spawns.length];
      this.mines.push({
        id: this.nextId('mine'),
        x: point.x,
        y: point.y - 2,
        vx: 0,
        vy: 0,
        isGrounded: false,
        isTriggered: false,
        fuseSec: 1.4,
        armDelaySec: 0,
      });
    }

    this.wind = computeTurnWind(this.config.seed, 1);
    this.turnTimerSec = scheme.turnTimeSec;
    this.lastTimerWholeSec = scheme.turnTimeSec;
    this.activeSlot = 0;
    this.selectActiveUnitForCurrentSlot();
    const activeUnit = this.getActiveUnit();
    if (activeUnit) {
      this.cameraFocusX = activeUnit.x;
      this.cameraFocusY = activeUnit.y;
    }
    this.showBanner(`РАУНД 1 · ${getDonbassMapSpec(this.config.mapId).name.toUpperCase()}`, 2.6);
    this.audio?.play('startRound', 0.85);
  }

  private realignEntitiesToTerrain(): void {
    const scheme = getWormsSchemeSpec(this.config.schemeId);
    const totalCount = this.fighters.length + this.barrels.length + this.mines.length;
    const spawns = this.terrain.findSpawnPositions(totalCount, this.config.seed);
    let cursor = 0;
    for (const fighter of this.fighters) {
      const point = spawns[cursor % spawns.length];
      cursor += 1;
      fighter.x = point.x;
      fighter.y = point.y;
      fighter.vx = 0;
      fighter.vy = 0;
      fighter.isGrounded = false;
      fighter.facing = point.x < WORLD_WIDTH / 2 ? 1 : -1;
      fighter.aimAngleRad = fighter.facing === 1 ? -0.35 : Math.PI + 0.35;
    }
    for (const barrel of this.barrels) {
      const point = spawns[cursor % spawns.length];
      cursor += 1;
      barrel.x = point.x;
      barrel.y = point.y - 4;
      barrel.vy = 0;
    }
    for (const mine of this.mines) {
      const point = spawns[cursor % spawns.length];
      cursor += 1;
      mine.x = point.x;
      mine.y = point.y - 2;
      mine.vy = 0;
    }
    this.turnTimerSec = scheme.turnTimeSec;
  }

  private applyActiveUnitInput(unit: FighterUnit, input: SimulationInputState, dt: number): void {
    if (this.jetpack.isActive && this.jetpack.unitId === unit.id) {
      if (this.jetpack.fuel <= 0) {
        this.jetpack.isActive = false;
        return;
      }
      let thrustUsed = false;
      if (input.jetUp || input.aimUp) {
        unit.vy = Math.max(-240, unit.vy - 880 * dt);
        thrustUsed = true;
      }
      if (input.jetLeft || input.moveLeft) {
        unit.vx = Math.max(-210, unit.vx - 520 * dt);
        unit.facing = -1;
        thrustUsed = true;
      }
      if (input.jetRight || input.moveRight) {
        unit.vx = Math.min(210, unit.vx + 520 * dt);
        unit.facing = 1;
        thrustUsed = true;
      }
      unit.isGrounded = false;
      unit.fallStartY = unit.y;
      if (thrustUsed) {
        this.jetpack.fuel = Math.max(0, this.jetpack.fuel - dt * 0.23);
        this.particles.push({
          x: unit.x - unit.facing * 6,
          y: unit.y + 8,
          vx: (this.rng.next() - 0.5) * 35,
          vy: 90 + this.rng.next() * 70,
          size: 4 + this.rng.next() * 3,
          color: this.rng.next() > 0.4 ? '#fb923c' : '#fde047',
          alpha: 0.9,
          lifeSec: 0.22,
          maxLifeSec: 0.22,
          gravityScale: -0.2,
          kind: 'fire',
        });
        this.audio?.play('jetpackLoop', 0.45, 160);
      }
      return;
    }

    if (this.rope.isAttached && this.rope.unitId === unit.id) {
      const dx = unit.x - this.rope.anchorX;
      const dy = unit.y - this.rope.anchorY;
      const dist = Math.max(12, Math.hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;
      const tangentX = -ny;
      const tangentY = nx;
      if (input.moveLeft) {
        unit.vx -= tangentX * 420 * dt;
        unit.vy -= tangentY * 420 * dt;
        unit.facing = -1;
      }
      if (input.moveRight) {
        unit.vx += tangentX * 420 * dt;
        unit.vy += tangentY * 420 * dt;
        unit.facing = 1;
      }
      if (input.aimUp) {
        this.rope.length = Math.max(24, this.rope.length - 170 * dt);
      }
      if (input.aimDown) {
        this.rope.length = Math.min(340, this.rope.length + 170 * dt);
      }
      unit.fallStartY = unit.y;
      return;
    }

    if (this.blowtorch.isActive || this.drill.isActive) {
      return;
    }

    const moveDir = (input.moveRight ? 1 : 0) - (input.moveLeft ? 1 : 0);
    if (moveDir !== 0 && unit.isGrounded) {
      if (unit.facing !== moveDir) {
        unit.facing = moveDir as -1 | 1;
        unit.aimAngleRad = Math.atan2(Math.sin(unit.aimAngleRad), Math.abs(Math.cos(unit.aimAngleRad)) * unit.facing);
      }
      const stepX = moveDir * 78 * dt;
      this.tryWalkStep(unit, stepX);
      unit.walkCycle += dt * 11;
      this.walkSoundTimer -= dt;
      if (this.walkSoundTimer <= 0) {
        this.walkSoundTimer = 0.24;
        this.audio?.play(Math.floor(unit.walkCycle) % 2 === 0 ? 'walkCompress' : 'walkExpand', 0.45, 180);
      }
    }

    const aimDelta = (input.aimUp ? -1 : 0) + (input.aimDown ? 1 : 0);
    if (aimDelta !== 0) {
      const currentPitch = unit.facing === 1
        ? unit.aimAngleRad
        : normalizeAngle(Math.PI - unit.aimAngleRad);
      const nextPitch = Math.max(-1.42, Math.min(1.38, currentPitch + aimDelta * 1.7 * dt));
      unit.aimAngleRad = unit.facing === 1 ? nextPitch : Math.PI - nextPitch;
    }
  }

  private tryWalkStep(unit: FighterUnit, dx: number): void {
    const nextX = Math.max(FIGHTER_RADIUS + 4, Math.min(WORLD_WIDTH - FIGHTER_RADIUS - 4, unit.x + dx));
    const footY = unit.y + FIGHTER_RADIUS;

    for (let climb = 0; climb <= 11; climb += 1) {
      const testFootY = footY - climb;
      const hitHead = this.terrain.isSolid(nextX, testFootY - FIGHTER_RADIUS * 1.6);
      const hitBody = this.terrain.isSolid(nextX, testFootY - 4);
      const hitFoot = this.terrain.isSolid(nextX, testFootY);
      if (!hitHead && !hitBody && !hitFoot) {
        unit.x = nextX;
        unit.y = testFootY - FIGHTER_RADIUS;
        for (let drop = 1; drop <= 10; drop += 1) {
          if (this.terrain.isSolid(unit.x, unit.y + FIGHTER_RADIUS + drop)) {
            unit.y += drop - 1;
            unit.isGrounded = true;
            return;
          }
        }
        unit.isGrounded = false;
        unit.fallStartY = unit.y;
        return;
      }
    }
  }

  private updateActiveTools(dt: number): void {
    if (this.blowtorch.isActive) {
      const unit = this.fighters.find((candidate) => candidate.id === this.blowtorch.unitId && candidate.isAlive);
      if (!unit) {
        this.blowtorch.isActive = false;
        return;
      }
      this.blowtorch.remainingSec -= dt;
      const dirX = Math.cos(this.blowtorch.angleRad);
      const dirY = Math.sin(this.blowtorch.angleRad);
      const carveX = unit.x + dirX * 16;
      const carveY = unit.y - 2 + dirY * 16;
      this.terrain.carveTunnel(carveX, carveY, 17);
      this.recordTerrainOp({ kind: 'tunnel', x: Math.round(carveX), y: Math.round(carveY), radius: 17 });
      unit.x = Math.max(20, Math.min(WORLD_WIDTH - 20, unit.x + dirX * 52 * dt));
      unit.y = Math.max(20, Math.min(this.getWaterY() - 6, unit.y + dirY * 36 * dt));
      unit.vx = 0;
      unit.vy = 0;
      this.particles.push({
        x: carveX,
        y: carveY,
        vx: dirX * 140 + (this.rng.next() - 0.5) * 60,
        vy: dirY * 140 + (this.rng.next() - 0.5) * 60,
        size: 4,
        color: '#fb923c',
        alpha: 0.95,
        lifeSec: 0.2,
        maxLifeSec: 0.2,
        gravityScale: 0.2,
        kind: 'spark',
      });
      for (const candidate of this.fighters) {
        if (candidate.isAlive && candidate.id !== unit.id && Math.hypot(candidate.x - carveX, candidate.y - carveY) < 26) {
          this.applyDamageToFighter(candidate, Math.max(1, Math.round(14 * dt * 4)));
          candidate.vx += dirX * 90;
          candidate.vy -= 40;
          candidate.isGrounded = false;
        }
      }
      if (this.blowtorch.remainingSec <= 0) {
        this.blowtorch.isActive = false;
        this.beginRetreatOrResolve(3);
      }
    }

    if (this.drill.isActive) {
      const unit = this.fighters.find((candidate) => candidate.id === this.drill.unitId && candidate.isAlive);
      if (!unit) {
        this.drill.isActive = false;
        return;
      }
      this.drill.remainingSec -= dt;
      const carveX = unit.x;
      const carveY = unit.y + 12;
      this.terrain.carveTunnel(carveX, carveY, 17);
      this.recordTerrainOp({ kind: 'tunnel', x: Math.round(carveX), y: Math.round(carveY), radius: 17 });
      unit.y = Math.min(this.getWaterY() + 10, unit.y + 56 * dt);
      unit.vx = 0;
      unit.vy = 0;
      this.particles.push({
        x: carveX + (this.rng.next() - 0.5) * 14,
        y: carveY,
        vx: (this.rng.next() - 0.5) * 90,
        vy: -70 - this.rng.next() * 70,
        size: 3.5,
        color: '#a8a29e',
        alpha: 0.9,
        lifeSec: 0.35,
        maxLifeSec: 0.35,
        gravityScale: 0.9,
        kind: 'debris',
      });
      if (this.drill.remainingSec <= 0 || unit.y >= this.getWaterY() - 8) {
        this.drill.isActive = false;
        this.beginRetreatOrResolve(3);
      }
    }
  }

  private updatePendingUziShots(dt: number): void {
    if (this.pendingUziShots.length === 0) {
      return;
    }
    const spec = WEAPON_MAP.uzi;
    for (let i = this.pendingUziShots.length - 1; i >= 0; i -= 1) {
      const shot = this.pendingUziShots[i];
      shot.delaySec -= dt;
      if (shot.delaySec <= 0) {
        this.pendingUziShots.splice(i, 1);
        const unit = this.fighters.find((candidate) => candidate.id === shot.unitId && candidate.isAlive);
        if (unit) {
          this.fireHitscanBullet(unit, shot.angleRad, spec.damage, spec.blastRadius, spec.knockback);
          this.audio?.play('uziFire', 0.45, 45);
        }
      }
    }
  }

  private updatePendingAirstrikes(dt: number): void {
    if (this.pendingAirstrikes.length === 0) {
      return;
    }
    const airSpec = WEAPON_MAP.airstrike;
    const napalmSpec = WEAPON_MAP.napalm_strike;
    for (let i = this.pendingAirstrikes.length - 1; i >= 0; i -= 1) {
      const item = this.pendingAirstrikes[i];
      item.delaySec -= dt;
      if (item.delaySec <= 0) {
        this.pendingAirstrikes.splice(i, 1);
        const spec = item.isNapalm ? napalmSpec : airSpec;
        this.projectiles.push({
          id: this.nextId('air'),
          weaponId: item.isNapalm ? 'napalm_strike' : 'airstrike',
          ownerUnitId: item.ownerUnitId,
          ownerTeamIndex: item.ownerTeamIndex,
          kind: item.isNapalm ? 'napalm_drop' : 'airstrike_missile',
          x: item.x,
          y: -18,
          vx: item.vx,
          vy: 230,
          radius: item.isNapalm ? 5 : 6,
          damage: spec.damage,
          blastRadius: spec.blastRadius,
          knockback: spec.knockback,
          ageSec: 0,
          fuseSec: item.isNapalm ? 4.5 : null,
          bounces: item.isNapalm,
          bounciness: 0.42,
          isWindAffected: true,
          trailTimer: 0,
        });
      }
    }
  }

  private updateFightersPhysics(dt: number): void {
    const waterY = this.getWaterY();

    for (const unit of this.fighters) {
      if (!unit.isAlive) {
        continue;
      }
      unit.hurtFlashSec = Math.max(0, unit.hurtFlashSec - dt);
      unit.recoilSec = Math.max(0, unit.recoilSec - dt);

      if (this.blowtorch.isActive && this.blowtorch.unitId === unit.id) {
        continue;
      }
      if (this.drill.isActive && this.drill.unitId === unit.id) {
        continue;
      }

      const isOnRope = this.rope.isAttached && this.rope.unitId === unit.id;
      const isJet = this.jetpack.isActive && this.jetpack.unitId === unit.id;

      if (!unit.isGrounded || Math.abs(unit.vx) > 2 || Math.abs(unit.vy) > 2 || isOnRope || isJet) {
        unit.vy += GRAVITY_PX_PER_SEC_SQ * (isJet ? 0.48 : 1) * dt;
        const nextX = unit.x + unit.vx * dt;
        const nextY = unit.y + unit.vy * dt;

        if (isOnRope) {
          const dx = nextX - this.rope.anchorX;
          const dy = nextY - this.rope.anchorY;
          const dist = Math.hypot(dx, dy);
          if (dist > this.rope.length && dist > 1) {
            const nx = dx / dist;
            const ny = dy / dist;
            unit.x = this.rope.anchorX + nx * this.rope.length;
            unit.y = this.rope.anchorY + ny * this.rope.length;
            const radialVel = unit.vx * nx + unit.vy * ny;
            if (radialVel > 0) {
              unit.vx -= radialVel * nx;
              unit.vy -= radialVel * ny;
            }
          } else {
            unit.x = nextX;
            unit.y = nextY;
          }
          if (this.terrain.isCircleColliding(unit.x, unit.y, FIGHTER_RADIUS - 3)) {
            unit.vx *= -0.3;
            unit.vy *= -0.3;
          }
        } else {
          if (nextX < FIGHTER_RADIUS || nextX > WORLD_WIDTH - FIGHTER_RADIUS) {
            unit.vx *= -0.4;
          } else if (!this.terrain.isCircleColliding(nextX, unit.y - 2, FIGHTER_RADIUS - 4)) {
            unit.x = nextX;
          } else {
            unit.vx *= -0.35;
          }

          if (unit.vy >= 0) {
            const hitGround = this.terrain.isSolid(unit.x, nextY + FIGHTER_RADIUS)
              || this.terrain.isSolid(unit.x - 5, nextY + FIGHTER_RADIUS)
              || this.terrain.isSolid(unit.x + 5, nextY + FIGHTER_RADIUS);
            if (hitGround) {
              const impactSpeed = unit.vy;
              while (this.terrain.isSolid(unit.x, unit.y + FIGHTER_RADIUS) && unit.y > 20) {
                unit.y -= 1;
              }
              if (impactSpeed > 340) {
                const fallDamage = Math.min(35, Math.round((impactSpeed - 310) * 0.085));
                this.applyDamageToFighter(unit, fallDamage);
                this.audio?.play('wormImpact', 0.9);
                unit.vx *= 0.45;
                unit.vy = -impactSpeed * 0.25;
                if (unit.id === this.activeUnitId && this.turnPhase === 'aiming') {
                  this.startResolvePhase();
                }
              } else {
                if (impactSpeed > 130) {
                  this.audio?.play('wormLanding', 0.65);
                }
                unit.vy = 0;
                unit.vx *= 0.55;
                if (Math.abs(unit.vx) < 18) {
                  unit.vx = 0;
                }
                unit.isGrounded = true;
                unit.fallStartY = null;
              }
            } else {
              unit.y = nextY;
              unit.isGrounded = false;
            }
          } else {
            const hitCeiling = this.terrain.isSolid(unit.x, nextY - FIGHTER_RADIUS);
            if (hitCeiling) {
              unit.vy = Math.abs(unit.vy) * 0.25;
            } else {
              unit.y = nextY;
            }
            unit.isGrounded = false;
          }
        }
      } else {
        const stillSupported = this.terrain.isSolid(unit.x, unit.y + FIGHTER_RADIUS + 2)
          || this.terrain.isSolid(unit.x - 5, unit.y + FIGHTER_RADIUS + 2)
          || this.terrain.isSolid(unit.x + 5, unit.y + FIGHTER_RADIUS + 2);
        if (!stillSupported) {
          unit.isGrounded = false;
          unit.fallStartY = unit.y;
        }
      }

      if (unit.y + 4 >= waterY) {
        this.drownFighter(unit);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const waterY = this.getWaterY();

    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.projectiles[i];
      proj.ageSec += dt;
      proj.trailTimer += dt;

      if (proj.kind === 'homing' && proj.ageSec > 0.32 && proj.targetX !== undefined && proj.targetY !== undefined) {
        const desiredAngle = Math.atan2(proj.targetY - proj.y, proj.targetX - proj.x);
        const speed = Math.max(360, Math.min(620, Math.hypot(proj.vx, proj.vy) + 220 * dt));
        const currentAngle = Math.atan2(proj.vy, proj.vx);
        const diff = normalizeAngle(desiredAngle - currentAngle);
        const steered = currentAngle + Math.max(-5.2 * dt, Math.min(5.2 * dt, diff));
        proj.vx = Math.cos(steered) * speed;
        proj.vy = Math.sin(steered) * speed;
        if (!proj.didPlaySpecialCue) {
          proj.didPlaySpecialCue = true;
          this.audio?.play('weaponHoming', 0.75);
        }
      } else if (proj.kind === 'drone_sheep') {
        proj.vy += GRAVITY_PX_PER_SEC_SQ * dt;
        const dir = proj.facing ?? 1;
        proj.vx = dir * 155;
      } else {
        proj.vy += GRAVITY_PX_PER_SEC_SQ * dt;
        if (proj.isWindAffected) {
          proj.vx += this.wind * MAX_WIND_ACCEL * dt;
        }
      }

      if (proj.fuseSec !== null) {
        proj.fuseSec -= dt;
        if (proj.kind === 'holy' && proj.fuseSec <= 1.05 && !proj.didPlaySpecialCue) {
          proj.didPlaySpecialCue = true;
          this.audio?.play('holyGrenade', 1);
        }
        if (proj.fuseSec <= 0) {
          this.projectiles.splice(i, 1);
          this.detonateProjectile(proj);
          continue;
        }
      }

      const subSteps = Math.max(1, Math.ceil((Math.hypot(proj.vx, proj.vy) * dt) / 5));
      const stepDt = dt / subSteps;
      let exploded = false;

      for (let stepIndex = 0; stepIndex < subSteps; stepIndex += 1) {
        const nextX = proj.x + proj.vx * stepDt;
        const nextY = proj.y + proj.vy * stepDt;

        if (nextX < -80 || nextX > WORLD_WIDTH + 80 || nextY > waterY) {
          if (nextY >= waterY) {
            this.spawnWaterSplash(nextX, waterY);
            this.audio?.play('splash', 0.75);
          }
          this.projectiles.splice(i, 1);
          exploded = true;
          break;
        }

        const hitFighter = proj.ageSec > 0.08 && !proj.bounces && proj.kind !== 'dynamite'
          ? this.findFighterCollision(nextX, nextY, proj.radius + FIGHTER_RADIUS - 3, proj.ageSec < 0.25 ? proj.ownerUnitId : null)
          : null;
        const hitTerrain = this.terrain.isSolid(nextX, nextY);

        if (hitFighter || hitTerrain) {
          if (proj.kind === 'dynamite') {
            proj.vx *= 0.2;
            proj.vy = 0;
            break;
          }
          if (proj.bounces) {
            const normal = this.estimateTerrainNormal(nextX, nextY);
            if (proj.kind === 'drone_sheep') {
              if (Math.abs(normal.x) > 0.65) {
                proj.facing = (proj.facing ?? 1) === 1 ? -1 : 1;
                proj.vx = proj.facing * 155;
              } else {
                proj.vy = -245;
              }
              this.audio?.play('sheepBaa', 0.45, 550);
            } else {
              const dot = proj.vx * normal.x + proj.vy * normal.y;
              proj.vx = (proj.vx - 2 * dot * normal.x) * proj.bounciness;
              proj.vy = (proj.vy - 2 * dot * normal.y) * proj.bounciness;
              if (Math.hypot(proj.vx, proj.vy) < 42) {
                proj.vx *= 0.4;
                proj.vy = 0;
              } else if (proj.kind === 'banana_parent' || proj.kind === 'banana_shard') {
                this.audio?.play('bananaImpact', 0.7, 90);
              } else if (proj.kind === 'holy') {
                this.audio?.play('holyGrenadeImpact', 0.8, 120);
              } else if (proj.kind === 'napalm_drop') {
                this.carveTerrainCrater(nextX, nextY, 12);
                this.spawnExplosionParticles(nextX, nextY, 16, '#f97316');
              } else {
                this.audio?.play('grenadeImpact', 0.7, 90);
              }
            }
            break;
          }

          this.projectiles.splice(i, 1);
          this.detonateProjectile(proj);
          exploded = true;
          break;
        }

        proj.x = nextX;
        proj.y = nextY;
      }

      if (!exploded && proj.trailTimer >= 0.03) {
        proj.trailTimer = 0;
        const isFire = proj.kind === 'napalm_drop' || proj.kind === 'rocket' || proj.kind === 'homing' || proj.kind === 'airstrike_missile';
        this.particles.push({
          x: proj.x,
          y: proj.y,
          vx: (this.rng.next() - 0.5) * 18,
          vy: (this.rng.next() - 0.5) * 18,
          size: isFire ? 4.5 : 3,
          color: proj.kind === 'homing' ? '#38bdf8' : isFire ? '#fb923c' : '#e2e8f0',
          alpha: 0.78,
          lifeSec: 0.32,
          maxLifeSec: 0.32,
          gravityScale: -0.08,
          kind: isFire ? 'fire' : 'smoke',
        });
      }
    }
  }

  private detonateProjectile(proj: Projectile): void {
    this.explodeAt(proj.x, proj.y, proj.blastRadius, proj.damage, proj.knockback);

    if (proj.kind === 'cluster_parent' || proj.kind === 'banana_parent') {
      const isBanana = proj.kind === 'banana_parent';
      const shardCount = 5;
      for (let s = 0; s < shardCount; s += 1) {
        const angle = -Math.PI * 0.85 + (s / (shardCount - 1)) * Math.PI * 0.7;
        const speed = isBanana ? 270 + (s % 2) * 70 : 210 + (s % 2) * 55;
        this.projectiles.push({
          id: this.nextId('shard'),
          weaponId: proj.weaponId,
          ownerUnitId: proj.ownerUnitId,
          ownerTeamIndex: proj.ownerTeamIndex,
          kind: isBanana ? 'banana_shard' : 'cluster_shard',
          x: proj.x,
          y: proj.y - 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 5,
          damage: isBanana ? 55 : 26,
          blastRadius: isBanana ? 48 : 30,
          knockback: isBanana ? 340 : 210,
          ageSec: 0,
          fuseSec: isBanana ? 1.5 + s * 0.12 : null,
          bounces: isBanana,
          bounciness: isBanana ? 0.75 : 0,
          isWindAffected: !isBanana,
          trailTimer: 0,
        });
      }
    }
  }

  private fireHitscanBullet(
    unit: FighterUnit,
    angleRad: number,
    damage: number,
    blastRadius: number,
    knockback: number,
  ): void {
    const startX = unit.x + Math.cos(angleRad) * 16;
    const startY = unit.y - 6 + Math.sin(angleRad) * 16;
    const maxDist = 760;
    const endX = startX + Math.cos(angleRad) * maxDist;
    const endY = startY + Math.sin(angleRad) * maxDist;

    let hitX = endX;
    let hitY = endY;
    let didHit = false;
    const steps = Math.ceil(maxDist / 4);

    for (let s = 1; s <= steps; s += 1) {
      const px = startX + ((endX - startX) * s) / steps;
      const py = startY + ((endY - startY) * s) / steps;
      if (px < 0 || px > WORLD_WIDTH || py < 0 || py > this.getWaterY()) {
        hitX = px;
        hitY = py;
        break;
      }
      const fighterHit = this.findFighterCollision(px, py, FIGHTER_RADIUS, unit.id);
      if (fighterHit || this.terrain.isSolid(px, py)) {
        hitX = px;
        hitY = py;
        didHit = true;
        break;
      }
    }

    for (let t = 0; t < 5; t += 1) {
      const ratio = t / 5;
      this.particles.push({
        x: startX + (hitX - startX) * ratio,
        y: startY + (hitY - startY) * ratio,
        vx: 0,
        vy: 0,
        size: 2.5,
        color: '#fef08a',
        alpha: 0.8,
        lifeSec: 0.1,
        maxLifeSec: 0.1,
        gravityScale: 0,
        kind: 'spark',
      });
    }

    if (didHit) {
      this.explodeAt(hitX, hitY, blastRadius, damage, knockback, false);
    }
  }

  private explodeAt(
    cx: number,
    cy: number,
    blastRadius: number,
    maxDamage: number,
    maxKnockback: number,
    playBigSound = true,
  ): void {
    this.carveTerrainCrater(cx, cy, blastRadius);
    this.screenShake = Math.min(18, this.screenShake + blastRadius * 0.24);
    if (playBigSound) {
      this.audio?.playExplosion(blastRadius);
    }
    this.spawnExplosionParticles(cx, cy, blastRadius, blastRadius >= 65 ? '#fde047' : '#f97316');

    const damageRadius = blastRadius * 1.55 + FIGHTER_RADIUS;
    for (const unit of this.fighters) {
      if (!unit.isAlive) {
        continue;
      }
      const dx = unit.x - cx;
      const dy = unit.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < damageRadius) {
        const factor = Math.max(0.15, 1 - dist / damageRadius);
        const dealt = Math.max(2, Math.round(maxDamage * factor));
        this.applyDamageToFighter(unit, dealt);
        const nx = dist > 1 ? dx / dist : (this.rng.next() - 0.5);
        const ny = dist > 1 ? dy / dist : -1;
        unit.vx += nx * maxKnockback * factor;
        unit.vy += ny * maxKnockback * factor - 115 * factor;
        unit.isGrounded = false;
        unit.fallStartY = unit.y;
      }
    }

    for (let i = this.barrels.length - 1; i >= 0; i -= 1) {
      const barrel = this.barrels[i];
      const dist = Math.hypot(barrel.x - cx, barrel.y - cy);
      if (dist < blastRadius * 1.4 + 14) {
        barrel.hp -= Math.round(maxDamage * (1 - dist / (blastRadius * 1.5 + 14)));
        if (barrel.hp <= 0) {
          this.barrels.splice(i, 1);
          this.explodeAt(barrel.x, barrel.y, 52, 42, 320);
        }
      }
    }

    for (const mine of this.mines) {
      const dx = mine.x - cx;
      const dy = mine.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < blastRadius * 1.6 + 10) {
        const nx = dist > 1 ? dx / dist : 0;
        const ny = dist > 1 ? dy / dist : -1;
        mine.vx += nx * 210;
        mine.vy += ny * 210 - 90;
        mine.isGrounded = false;
        mine.isTriggered = true;
        mine.fuseSec = Math.min(mine.fuseSec, 0.7);
      }
    }
  }

  private carveTerrainCrater(cx: number, cy: number, radius: number): void {
    const roundedX = Math.round(cx);
    const roundedY = Math.round(cy);
    const roundedR = Math.round(radius);
    this.terrain.carveCrater(roundedX, roundedY, roundedR);
    this.recordTerrainOp({ kind: 'crater', x: roundedX, y: roundedY, radius: roundedR });
  }

  private recordTerrainOp(op: TerrainOperation): void {
    this.turnTerrainOps.push(op);
    this.allTerrainOps.push(op);
  }

  private applyDamageToFighter(unit: FighterUnit, amount: number): void {
    if (!unit.isAlive || amount <= 0) {
      return;
    }
    unit.hp = Math.max(0, unit.hp - amount);
    unit.damageThisTurn += amount;
    unit.hurtFlashSec = 0.35;
    this.floatingTexts.push({
      id: this.nextId('dmg'),
      x: unit.x,
      y: unit.y - 26,
      text: `-${amount}`,
      color: '#ef4444',
      lifeSec: 1.3,
      maxLifeSec: 1.3,
    });
    if (this.rng.next() < 0.55) {
      const classSpec = getItCharacterClassSpec(unit.classId);
      this.showSpeech(unit.id, this.rng.pick(classSpec.hurtLines));
    }
  }

  private drownFighter(unit: FighterUnit): void {
    if (!unit.isAlive) {
      return;
    }
    unit.hp = 0;
    unit.isAlive = false;
    this.spawnWaterSplash(unit.x, this.getWaterY());
    this.audio?.play('splash', 1);
    this.floatingTexts.push({
      id: this.nextId('drown'),
      x: unit.x,
      y: this.getWaterY() - 28,
      text: 'УТОНУЛ!',
      color: '#38bdf8',
      lifeSec: 1.6,
      maxLifeSec: 1.6,
    });
    if (unit.id === this.activeUnitId) {
      this.rope.isAttached = false;
      this.jetpack.isActive = false;
      this.blowtorch.isActive = false;
      this.drill.isActive = false;
      this.startResolvePhase();
    }
  }

  private updateMines(dt: number): void {
    const waterY = this.getWaterY();
    for (let i = this.mines.length - 1; i >= 0; i -= 1) {
      const mine = this.mines[i];
      if (mine.armDelaySec > 0) {
        mine.armDelaySec = Math.max(0, mine.armDelaySec - dt);
      }
      if (!mine.isGrounded || Math.abs(mine.vx) > 2 || Math.abs(mine.vy) > 2) {
        mine.vy += GRAVITY_PX_PER_SEC_SQ * dt;
        const nextX = mine.x + mine.vx * dt;
        const nextY = mine.y + mine.vy * dt;
        if (nextY >= waterY) {
          this.mines.splice(i, 1);
          this.spawnWaterSplash(nextX, waterY);
          continue;
        }
        if (this.terrain.isSolid(nextX, nextY + 6)) {
          mine.vx *= 0.4;
          mine.vy = 0;
          mine.isGrounded = true;
        } else {
          mine.x = Math.max(10, Math.min(WORLD_WIDTH - 10, nextX));
          mine.y = nextY;
          mine.isGrounded = false;
        }
      } else if (!this.terrain.isSolid(mine.x, mine.y + 8)) {
        mine.isGrounded = false;
      }

      if (!mine.isTriggered && mine.armDelaySec <= 0) {
        for (const unit of this.fighters) {
          if (unit.isAlive && Math.hypot(unit.x - mine.x, unit.y - mine.y) < 34) {
            mine.isTriggered = true;
            this.audio?.play('mineTick', 0.9, 180);
            break;
          }
        }
      }

      if (mine.isTriggered) {
        const prevHalf = Math.floor(mine.fuseSec * 4);
        mine.fuseSec -= dt;
        if (Math.floor(mine.fuseSec * 4) !== prevHalf && mine.fuseSec > 0) {
          this.audio?.play('mineTick', 0.8, 120);
        }
        if (mine.fuseSec <= 0) {
          this.mines.splice(i, 1);
          this.explodeAt(mine.x, mine.y, 42, 45, 300);
        }
      }
    }
  }

  private updateCrates(dt: number): void {
    const waterY = this.getWaterY();
    for (let i = this.crates.length - 1; i >= 0; i -= 1) {
      const crate = this.crates[i];
      if (!crate.isGrounded) {
        crate.vy = Math.min(120, crate.vy + 180 * dt);
        const nextY = crate.y + crate.vy * dt;
        if (nextY >= waterY) {
          this.crates.splice(i, 1);
          this.spawnWaterSplash(crate.x, waterY);
          continue;
        }
        if (this.terrain.isSolid(crate.x, nextY + 12)) {
          crate.vy = 0;
          crate.isGrounded = true;
          this.audio?.play('crateImpact', 0.65);
        } else {
          crate.y = nextY;
        }
      } else if (!this.terrain.isSolid(crate.x, crate.y + 14)) {
        crate.isGrounded = false;
      }

      for (const unit of this.fighters) {
        if (unit.isAlive && Math.hypot(unit.x - crate.x, unit.y - crate.y) < 26) {
          this.collectCrate(unit, crate);
          this.crates.splice(i, 1);
          break;
        }
      }
    }
  }

  private collectCrate(unit: FighterUnit, crate: SupplyCrate): void {
    this.audio?.play('collect', 0.9);
    if (crate.kind === 'medkit') {
      const heal = crate.healAmount ?? 30;
      unit.hp = Math.min(unit.maxHp + 40, unit.hp + heal);
      this.floatingTexts.push({
        id: this.nextId('heal'),
        x: unit.x,
        y: unit.y - 30,
        text: `+${heal} HP`,
        color: '#22c55e',
        lifeSec: 1.5,
        maxLifeSec: 1.5,
      });
    } else if (crate.weaponId) {
      const teamAmmo = this.ammoByTeam[unit.teamIndex];
      if (teamAmmo && teamAmmo[crate.weaponId] !== INFINITE_AMMO) {
        teamAmmo[crate.weaponId] = (teamAmmo[crate.weaponId] ?? 0) + 1;
      }
      this.floatingTexts.push({
        id: this.nextId('wpn'),
        x: unit.x,
        y: unit.y - 30,
        text: `+1 ${WEAPON_MAP[crate.weaponId].shortName}`,
        color: '#fde047',
        lifeSec: 1.8,
        maxLifeSec: 1.8,
      });
    }
  }

  private updateBarrels(dt: number): void {
    const waterY = this.getWaterY();
    for (let i = this.barrels.length - 1; i >= 0; i -= 1) {
      const barrel = this.barrels[i];
      if (!barrel.isGrounded) {
        barrel.vy += GRAVITY_PX_PER_SEC_SQ * dt;
        const nextY = barrel.y + barrel.vy * dt;
        if (nextY >= waterY) {
          this.barrels.splice(i, 1);
          this.spawnWaterSplash(barrel.x, waterY);
          continue;
        }
        if (this.terrain.isSolid(barrel.x, nextY + 13)) {
          barrel.vy = 0;
          barrel.isGrounded = true;
        } else {
          barrel.y = nextY;
        }
      } else if (!this.terrain.isSolid(barrel.x, barrel.y + 15)) {
        barrel.isGrounded = false;
      }
    }
  }

  private updateGravestones(dt: number): void {
    const waterY = this.getWaterY();
    for (let i = this.gravestones.length - 1; i >= 0; i -= 1) {
      const stone = this.gravestones[i];
      if (!this.terrain.isSolid(stone.x, stone.y + 13)) {
        stone.vy += GRAVITY_PX_PER_SEC_SQ * dt;
        stone.y += stone.vy * dt;
        if (stone.y >= waterY) {
          this.gravestones.splice(i, 1);
        }
      } else {
        stone.vy = 0;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.lifeSec -= dt;
      if (particle.lifeSec <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      particle.vy += GRAVITY_PX_PER_SEC_SQ * particle.gravityScale * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.alpha = Math.max(0, particle.lifeSec / particle.maxLifeSec);
    }
  }

  private updateFloatingEffects(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const text = this.floatingTexts[i];
      text.lifeSec -= dt;
      text.y -= 24 * dt;
      if (text.lifeSec <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
    for (let i = this.speechBubbles.length - 1; i >= 0; i -= 1) {
      this.speechBubbles[i].lifeSec -= dt;
      if (this.speechBubbles[i].lifeSec <= 0) {
        this.speechBubbles.splice(i, 1);
      }
    }
  }

  private updateTurnFlow(dt: number): void {
    if (this.turnPhase === 'finished') {
      return;
    }

    if (this.turnPhase === 'aiming') {
      this.turnTimerSec -= dt;
      const wholeSec = Math.ceil(this.turnTimerSec);
      if (wholeSec <= 5 && wholeSec > 0 && wholeSec !== this.lastTimerWholeSec) {
        this.lastTimerWholeSec = wholeSec;
        this.audio?.play('timerTick', 0.85);
      }
      if (this.turnTimerSec <= 0) {
        this.turnTimerSec = 0;
        this.isCharging = false;
        this.chargeRatio = 0;
        this.rope.isAttached = false;
        this.jetpack.isActive = false;
        this.startResolvePhase();
      }
      return;
    }

    if (this.turnPhase === 'retreat') {
      this.retreatTimerSec -= dt;
      if (this.retreatTimerSec <= 0) {
        this.retreatTimerSec = 0;
        this.startResolvePhase();
      }
      return;
    }

    if (this.turnPhase === 'resolving') {
      if (this.isWorldSettled()) {
        this.resolveHoldSec += dt;
        if (this.resolveHoldSec >= 0.55) {
          const didTriggerDeathBlast = this.processDyingFighters();
          if (didTriggerDeathBlast) {
            this.resolveHoldSec = 0;
            return;
          }
          this.turnPhase = 'turn_transition';
          this.transitionTimerSec = 0.65;
        }
      } else {
        this.resolveHoldSec = 0;
      }
      return;
    }

    if (this.turnPhase === 'turn_transition') {
      this.transitionTimerSec -= dt;
      if (this.transitionTimerSec <= 0) {
        this.finishCurrentTurn();
      }
    }
  }

  private processDyingFighters(): boolean {
    for (const unit of this.fighters) {
      if (unit.isAlive && unit.hp <= 0) {
        unit.isAlive = false;
        this.gravestones.push({
          id: this.nextId('grave'),
          x: unit.x,
          y: unit.y,
          vy: -60,
          teamIndex: unit.teamIndex,
          unitName: unit.name,
        });
        this.audio?.play('wormPop', 0.9);
        this.explodeAt(unit.x, unit.y, 28, 20, 180, false);
        return true;
      }
    }
    return false;
  }

  private finishCurrentTurn(): void {
    const aliveTeams = new Set<number>();
    for (const unit of this.fighters) {
      if (unit.isAlive && unit.hp > 0) {
        aliveTeams.add(unit.teamIndex);
      }
    }

    if (aliveTeams.size <= 1) {
      const winnerTeam = aliveTeams.size === 1 ? Array.from(aliveTeams)[0] : -1;
      this.winnerTeam = winnerTeam;
      this.endReason = winnerTeam === -1 ? 'draw' : 'elimination';
      this.turnPhase = 'finished';
      this.audio?.play('crowdCheer', 0.95);
      this.queueOnlineTurnCommit(this.activeSlot, this.roundNumber, this.turnNumber + 1, this.waterRise, winnerTeam, this.endReason);
      return;
    }

    const scheme = getWormsSchemeSpec(this.config.schemeId);
    const nextTurnNumber = this.turnNumber + 1;
    let nextSlot = this.activeSlot;
    let nextRound = this.roundNumber;
    const seatCount = this.config.participants.length;

    for (let stepOffset = 1; stepOffset <= seatCount; stepOffset += 1) {
      const candidateSlot = (this.activeSlot + stepOffset) % seatCount;
      if (candidateSlot <= this.activeSlot) {
        nextRound = this.roundNumber + 1;
      }
      const hasAliveInSlot = this.fighters.some((unit) => unit.slotIndex === candidateSlot && unit.isAlive);
      if (hasAliveInSlot) {
        nextSlot = candidateSlot;
        break;
      }
    }

    let nextWaterRise = this.waterRise;
    if (nextRound >= scheme.suddenDeathRound) {
      if (!this.isSuddenDeath) {
        this.isSuddenDeath = true;
        this.showBanner('ВНЕЗАПНАЯ СМЕРТЬ! ВОДА ПОДНИМАЕТСЯ!', 3.2);
        this.audio?.play('suddenDeath', 1);
      }
      nextWaterRise = Math.min(280, this.waterRise + 18);
    }

    this.turnNumber = nextTurnNumber;
    this.roundNumber = nextRound;
    this.activeSlot = nextSlot;
    this.waterRise = nextWaterRise;
    this.wind = computeTurnWind(this.config.seed, nextTurnNumber);

    this.maybeSpawnTurnCrate(scheme.crateChancePerTurn);
    this.selectActiveUnitForCurrentSlot();

    this.turnTimerSec = scheme.turnTimeSec;
    this.lastTimerWholeSec = scheme.turnTimeSec;
    this.turnPhase = 'aiming';
    this.selectedWeaponId = 'bazooka';
    this.remainingShotsThisTurn = 1;
    this.isCharging = false;
    this.chargeRatio = 0;

    for (const unit of this.fighters) {
      unit.damageThisTurn = 0;
    }

    const activeParticipant = this.getActiveParticipant();
    if (activeParticipant) {
      this.showBanner(`ХОД: ${activeParticipant.name.toUpperCase()}`, 1.9);
    }

    this.queueOnlineTurnCommit(nextSlot, nextRound, nextTurnNumber, nextWaterRise, null, null);
  }

  private queueOnlineTurnCommit(
    nextActiveSlot: number,
    nextRoundNumber: number,
    nextTurnNumber: number,
    nextWaterRise: number,
    winnerTeam: number | null,
    reason: string | null,
  ): void {
    const ops = [...this.turnTerrainOps];
    this.turnTerrainOps = [];
    if (!this.config.isOnline) {
      return;
    }
    this.pendingCommitEvent = {
      nextActiveSlot,
      nextRoundNumber,
      nextTurnNumber,
      nextWaterRise,
      winnerTeam,
      reason,
      snapshot: this.exportSnapshot(),
      terrainOps: ops,
    };
  }

  private maybeSpawnTurnCrate(chance: number): void {
    if (this.crates.length >= 4) {
      return;
    }
    const crateRng = new SeededRandom(this.config.seed ^ Math.imul(this.turnNumber, 48271));
    if (crateRng.next() > chance) {
      return;
    }
    const dropX = crateRng.int(220, WORLD_WIDTH - 220);
    const isMedkit = crateRng.next() < 0.42;
    this.crates.push({
      id: this.nextId('crate'),
      kind: isMedkit ? 'medkit' : 'weapon',
      x: dropX,
      y: 36,
      vy: 30,
      isGrounded: false,
      healAmount: isMedkit ? 30 : undefined,
      weaponId: isMedkit ? undefined : crateRng.pick(CRATE_REWARD_WEAPONS),
    });
  }

  private selectActiveUnitForCurrentSlot(): void {
    const slotUnits = this.fighters.filter((unit) => unit.slotIndex === this.activeSlot && unit.isAlive);
    if (slotUnits.length === 0) {
      this.activeUnitId = null;
      return;
    }
    const cursor = this.activeUnitBySlot[this.activeSlot] ?? 0;
    const chosen = slotUnits[cursor % slotUnits.length];
    this.activeUnitBySlot[this.activeSlot] = (cursor + 1) % slotUnits.length;
    this.activeUnitId = chosen.id;
    this.cameraFocusX = chosen.x;
    this.cameraFocusY = chosen.y;
  }

  private beginRetreatOrResolve(retreatSec: number): void {
    this.rope.isAttached = false;
    this.jetpack.isActive = false;
    if (retreatSec > 0) {
      this.turnPhase = 'retreat';
      this.retreatTimerSec = retreatSec;
    } else {
      this.startResolvePhase();
    }
  }

  private startResolvePhase(): void {
    this.turnPhase = 'resolving';
    this.resolveHoldSec = 0;
    this.isCharging = false;
    this.chargeRatio = 0;
  }

  private isWorldSettled(): boolean {
    if (this.projectiles.length > 0 || this.pendingUziShots.length > 0 || this.pendingAirstrikes.length > 0) {
      return false;
    }
    if (this.blowtorch.isActive || this.drill.isActive) {
      return false;
    }
    for (const mine of this.mines) {
      if (mine.isTriggered) {
        return false;
      }
    }
    for (const unit of this.fighters) {
      if (unit.isAlive && (!unit.isGrounded || Math.abs(unit.vx) > 15 || Math.abs(unit.vy) > 15)) {
        return false;
      }
    }
    return true;
  }

  private isToolBusy(): boolean {
    return this.blowtorch.isActive || this.drill.isActive || this.rope.isAttached || this.jetpack.isActive;
  }

  private tryAttachRope(unit: FighterUnit, angleRad: number): boolean {
    const endX = unit.x + Math.cos(angleRad) * 340;
    const endY = unit.y - 6 + Math.sin(angleRad) * 340;
    const hit = this.terrain.raycast(unit.x, unit.y - 6, endX, endY, 3);
    this.audio?.play('ninjaRopeFire', 0.85);
    if (!hit.hit || hit.distance < 22) {
      return false;
    }
    this.rope = {
      isAttached: true,
      anchorX: hit.x,
      anchorY: hit.y,
      length: Math.max(28, hit.distance),
      unitId: unit.id,
    };
    unit.isGrounded = false;
    unit.vy = Math.min(unit.vy, -80);
    this.audio?.play('ninjaRopeImpact', 0.85);
    return true;
  }

  private findFighterCollision(x: number, y: number, radius: number, ignoreUnitId: string | null): FighterUnit | null {
    for (const unit of this.fighters) {
      if (!unit.isAlive || unit.id === ignoreUnitId) {
        continue;
      }
      if (Math.hypot(unit.x - x, unit.y - y) <= radius) {
        return unit;
      }
    }
    return null;
  }

  private estimateTerrainNormal(cx: number, cy: number): { x: number; y: number } {
    let nx = 0;
    let ny = 0;
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        if (dx === 0 && dy === 0) {
          continue;
        }
        if (this.terrain.isSolid(cx + dx, cy + dy)) {
          nx -= dx;
          ny -= dy;
        }
      }
    }
    const len = Math.hypot(nx, ny);
    if (len < 0.01) {
      return { x: 0, y: -1 };
    }
    return { x: nx / len, y: ny / len };
  }

  private spawnExplosionParticles(cx: number, cy: number, radius: number, primaryColor: string): void {
    const count = Math.min(44, Math.max(14, Math.round(radius * 0.65)));
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: radius * 1.15,
      color: primaryColor,
      alpha: 0.9,
      lifeSec: 0.24,
      maxLifeSec: 0.24,
      gravityScale: 0,
      kind: 'ring',
    });

    for (let i = 0; i < count; i += 1) {
      const angle = this.rng.next() * Math.PI * 2;
      const speed = 50 + this.rng.next() * (radius * 4.8);
      const isDebris = i % 3 === 0;
      const isSmoke = i % 3 === 1;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isDebris ? 85 : 20),
        size: isSmoke ? 7 + this.rng.next() * 8 : 3 + this.rng.next() * 4,
        color: isDebris ? '#475569' : isSmoke ? '#94a3b8' : i % 2 === 0 ? primaryColor : '#fef08a',
        alpha: 0.95,
        lifeSec: isSmoke ? 0.65 + this.rng.next() * 0.45 : 0.4 + this.rng.next() * 0.4,
        maxLifeSec: isSmoke ? 1.1 : 0.8,
        gravityScale: isDebris ? 0.95 : isSmoke ? -0.15 : 0.35,
        kind: isDebris ? 'debris' : isSmoke ? 'smoke' : 'fire',
      });
    }
  }

  private spawnWaterSplash(x: number, waterY: number): void {
    const mapSpec = getDonbassMapSpec(this.config.mapId);
    for (let i = 0; i < 20; i += 1) {
      this.particles.push({
        x: x + (this.rng.next() - 0.5) * 18,
        y: waterY - 2,
        vx: (this.rng.next() - 0.5) * 160,
        vy: -120 - this.rng.next() * 210,
        size: 3.5 + this.rng.next() * 3.5,
        color: i % 2 === 0 ? mapSpec.foamColor : mapSpec.waterTopColor,
        alpha: 0.95,
        lifeSec: 0.55 + this.rng.next() * 0.35,
        maxLifeSec: 0.9,
        gravityScale: 0.9,
        kind: 'splash',
      });
    }
  }

  private spawnTeleportBurst(x: number, y: number): void {
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * 110,
        vy: Math.sin(angle) * 110,
        size: 4,
        color: i % 2 === 0 ? '#c084fc' : '#38bdf8',
        alpha: 1,
        lifeSec: 0.45,
        maxLifeSec: 0.45,
        gravityScale: 0,
        kind: 'spark',
      });
    }
  }

  private updateCameraFocus(dt: number): void {
    let targetX = this.cameraFocusX;
    let targetY = this.cameraFocusY;
    if (this.projectiles.length > 0) {
      const tracked = this.projectiles[0];
      targetX = tracked.x;
      targetY = tracked.y;
    } else {
      const activeUnit = this.getActiveUnit();
      if (activeUnit) {
        targetX = activeUnit.x;
        targetY = activeUnit.y;
      }
    }
    const lerp = Math.min(1, dt * 6);
    this.cameraFocusX += (targetX - this.cameraFocusX) * lerp;
    this.cameraFocusY += (targetY - this.cameraFocusY) * lerp;
  }

  private showSpeech(unitId: string, text: string): void {
    const existing = this.speechBubbles.find((bubble) => bubble.unitId === unitId);
    if (existing) {
      existing.text = text;
      existing.lifeSec = 2.4;
      return;
    }
    this.speechBubbles.push({ unitId, text, lifeSec: 2.4 });
  }

  private showBanner(text: string, durationSec: number): void {
    this.bannerText = text;
    this.bannerTimerSec = durationSec;
  }

  private countAliveTeams(): number {
    const aliveTeams = new Set<number>();
    for (const fighter of this.fighters) {
      if (fighter.isAlive && fighter.hp > 0) {
        aliveTeams.add(fighter.teamIndex);
      }
    }
    return aliveTeams.size;
  }

  private nextId(prefix: string): string {
    const value = `${prefix}_${this.nextEntitySeq}`;
    this.nextEntitySeq += 1;
    return value;
  }
}

function normalizeAngle(angle: number): number {
  let result = angle;
  while (result > Math.PI) {
    result -= Math.PI * 2;
  }
  while (result < -Math.PI) {
    result += Math.PI * 2;
  }
  return result;
}
