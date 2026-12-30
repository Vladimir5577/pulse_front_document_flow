import {
  ORE_BY_KIND,
  ORE_ORDER,
  PICKAXE_BY_ID,
} from './catalogData';
import {
  computeDerivedStats,
  computeNextLevelXp,
  createZeroOreRecord,
  hasArtifact,
  hasTalent,
  rollArtifactDrop,
  rollRockOreSpawn,
  rollSessionPotions,
  smeltOresToBars,
} from './formulas';
import type { KeepOnMiningAudio } from './sound';
import type {
  ActiveSessionPotions,
  ArtifactId,
  DerivedStats,
  GameSaveData,
  MiningAreaShape,
  OreKind,
  SessionSummary,
} from './types';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const FIELD_LEFT = 150;
export const FIELD_RIGHT = 1130;
export const FIELD_TOP = 126;
export const FIELD_BOTTOM = 670;
export const TILE_ROW_COUNT = 14;
export const PORTRAIT_VISIBLE_WORLD_WIDTH = FIELD_RIGHT - FIELD_LEFT + 52;

export function computeWorldViewportTransform(
  canvasWidth: number,
  canvasHeight: number,
): { scale: number; offsetX: number; offsetY: number } {
  const visibleWorldWidth =
    canvasWidth < canvasHeight ? PORTRAIT_VISIBLE_WORLD_WIDTH : WORLD_WIDTH;
  const scale = Math.min(canvasWidth / visibleWorldWidth, canvasHeight / WORLD_HEIGHT);
  return {
    scale,
    offsetX: (canvasWidth - WORLD_WIDTH * scale) / 2,
    offsetY: (canvasHeight - WORLD_HEIGHT * scale) / 2,
  };
}

export type RockEntity = {
  id: number;
  x: number;
  y: number;
  rowIndex: number;
  baseScale: number;
  scaleX: number;
  scaleY: number;
  spawnDelay: number;
  spawnAnim: number;
  recoilElapsed: number;
  recoilDuration: number;
  flashTimer: number;
  flipped: boolean;
  hp: number;
  maxHp: number;
  oreKind: OreKind;
  tier: 'normal' | 'chunk' | 'full' | 'chest' | 'goldenChest' | 'bigRock';
  artifactId: ArtifactId | null;
  broken: boolean;
  hitByFire: boolean;
  minedWithHammer: boolean;
};

export type PickaxeSwingEntity = {
  id: number;
  x: number;
  y: number;
  impactX: number;
  impactY: number;
  targetRockId: number;
  side: 'left' | 'right';
  elapsed: number;
  hitTime: number;
  duration: number;
  hitDone: boolean;
  isHammer: boolean;
  scale: number;
  spriteKey: string;
};

export type OreDropEntity = {
  startX: number;
  startY: number;
  x: number;
  y: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  oreKind: OreKind;
  oreValue: number;
  stage: 'delay' | 'pop' | 'hover' | 'fly';
  stageElapsed: number;
  delayDuration: number;
  popDuration: number;
  hoverDuration: number;
  flyDuration: number;
  targetScale: number;
  currentScale: number;
  rotation: number;
};

export type ParticleEntity = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  color: string;
  alpha: number;
  elapsed: number;
  duration: number;
  kind: 'shard' | 'spark' | 'ring';
};

export type FloatingTextEntity = {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  elapsed: number;
  duration: number;
};

export type LightningBeamEntity = {
  x: number;
  y: number;
  radius: number;
  variant: 'sec' | 'hit';
  elapsed: number;
  duration: number;
};

export type SparkEntity = {
  x: number;
  y: number;
  angle: number;
  elapsed: number;
  duration: number;
};

export type DynamiteEntity = {
  x: number;
  y: number;
  radius: number;
  fuseLeft: number;
  exploded: boolean;
  explodeElapsed: number;
  explodeDuration: number;
  isClusterMini: boolean;
  onlyExplosion: boolean;
  clusterPending: number;
  clusterDone: boolean;
};

export type PlasmaBallEntity = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  elapsed: number;
  duration: number;
  damageTick: number;
  splitTick: number;
  isSmall: boolean;
};

export type FlyingCircleEntity = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  elapsed: number;
  duration: number;
  pulseTimer: number;
};

export type FlowerEntity = {
  x: number;
  y: number;
  variant: 1 | 2;
};

export type CampfireEntity = {
  x: number;
  y: number;
  radius: number;
  burnTimer: number;
};

export type SessionHudSnapshot = {
  isBigRockMode: boolean;
  timeLeft: number;
  totalTime: number;
  rocksLeft: number;
  bigRockHp: number;
  bigRockMaxHp: number;
  oresGathered: Record<OreKind, number>;
  orePulseTimers: Record<OreKind, number>;
  level: number;
  currentXp: number;
  xpNeedForNextLevel: number;
  xpThisRound: number;
  totalTalentPoints: number;
  potions: ActiveSessionPotions;
  flowersCount: number;
  isGoldenCursor: boolean;
  isEnergyActive: boolean;
  isInflateActive: boolean;
  areaShape: MiningAreaShape;
  bannerText: string | null;
  levelUpToast: string | null;
};

export class MiningSessionSimulation {
  readonly isBigRockMode: boolean;
  readonly save: GameSaveData;
  readonly potions: ActiveSessionPotions;
  readonly stats: DerivedStats;
  readonly audio: KeepOnMiningAudio;

  rocks: RockEntity[] = [];
  swings: PickaxeSwingEntity[] = [];
  oreDrops: OreDropEntity[] = [];
  particles: ParticleEntity[] = [];
  floatingTexts: FloatingTextEntity[] = [];
  beams: LightningBeamEntity[] = [];
  sparks: SparkEntity[] = [];
  dynamites: DynamiteEntity[] = [];
  plasmaBalls: PlasmaBallEntity[] = [];
  flyingCircles: FlyingCircleEntity[] = [];
  flowers: FlowerEntity[] = [];
  campfire: CampfireEntity | null = null;

  cursorX = WORLD_WIDTH / 2;
  cursorY = WORLD_HEIGHT / 2;
  pointerActive = false;
  areaShape: MiningAreaShape = 'circle';
  isGoldenCursor = false;

  timeElapsed = 0;
  timeLimit: number;
  phase: 'intro' | 'playing' | 'outro' | 'finished' = 'intro';
  introTimer = 1.24;
  outroTimer = 0.9;
  waveProgress = 0;
  tileRowWaveElapsed: number[] = Array.from({ length: TILE_ROW_COUNT }, () => -1);
  shakeMagnitude = 0;
  bannerText: string | null = 'НАЧАТЬ ДОБЫЧУ!';
  bannerAnimProgress = 0;
  levelUpToast: string | null = null;
  levelUpToastTimer = 0;

  oresGathered: Record<OreKind, number> = createZeroOreRecord();
  displayedOresGathered: Record<OreKind, number> = createZeroOreRecord();
  orePulseTimers: Record<OreKind, number> = createZeroOreRecord();
  xpThisRound = 0;
  levelsGained = 0;
  talentPointsGained = 0;
  rocksMinedThisSession = 0;
  artifactSpawnedInSession: ArtifactId | null = null;
  artifactCollectedInSession: ArtifactId | null = null;
  goldenChestShouldSpawn = false;
  goldenChestSpawned = false;
  goldenChestRockIndex = -1;

  private nextEntityId = 1;
  private initialRocksSpawnedCount = 0;
  private readonly rockByIdLookup = new Map<number, RockEntity>();
  private readonly prefersReducedMotion: boolean;
  private introWaveRowTriggered = 0;
  private introWaveClock = 0;
  private introRocksDistributed = 0;
  private minePulseTimer = 0;
  private oneSecondTimer = 0;
  private autoRockTimer = 0;
  private diceRockTimer = 0;
  private autoPickaxeTimer = 0;
  private rocksMinedCounter = 0;
  private goldSackCounter = 0;
  private inflateTimeLeft = 0;
  private energyTimeLeft = 0;
  private pulseAnimClock = 0;
  private zeusBurstRemaining = 0;
  private zeusBurstTimer = 0;
  private pendingBigRockVictory = false;
  private summaryBuilt: SessionSummary | null = null;
  private oreHudTargets: Partial<Record<OreKind, { tx: number; ty: number }>> = {};

  constructor(save: GameSaveData, audio: KeepOnMiningAudio, isBigRockMode: boolean) {
    this.isBigRockMode = isBigRockMode;
    this.save = save;
    this.audio = audio;
    this.potions = isBigRockMode
      ? { oreValueBonus: 0, pickaxeStatsBonus: 0, xpBonus: 0, doubleChanceBonus: 0, activeKinds: [] }
      : rollSessionPotions(save);
    this.stats = computeDerivedStats(save, this.potions);
    this.timeLimit = isBigRockMode ? 9999 : this.stats.mineSessionTime;
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (!isBigRockMode) {
      this.save.stats.miningSessions += 1;
      if (hasTalent(save, 'potionChugger')) {
        this.save.stats.potionsDrank += 4;
      } else if (hasTalent(save, 'potionDrinker')) {
        this.save.stats.potionsDrank += 1;
      }
      if (hasTalent(save, 'shapeShifter')) {
        const shapes: MiningAreaShape[] = ['circle', 'square', 'hexagon'];
        this.areaShape = shapes[Math.floor(Math.random() * shapes.length)];
      }
      if (hasTalent(save, 'goldenTouch') && Math.random() * 100 < 25) {
        this.isGoldenCursor = true;
        this.save.stats.midasTouchSessions += 1;
      }
      if (hasTalent(save, 'goldenChests') && Math.random() < 0.5) {
        this.goldenChestShouldSpawn = true;
        this.goldenChestRockIndex = Math.floor(
          Math.random() * Math.max(1, this.stats.totalRocksToSpawn),
        );
      }
      if (hasTalent(save, 'springSeason')) {
        const count = 2 + Math.floor(Math.random() * 16);
        for (let i = 0; i < count; i += 1) {
          this.flowers.push({
            x: FIELD_LEFT + 35 + Math.random() * (FIELD_RIGHT - FIELD_LEFT - 70),
            y: FIELD_TOP + 35 + Math.random() * (FIELD_BOTTOM - FIELD_TOP - 70),
            variant: Math.random() < 0.5 ? 1 : 2,
          });
        }
        this.save.stats.flowersSpawned += count;
      }
      if (hasTalent(save, 'camper')) {
        this.campfire = {
          x: FIELD_LEFT + 140 + Math.random() * (FIELD_RIGHT - FIELD_LEFT - 280),
          y: FIELD_TOP + 120 + Math.random() * (FIELD_BOTTOM - FIELD_TOP - 240),
          radius: 76,
          burnTimer: 0.28,
        };
        this.save.stats.campfiresSpawned += 1;
      }
    }

    this.spawnInitialRocks();
    this.audio.play('startMining', { minGapMs: 200, pitchSpread: 0.02 });
  }

  private getEquippedPickaxeSprite(): string {
    const pickaxe = PICKAXE_BY_ID[this.save.equippedPickaxeId] ?? PICKAXE_BY_ID[1];
    const skinIdx = this.save.pickaxeSkins[pickaxe.id] ?? 0;
    return pickaxe.skinSprites[skinIdx] ?? pickaxe.skinSprites[0];
  }

  private insertRockSortedByY(rock: RockEntity): void {
    let low = 0;
    let high = this.rocks.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (this.rocks[mid].y <= rock.y) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    this.rocks.splice(low, 0, rock);
  }

  private spawnInitialRocks(): void {
    if (this.isBigRockMode) {
      this.introTimer = 0.65;
      this.insertRockSortedByY({
        id: this.nextEntityId++,
        x: WORLD_WIDTH / 2,
        y: WORLD_HEIGHT / 2 + 14,
        rowIndex: 7,
        baseScale: 1,
        scaleX: 0.01,
        scaleY: 0.01,
        spawnDelay: 0.1,
        spawnAnim: 0,
        recoilElapsed: 0,
        recoilDuration: 0,
        flashTimer: 0,
        flipped: false,
        hp: 3500,
        maxHp: 3500,
        oreKind: 'gold',
        tier: 'bigRock',
        artifactId: null,
        broken: false,
        hitByFire: false,
        minedWithHammer: false,
      });
      return;
    }

    this.introWaveRowTriggered = 0;
    this.introWaveClock = 0;
    this.introRocksDistributed = 0;
    this.initialRocksSpawnedCount = 0;
    this.triggerIntroWaveRow(0);
    this.introWaveRowTriggered = 1;
  }

  private triggerIntroWaveRow(rowIndex: number): void {
    if (rowIndex < 0 || rowIndex >= TILE_ROW_COUNT) {
      return;
    }
    this.tileRowWaveElapsed[rowIndex] = 0;
    if (rowIndex % 3 === 0) {
      this.audio.play('woosh', { minGapMs: 90, pitchSpread: 0.08, volume: 0.25 });
    }
    const total = this.stats.totalRocksToSpawn;
    const basePerRow = Math.floor(total / TILE_ROW_COUNT);
    const remainder = total % TILE_ROW_COUNT;
    let count = basePerRow;
    if (rowIndex < remainder) {
      count += 1;
    }
    if (rowIndex === TILE_ROW_COUNT - 1) {
      count = Math.max(0, total - this.introRocksDistributed);
    }
    this.introRocksDistributed += count;
    for (let i = 0; i < count; i += 1) {
      this.spawnOneRockInRow(rowIndex, true);
    }
  }

  private spawnOneRock(isInitial: boolean): void {
    const rowIndex = Math.floor(Math.random() * TILE_ROW_COUNT);
    this.spawnOneRockInRow(rowIndex, isInitial);
  }

  private spawnOneRockInRow(rowIndex: number, isInitial: boolean): void {
    if (this.isBigRockMode || this.rocks.length >= 430) {
      return;
    }
    this.save.stats.totalRocksSpawned += 1;
    const rowHeight = (FIELD_BOTTOM - FIELD_TOP - 36) / TILE_ROW_COUNT;
    const rowCenterY = FIELD_TOP + 22 + (rowIndex + 0.5) * rowHeight;
    const x = FIELD_LEFT + 34 + Math.random() * (FIELD_RIGHT - FIELD_LEFT - 68);
    const y = Math.max(
      FIELD_TOP + 24,
      Math.min(FIELD_BOTTOM - 22, rowCenterY + (Math.random() - 0.5) * rowHeight * 0.85),
    );

    if (!isInitial) {
      this.spawnImpactRing(x, y + 8, '#e2e8f0', 28);
    }

    const currentInitialRockIndex = isInitial ? this.initialRocksSpawnedCount++ : -1;
    const rolledSpawn = rollRockOreSpawn(this.stats);
    const oreKind: OreKind = rolledSpawn.oreKind;
    let tier: RockEntity['tier'] = rolledSpawn.tier;

    if (hasTalent(this.save, 'chests') && Math.random() * 100 < 0.6) {
      tier = 'chest';
    }
    if (
      isInitial &&
      hasTalent(this.save, 'goldenChests') &&
      this.goldenChestShouldSpawn &&
      !this.goldenChestSpawned &&
      currentInitialRockIndex === this.goldenChestRockIndex
    ) {
      tier = 'goldenChest';
      this.goldenChestSpawned = true;
    }

    let artifactId: ArtifactId | null = null;
    if (!this.artifactSpawnedInSession && tier !== 'chest' && tier !== 'goldenChest') {
      const dropped = rollArtifactDrop(this.save);
      if (dropped) {
        artifactId = dropped;
        this.artifactSpawnedInSession = dropped;
      }
    }

    const baseScale = 0.86 + Math.random() * 0.26;
    this.insertRockSortedByY({
      id: this.nextEntityId++,
      x,
      y,
      rowIndex,
      baseScale,
      scaleX: 0.001,
      scaleY: 0.001,
      spawnDelay: isInitial ? 0.14 : 0.04,
      spawnAnim: 0,
      recoilElapsed: 0,
      recoilDuration: 0,
      flashTimer: 0,
      flipped: Math.random() < 0.5,
      hp: this.stats.rockHp,
      maxHp: this.stats.rockHp,
      oreKind,
      tier,
      artifactId,
      broken: false,
      hitByFire: false,
      minedWithHammer: false,
    });
  }

  getCurrentMiningRadius(): number {
    let radius = this.stats.miningAreaRadius;
    if (this.inflateTimeLeft > 0) {
      radius *= 1.4;
    }
    if (this.stats.pulsingMiningArea) {
      const wave = 1 + 0.22 + 0.23 * Math.sin(this.pulseAnimClock * 3.1);
      radius *= wave;
    }
    return radius;
  }

  private isInsideMiningArea(
    px: number,
    py: number,
    cx: number,
    cy: number,
    radius: number,
    shape: MiningAreaShape,
  ): boolean {
    const dx = Math.abs(px - cx);
    const dy = Math.abs(py - cy);
    if (shape === 'square') {
      return dx <= radius * 1.06 && dy <= radius * 1.06;
    }
    if (shape === 'hexagon') {
      const r = radius * 1.1;
      if (dx > r || dy > r * 0.88) {
        return false;
      }
      return dx * 0.5 + dy * 0.866 <= r * 0.88;
    }
    return dx * dx + dy * dy <= radius * radius;
  }

  setPointer(x: number, y: number, active: boolean): void {
    this.cursorX = Math.max(0, Math.min(WORLD_WIDTH, x));
    this.cursorY = Math.max(0, Math.min(WORLD_HEIGHT, y));
    this.pointerActive = active;
  }

  setOreHudTargets(targets: Partial<Record<OreKind, { tx: number; ty: number }>>): void {
    this.oreHudTargets = { ...targets };
    for (const drop of this.oreDrops) {
      const nextTarget = targets[drop.oreKind];
      if (nextTarget) {
        drop.targetX = nextTarget.tx;
        drop.targetY = nextTarget.ty;
      }
    }
  }

  requestEarlyEnd(): void {
    if (this.isBigRockMode || this.phase === 'outro' || this.phase === 'finished') {
      return;
    }
    this.beginOutro();
  }

  private beginOutro(): void {
    this.phase = 'outro';
    this.outroTimer = 0.85;
    this.bannerText = 'ВРЕМЯ ВЫШЛО!';
    this.audio.play('outOfTime', { minGapMs: 200, pitchSpread: 0.02 });
  }

  getSummary(): SessionSummary | null {
    return this.summaryBuilt;
  }

  isBigRockBroken(): boolean {
    return this.pendingBigRockVictory;
  }

  isInflateActive(): boolean {
    return this.inflateTimeLeft > 0;
  }

  isEnergyActive(): boolean {
    return this.energyTimeLeft > 0;
  }

  step(dt: number): void {
    const delta = Math.min(dt, 0.05);
    this.pulseAnimClock += delta;
    if (this.shakeMagnitude > 0) {
      this.shakeMagnitude = Math.max(0, this.shakeMagnitude - delta * 26);
    }
    if (this.levelUpToastTimer > 0) {
      this.levelUpToastTimer = Math.max(0, this.levelUpToastTimer - delta);
      if (this.levelUpToastTimer <= 0) {
        this.levelUpToast = null;
      }
    }

    this.updateVisualEntities(delta);

    if (this.phase === 'intro') {
      this.introTimer -= delta;
      this.bannerAnimProgress = Math.min(1, this.bannerAnimProgress + delta / 0.25);
      if (!this.isBigRockMode && this.introWaveRowTriggered < TILE_ROW_COUNT) {
        this.introWaveClock += delta;
        while (
          this.introWaveRowTriggered < TILE_ROW_COUNT &&
          this.introWaveClock >= this.introWaveRowTriggered * 0.065
        ) {
          this.triggerIntroWaveRow(this.introWaveRowTriggered);
          this.introWaveRowTriggered += 1;
        }
      }
      this.waveProgress = Math.min(1, 1 - Math.max(0, this.introTimer) / 1.24);
      if (this.introTimer <= 0) {
        this.phase = 'playing';
        this.bannerText = null;
      }
      return;
    }

    if (this.phase === 'outro') {
      this.outroTimer -= delta;
      if (this.outroTimer <= 0 && this.oreDrops.length === 0) {
        this.finishSession();
      } else if (this.outroTimer <= -0.35) {
        for (const drop of this.oreDrops) {
          this.displayedOresGathered[drop.oreKind] = this.oresGathered[drop.oreKind];
        }
        this.oreDrops.length = 0;
        this.finishSession();
      }
      return;
    }

    if (this.phase === 'finished') {
      return;
    }

    if (!this.isBigRockMode) {
      this.timeElapsed += delta;
      if (this.timeElapsed >= this.timeLimit) {
        this.timeElapsed = this.timeLimit;
        this.beginOutro();
        return;
      }
    }

    if (this.inflateTimeLeft > 0) {
      this.inflateTimeLeft = Math.max(0, this.inflateTimeLeft - delta);
    }
    if (this.energyTimeLeft > 0) {
      this.energyTimeLeft = Math.max(0, this.energyTimeLeft - delta);
    }

    const effectiveMineInterval =
      this.energyTimeLeft > 0 ? this.stats.pickaxeMineTime * 0.5 : this.stats.pickaxeMineTime;
    this.minePulseTimer += delta;
    if (this.minePulseTimer >= effectiveMineInterval) {
      this.minePulseTimer -= effectiveMineInterval;
      this.triggerAreaMiningPulse(this.cursorX, this.cursorY, this.getCurrentMiningRadius(), this.areaShape);
    }

    if (!this.isBigRockMode && this.stats.hasSpawnXRockEveryXSecond) {
      this.autoRockTimer += delta;
      if (this.autoRockTimer >= this.stats.spawnXRockEveryXSecond) {
        this.autoRockTimer -= this.stats.spawnXRockEveryXSecond;
        this.spawnOneRock(false);
      }
    }

    if (!this.isBigRockMode && hasArtifact(this.save, 'ancientDice')) {
      const diceInterval = 0.7 / this.stats.artifactMultiplier;
      this.diceRockTimer += delta;
      if (this.diceRockTimer >= diceInterval) {
        this.diceRockTimer -= diceInterval;
        this.spawnOneRock(false);
      }
    }

    if (!this.isBigRockMode && this.stats.hasSpawnPickaxeEverySecond) {
      this.autoPickaxeTimer += delta;
      if (this.autoPickaxeTimer >= this.stats.spawnPickaxeEverySecond) {
        this.autoPickaxeTimer -= this.stats.spawnPickaxeEverySecond;
        this.spawnPickaxeOnRandomRock();
      }
    }

    if (this.zeusBurstRemaining > 0) {
      this.zeusBurstTimer -= delta;
      if (this.zeusBurstTimer <= 0) {
        this.zeusBurstTimer = 0.065;
        this.zeusBurstRemaining -= 1;
        this.spawnLightningOnRandomRock(Math.random() < 0.5 ? 'sec' : 'hit');
      }
    }

    this.oneSecondTimer += delta;
    if (this.oneSecondTimer >= 1) {
      this.oneSecondTimer -= 1;
      this.runOneSecondTicks();
    }

    if (this.campfire && !this.isBigRockMode) {
      this.campfire.burnTimer -= delta;
      if (this.campfire.burnTimer <= 0) {
        this.campfire.burnTimer = 0.34;
        const cf = this.campfire;
        for (const rock of [...this.rocks]) {
          if (rock.tier === 'bigRock') continue;
          const dx = rock.x - cf.x;
          const dy = rock.y - cf.y;
          if (dx * dx + dy * dy <= cf.radius * cf.radius) {
            rock.hitByFire = true;
            this.damageRock(rock, this.stats.pickaxePower * 10000, false, true);
          }
        }
      }
    }

    this.updateSwings(delta);
    this.updateDynamites(delta);
    this.updatePlasmaBalls(delta);
    this.updateFlyingCircles(delta);

    if (this.isBigRockMode && this.rocks.length === 0) {
      this.pendingBigRockVictory = true;
      this.phase = 'finished';
    }
  }

  private runOneSecondTicks(): void {
    if (!this.isBigRockMode) {
      this.save.stats.timeSpentMining += 1;
    }

    if (
      !this.isBigRockMode &&
      this.stats.chanceToAdd1SecEverySec > 0 &&
      Math.random() * 100 < this.stats.chanceToAdd1SecEverySec
    ) {
      this.timeElapsed = Math.max(0, this.timeElapsed - 1);
      this.spawnFloatingText(FIELD_RIGHT - 40, 62, '+1 сек', '#86efac', 1.05);
    }

    if (
      !this.isBigRockMode &&
      hasTalent(this.save, 'bigMiningArea') &&
      this.inflateTimeLeft <= 0 &&
      Math.random() * 100 < 7
    ) {
      this.inflateTimeLeft = 3;
      this.save.stats.inflateBurstTriggers += 1;
      this.spawnFloatingText(this.cursorX, this.cursorY - 50, 'РАСШИРЕНИЕ +40%!', '#38bdf8', 1.15);
    }

    if (
      !this.isBigRockMode &&
      hasTalent(this.save, 'energyDrinker') &&
      this.energyTimeLeft <= 0 &&
      Math.random() * 100 < 7
    ) {
      this.energyTimeLeft = 3;
      this.save.stats.energyDrinksDrank += 1;
      this.spawnFloatingText(this.cursorX, this.cursorY - 72, 'ЭНЕРГЕТИК 2X!', '#4ade80', 1.15);
    }

    if (
      !this.isBigRockMode &&
      hasTalent(this.save, 'zeus') &&
      this.zeusBurstRemaining <= 0 &&
      Math.random() * 100 < 5
    ) {
      this.zeusBurstRemaining = 10;
      this.zeusBurstTimer = 0;
      this.save.stats.zeusTriggers += 1;
      this.spawnFloatingText(WORLD_WIDTH / 2, 110, 'ГНЕВ ЗЕВСА!', '#60a5fa', 1.35);
    }

    if (
      this.stats.lightningChancePerSec > 0 &&
      Math.random() * 100 < this.stats.lightningChancePerSec * this.stats.allProjectileTriggerMult
    ) {
      this.spawnLightningOnRandomRock('sec');
    }

    if (
      !this.isBigRockMode &&
      this.stats.plasmaChancePerSec > 0 &&
      this.plasmaBalls.length < 18 &&
      Math.random() * 100 < this.stats.plasmaChancePerSec * this.stats.allProjectileTriggerMult
    ) {
      this.spawnPlasmaBall(false);
    }

    if (
      !this.isBigRockMode &&
      this.stats.shootCircleChance > 0 &&
      this.flyingCircles.length < 8 &&
      Math.random() * 100 < this.stats.shootCircleChance
    ) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 175;
      this.flyingCircles.push({
        x: this.cursorX,
        y: this.cursorY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: this.stats.miningAreaRadius * 0.72,
        elapsed: 0,
        duration: 4.5,
        pulseTimer: 0,
      });
    }
  }

  private triggerAreaMiningPulse(
    cx: number,
    cy: number,
    radius: number,
    shape: MiningAreaShape,
  ): void {
    const maxSwings = 140;
    for (const rock of this.rocks) {
      if (this.swings.length >= maxSwings) {
        break;
      }
      if (rock.spawnAnim < 0.85) {
        continue;
      }
      const hitRadius = rock.tier === 'bigRock' ? radius + 95 : radius + 16;
      if (this.isInsideMiningArea(rock.x, rock.y, cx, cy, hitRadius, shape)) {
        this.spawnPickaxeSwing(rock);
      }
    }
  }

  private spawnPickaxeOnRandomRock(): void {
    if (this.rocks.length === 0 || this.swings.length >= 160) {
      return;
    }
    const rock = this.rocks[Math.floor(Math.random() * this.rocks.length)];
    if (rock && rock.spawnAnim >= 0.85) {
      this.spawnPickaxeSwing(rock);
    }
  }

  private spawnPickaxeSwing(rock: RockEntity): void {
    const isHammer =
      !this.isBigRockMode &&
      hasTalent(this.save, 'itsHammerTime') &&
      Math.random() * 100 < 0.4;
    if (isHammer) {
      this.save.stats.hammersSpawned += 1;
    }
    this.save.stats.pickaxesSpawned += 1;
    const side: 'left' | 'right' = Math.random() < 0.5 ? 'right' : 'left';
    const scale = this.isBigRockMode ? 2.25 : 1.08;
    const spreadX = this.isBigRockMode ? 68 + Math.random() * 58 : 22 + Math.random() * 11;
    const spreadY = this.isBigRockMode ? -14 + Math.random() * 68 : 6 + Math.random() * 8;
    const pivotX = side === 'right' ? rock.x - spreadX : rock.x + spreadX;
    const pivotY = rock.y + spreadY;
    const strikeOffsetX = (side === 'right' ? 1 : -1) * 32 * scale;
    const strikeOffsetY = -18 * scale;
    const maxHalfW = this.isBigRockMode ? 124 : 24;
    const maxHalfH = this.isBigRockMode ? 108 : 20;
    const impactX = Math.max(
      rock.x - maxHalfW,
      Math.min(rock.x + maxHalfW, pivotX + strikeOffsetX + (Math.random() - 0.5) * 8),
    );
    const impactY = Math.max(
      rock.y - maxHalfH,
      Math.min(rock.y + maxHalfH, pivotY + strikeOffsetY + (Math.random() - 0.5) * 8),
    );
    this.swings.push({
      id: this.nextEntityId++,
      x: pivotX,
      y: pivotY,
      impactX,
      impactY,
      targetRockId: rock.id,
      side,
      elapsed: 0,
      hitTime: 0.27,
      duration: 0.315,
      hitDone: false,
      isHammer,
      scale,
      spriteKey: isHammer ? 't_icon_toolshammer_01_01' : this.getEquippedPickaxeSprite(),
    });
  }

  private updateSwings(delta: number): void {
    if (this.swings.length === 0) {
      return;
    }
    this.rockByIdLookup.clear();
    for (const rock of this.rocks) {
      this.rockByIdLookup.set(rock.id, rock);
    }

    for (let index = this.swings.length - 1; index >= 0; index -= 1) {
      const swing = this.swings[index];
      swing.elapsed += delta;
      if (!swing.hitDone && swing.elapsed >= swing.hitTime) {
        swing.hitDone = true;
        const targetRock = this.rockByIdLookup.get(swing.targetRockId);
        if (targetRock && targetRock.hp > 0) {
          this.spawnHitSparks(swing.impactX, swing.impactY, swing.isHammer ? '#fbbf24' : '#f8fafc');
          this.applyPickaxeHit(targetRock, swing.isHammer);
        }
      }
      if (swing.elapsed >= swing.duration) {
        this.swings.splice(index, 1);
      }
    }
  }

  private applyPickaxeHit(rock: RockEntity, isHammer: boolean): void {
    this.save.stats.pickaxeHits += 1;
    if (rock.tier === 'chest' || rock.tier === 'goldenChest') {
      this.audio.play('chestHit', { minGapMs: 55, pitchSpread: 0.08 });
    } else {
      const sfx = Math.random() < 0.5 ? 'rockHit1' : 'rockHit2';
      this.audio.play(sfx, { minGapMs: 42, pitchSpread: 0.1, volume: 0.72 });
    }

    if (isHammer && rock.tier !== 'bigRock') {
      rock.minedWithHammer = true;
      this.damageRock(rock, this.stats.pickaxePower * 100000, true, true);
      return;
    }

    if (
      !this.isBigRockMode &&
      this.stats.chanceToMineRandomRock > 0 &&
      Math.random() * 100 < this.stats.chanceToMineRandomRock
    ) {
      this.spawnPickaxeOnRandomRock();
    }

    if (
      this.stats.lightningChancePerHit > 0 &&
      this.beams.length < 18 &&
      Math.random() * 100 < this.stats.lightningChancePerHit * this.stats.allProjectileTriggerMult
    ) {
      this.spawnLightningAt(rock.x, rock.y, 'hit');
    }

    if (
      this.stats.dynamiteChancePerHit > 0 &&
      this.dynamites.length < 22 &&
      Math.random() * 100 < this.stats.dynamiteChancePerHit * this.stats.allProjectileTriggerMult
    ) {
      this.spawnDynamiteAt(rock.x, rock.y, false, false);
    }

    if (
      !this.isBigRockMode &&
      hasArtifact(this.save, 'cheese') &&
      Math.random() * 100 < 0.2 * this.stats.artifactMultiplier
    ) {
      this.dropOreFromRock(rock, 1);
    }

    if (!this.isBigRockMode && this.isGoldenCursor && Math.random() * 100 < 15) {
      this.dropOreFromRock(rock, 1);
    }

    const roll = Math.random() * 100;
    const doubleChance = this.stats.pickaxeDoubleChance;
    const instaThreshold = 100 - this.stats.instaMineChance;

    if (roll < doubleChance) {
      this.save.stats.doublePickaxePowerHits += 1;
      this.damageRock(rock, this.stats.pickaxePower * 2, true, false);
      return;
    }
    if (roll >= instaThreshold && rock.tier !== 'bigRock') {
      this.save.stats.instaMinePickaxeHits += 1;
      this.damageRock(rock, this.stats.pickaxePower * 10000, true, true);
      return;
    }

    if (hasArtifact(this.save, 'axe')) {
      const axeRoll = Math.random() * 100;
      const axeDouble = 2 * this.stats.artifactMultiplier;
      const axeInsta = 100 - 1 * this.stats.artifactMultiplier;
      if (axeRoll < axeDouble) {
        this.save.stats.doublePickaxePowerHits += 1;
        this.damageRock(rock, this.stats.pickaxePower * 2, true, false);
        return;
      }
      if (axeRoll >= axeInsta && rock.tier !== 'bigRock') {
        this.save.stats.instaMinePickaxeHits += 1;
        this.damageRock(rock, this.stats.pickaxePower * 10000, true, true);
        return;
      }
    }

    this.damageRock(rock, this.stats.pickaxePower, false, false);
  }

  private damageRock(
    rock: RockEntity,
    damage: number,
    isCrit: boolean,
    isInsta: boolean,
  ): void {
    if (rock.hp <= 0) {
      return;
    }
    rock.hp -= damage;
    rock.flashTimer = 0.2;
    const targetRecoilDuration = rock.tier === 'bigRock' ? 0.286 : 0.2;
    if (rock.recoilDuration <= 0 || rock.recoilElapsed >= rock.recoilDuration) {
      rock.recoilElapsed = 0;
    } else if (rock.recoilElapsed > rock.recoilDuration * 0.5) {
      rock.recoilElapsed = Math.max(0, rock.recoilDuration - rock.recoilElapsed);
    }
    rock.recoilDuration = targetRecoilDuration;

    if (this.save.settings.showDamageNumbers && this.floatingTexts.length < 65) {
      const label = isInsta
        ? 'МГНОВЕННО!'
        : `${damage >= 10 ? Math.round(damage) : damage.toFixed(1)}`;
      this.spawnFloatingText(
        rock.x + (Math.random() - 0.5) * 18,
        rock.y - 20,
        label,
        isInsta ? '#facc15' : isCrit ? '#fb923c' : '#ffffff',
        isInsta ? 1.15 : isCrit ? 1.05 : 0.86,
      );
    }

    if (rock.hp <= rock.maxHp * 0.5 && rock.tier !== 'bigRock') {
      rock.broken = true;
    }

    if (rock.hp <= 0) {
      this.breakRock(rock);
    }
  }

  private breakRock(rock: RockEntity): void {
    const idx = this.rocks.indexOf(rock);
    if (idx !== -1) {
      this.rocks.splice(idx, 1);
    }
    this.save.stats.totalRocksMined += 1;
    this.rocksMinedThisSession += 1;
    if (rock.tier === 'chunk') {
      this.save.stats.chunkMined[rock.oreKind] += 1;
    } else if (rock.tier === 'full') {
      this.save.stats.fullMined[rock.oreKind] += 1;
    }

    if (this.save.settings.screenShakeEnabled && !this.prefersReducedMotion) {
      this.shakeMagnitude = Math.min(7, this.shakeMagnitude + (rock.tier === 'bigRock' ? 6 : 2.1));
    }

    this.audio.play(rock.tier === 'bigRock' ? 'dynamite' : 'rockBreak', {
      minGapMs: 50,
      pitchSpread: 0.12,
      volume: 0.78,
    });

    const oreColor =
      rock.tier === 'normal' || rock.tier === 'bigRock'
        ? '#cbd5e1'
        : rock.tier === 'chest' || rock.tier === 'goldenChest'
          ? '#facc15'
          : ORE_BY_KIND[rock.oreKind].color;
    this.spawnRockBreakParticles(rock.x, rock.y, oreColor, rock.tier === 'bigRock' ? 36 : 11);
    this.spawnImpactRing(rock.x, rock.y, oreColor, rock.tier === 'bigRock' ? 140 : 42);

    if (rock.tier === 'bigRock') {
      return;
    }

    if (rock.artifactId && !this.save.foundArtifacts.includes(rock.artifactId)) {
      this.artifactCollectedInSession = rock.artifactId;
      this.save.foundArtifacts.push(rock.artifactId);
      this.audio.play('artifactFound', { minGapMs: 100, pitchSpread: 0 });
      this.spawnFloatingText(rock.x, rock.y - 34, 'АРТЕФАКТ!', '#fde047', 1.4);
    }

    if (
      this.stats.chanceToAdd1SecEveryRockMined > 0 &&
      Math.random() * 100 < this.stats.chanceToAdd1SecEveryRockMined
    ) {
      this.timeElapsed = Math.max(0, this.timeElapsed - 1);
      this.spawnFloatingText(rock.x, rock.y - 26, '+1 сек', '#86efac', 1.1);
    }

    if (this.stats.hasSpawnRockEveryXRock) {
      this.rocksMinedCounter += 1;
      if (this.rocksMinedCounter >= this.stats.spawnRockEveryXRock) {
        this.rocksMinedCounter = 0;
        this.spawnOneRock(false);
      }
    }

    if (
      this.stats.chanceToSpawnRockWhenMined > 0 &&
      Math.random() * 100 < this.stats.chanceToSpawnRockWhenMined
    ) {
      this.spawnOneRock(false);
    }

    this.grantXpFromRock();

    if (rock.tier === 'chest' || rock.tier === 'goldenChest') {
      const count = rock.tier === 'goldenChest' ? 35 : 12;
      const maxVisualPerOre = rock.tier === 'goldenChest' ? 3 : 2;
      if (rock.tier === 'goldenChest') {
        this.save.stats.goldenChestsOpened += 1;
      } else {
        this.save.stats.chestsOpened += 1;
      }
      this.audio.play('coins', { minGapMs: 50, pitchSpread: 0.08 });
      const chestTotals = createZeroOreRecord();
      const chestHits = createZeroOreRecord();
      for (let i = 0; i < count; i += 1) {
        const ore =
          this.stats.unlockedOres[Math.floor(Math.random() * this.stats.unlockedOres.length)];
        chestTotals[ore] += this.addOre(ore, 1, rock.minedWithHammer);
        chestHits[ore] += 1;
      }
      for (const ore of this.stats.unlockedOres) {
        const totalOreValue = chestTotals[ore];
        if (totalOreValue <= 0) {
          continue;
        }
        const nuggets = Math.max(1, Math.min(chestHits[ore], maxVisualPerOre));
        this.emitAggregatedOreDrops(rock.x, rock.y, ore, totalOreValue, nuggets);
      }
      return;
    }

    const baseDropCount =
      rock.tier === 'full'
        ? this.stats.materialsFromFullRocks
        : rock.tier === 'chunk'
          ? this.stats.materialsFromChunkRocks
          : 1;
    this.dropOreFromRock(rock, baseDropCount);
  }

  private dropOreFromRock(rock: RockEntity, count: number): void {
    if (count <= 0) {
      return;
    }
    const oreKind: OreKind = rock.tier === 'normal' ? 'gold' : rock.oreKind;
    let totalGained = 0;
    for (let i = 0; i < count; i += 1) {
      totalGained += this.addOre(oreKind, 1, rock.minedWithHammer);
    }
    const visualCount = Math.max(1, Math.min(count, 7));
    this.emitAggregatedOreDrops(rock.x, rock.y, oreKind, totalGained, visualCount);
  }

  private emitAggregatedOreDrops(
    x: number,
    y: number,
    oreKind: OreKind,
    totalValue: number,
    visualCount: number,
  ): void {
    const roundedTotal = Math.round(totalValue);
    const share = Math.floor(roundedTotal / visualCount);
    const remainder = roundedTotal - share * visualCount;
    for (let i = 0; i < visualCount; i += 1) {
      const nuggetValue = share + (i < remainder ? 1 : 0);
      if (nuggetValue > 0) {
        this.spawnOreDropVisual(x, y, oreKind, nuggetValue);
      }
    }
  }

  private addOre(oreKind: OreKind, baseAmount: number, fromHammer: boolean): number {
    let amount = baseAmount;
    let doubled = false;

    if (fromHammer) {
      amount *= 2;
      doubled = true;
      this.save.stats.doubleOreGained += 1;
    }

    if (hasArtifact(this.save, 'goldStack')) {
      const threshold =
        hasTalent(this.save, 'archaeologist') && hasArtifact(this.save, 'rune')
          ? 8
          : hasTalent(this.save, 'archaeologist') || hasArtifact(this.save, 'rune')
            ? 9
            : 10;
      this.goldSackCounter += 1;
      if (this.goldSackCounter >= threshold) {
        this.goldSackCounter = 0;
        amount *= 2;
        doubled = true;
        this.save.stats.doubleOreGained += 1;
      }
    }

    if (!doubled && Math.random() * 100 < this.stats.doubleXpAndOreChance) {
      amount *= 2;
      this.save.stats.doubleOreGained += 1;
    }

    const gained = amount * this.stats.materialsTotalWorth;
    this.oresGathered[oreKind] += gained;
    this.save.stats.oresMined += gained;
    return gained;
  }

  private grantXpFromRock(): void {
    let xp = this.stats.xpFromRock;
    let xpMult = 1 + this.potions.xpBonus;
    if (hasTalent(this.save, 'springSeason')) {
      xpMult += 0.015 * this.flowers.length;
    }
    xp *= xpMult;

    if (Math.random() * 100 < this.stats.doubleXpAndOreChance) {
      xp *= 2;
      this.save.stats.doubleXpGained += 1;
    } else if (
      hasArtifact(this.save, 'purpleRing') &&
      Math.random() * 100 < 4 * this.stats.artifactMultiplier
    ) {
      xp *= 2;
      this.save.stats.doubleXpGained += 1;
    }

    this.xpThisRound += xp;
    this.save.currentXp += xp;
    this.save.stats.experienceGained += xp;

    while (this.save.currentXp >= this.save.xpNeedForNextLevel) {
      this.save.currentXp -= this.save.xpNeedForNextLevel;
      this.save.level += 1;
      this.levelsGained += 1;
      this.save.stats.totalLevelUps += 1;
      this.save.xpNeedForNextLevel = computeNextLevelXp(
        this.save.level,
        this.save.xpNeedForNextLevel,
      );

      let pointsAdded = 1;
      this.save.totalTalentPoints += 1;

      if (this.stats.extraTalentPointPerLevel <= 7) {
        this.save.extraTalentPointCounter += 1;
        if (this.save.extraTalentPointCounter >= this.stats.extraTalentPointPerLevel) {
          this.save.extraTalentPointCounter = 0;
          this.save.totalTalentPoints += 1;
          pointsAdded += 1;
        }
      }

      if (hasArtifact(this.save, 'book')) {
        this.save.extraTalentPointBookCounter += 1;
        if (this.save.extraTalentPointBookCounter >= 5) {
          this.save.extraTalentPointBookCounter = 0;
          this.save.totalTalentPoints += 1;
          pointsAdded += 1;
        }
      }

      this.talentPointsGained += pointsAdded;
      this.levelUpToast = `НОВЫЙ УРОВЕНЬ ${this.save.level}! +${pointsAdded} очк. таланта`;
      this.levelUpToastTimer = 2.1;
      this.audio.play('levelUp', { minGapMs: 250, pitchSpread: 0.02 });
    }
  }

  private spawnLightningOnRandomRock(variant: 'sec' | 'hit'): void {
    if (this.rocks.length === 0 || this.beams.length >= 22) {
      return;
    }
    const target = this.rocks[Math.floor(Math.random() * this.rocks.length)];
    if (!target) return;
    this.spawnLightningAt(target.x, target.y, variant);
  }

  private spawnLightningAt(x: number, y: number, variant: 'sec' | 'hit'): void {
    this.save.stats.lightningStrikes += 1;
    const radius = 56 * this.stats.lightningSizeMult;
    this.beams.push({ x, y, radius, variant, elapsed: 0, duration: 0.38 });
    this.audio.play('beam', { minGapMs: 65, pitchSpread: 0.1, volume: 0.7 });

    const baseMult = variant === 'sec' ? 3 : 2;
    let dmg = this.stats.pickaxePower * baseMult * this.stats.lightningDamageMult;
    if (
      this.stats.allProjectileDoubleDamageChance > 0 &&
      Math.random() * 100 < this.stats.allProjectileDoubleDamageChance
    ) {
      dmg *= 2;
    }

    for (const rock of [...this.rocks]) {
      const dx = rock.x - x;
      const dy = rock.y - y;
      const r = rock.tier === 'bigRock' ? radius + 90 : radius;
      if (dx * dx + dy * dy <= r * r) {
        this.damageRock(rock, dmg, false, false);
      }
    }

    if (
      this.stats.lightningExplosionChance > 0 &&
      Math.random() * 100 < this.stats.lightningExplosionChance
    ) {
      this.spawnDynamiteAt(x, y, true, false);
    }

    if (
      this.stats.lightningChainChance > 0 &&
      this.beams.length < 18 &&
      Math.random() * 100 < this.stats.lightningChainChance
    ) {
      this.spawnLightningOnRandomRock(variant);
    }

    if (
      !this.isBigRockMode &&
      this.stats.lightningAddTimeChance > 0 &&
      Math.random() * 100 < this.stats.lightningAddTimeChance
    ) {
      this.timeElapsed = Math.max(0, this.timeElapsed - 1);
    }

    if (
      !this.isBigRockMode &&
      this.stats.lightningSpawnRockChance > 0 &&
      Math.random() * 100 < this.stats.lightningSpawnRockChance
    ) {
      this.spawnOneRock(false);
    }

    if (
      this.stats.lightningSplashChance > 0 &&
      Math.random() * 100 < this.stats.lightningSplashChance
    ) {
      const sparkCount = 3 + Math.floor(Math.random() * 3);
      const sparkDmg = this.stats.pickaxePower * 2 * this.stats.lightningDamageMult * 0.15;
      for (let i = 0; i < sparkCount; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const sx = x + Math.cos(angle) * 65;
        const sy = y + Math.sin(angle) * 65;
        this.sparks.push({ x: sx, y: sy, angle, elapsed: 0, duration: 0.35 });
        for (const rock of [...this.rocks]) {
          const dx = rock.x - sx;
          const dy = rock.y - sy;
          if (dx * dx + dy * dy <= 42 * 42) {
            this.damageRock(rock, sparkDmg, false, false);
          }
        }
      }
    }
  }

  private spawnDynamiteAt(
    x: number,
    y: number,
    onlyExplosion: boolean,
    isClusterMini: boolean,
  ): void {
    if (this.dynamites.length >= 34) {
      return;
    }
    this.dynamites.push({
      x,
      y,
      radius: (isClusterMini ? 48 : 74) * this.stats.dynamiteSizeMult,
      fuseLeft: onlyExplosion ? 0 : 0.35,
      exploded: false,
      explodeElapsed: 0,
      explodeDuration: 0.42,
      isClusterMini,
      onlyExplosion,
      clusterPending: !isClusterMini && this.stats.dynamiteClusterChance > 0 && Math.random() * 100 < this.stats.dynamiteClusterChance ? 0.25 : -1,
      clusterDone: false,
    });
  }

  private updateDynamites(delta: number): void {
    for (let i = this.dynamites.length - 1; i >= 0; i -= 1) {
      const dyn = this.dynamites[i];
      if (!dyn.exploded) {
        dyn.fuseLeft -= delta;
        if (dyn.fuseLeft <= 0) {
          dyn.exploded = true;
          this.detonateDynamite(dyn);
        }
      } else {
        dyn.explodeElapsed += delta;
        if (!dyn.clusterDone && dyn.clusterPending >= 0 && dyn.explodeElapsed >= dyn.clusterPending) {
          dyn.clusterDone = true;
          for (let c = 0; c < 2; c += 1) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 42 + Math.random() * 34;
            this.spawnDynamiteAt(
              dyn.x + Math.cos(angle) * dist,
              dyn.y + Math.sin(angle) * dist,
              true,
              true,
            );
          }
        }
        if (dyn.explodeElapsed >= dyn.explodeDuration) {
          this.dynamites.splice(i, 1);
        }
      }
    }
  }

  private detonateDynamite(dyn: DynamiteEntity): void {
    this.save.stats.dynamiteExplosions += 1;
    this.audio.play('dynamite', { minGapMs: 75, pitchSpread: 0.1, volume: 0.72 });
    if (this.save.settings.screenShakeEnabled && !this.prefersReducedMotion) {
      this.shakeMagnitude = Math.min(8, this.shakeMagnitude + 3.2);
    }

    let dmg = this.stats.pickaxePower * 1.2 * this.stats.dynamiteDamageMult;
    if (dyn.isClusterMini) {
      dmg *= 0.65;
    }
    if (
      this.stats.allProjectileDoubleDamageChance > 0 &&
      Math.random() * 100 < this.stats.allProjectileDoubleDamageChance
    ) {
      dmg *= 2;
    }

    for (const rock of [...this.rocks]) {
      const dx = rock.x - dyn.x;
      const dy = rock.y - dyn.y;
      const r = rock.tier === 'bigRock' ? dyn.radius + 85 : dyn.radius;
      if (dx * dx + dy * dy <= r * r) {
        this.damageRock(rock, dmg, false, false);
      }
    }

    if (
      !this.isBigRockMode &&
      this.stats.dynamiteSpawnRockChance > 0 &&
      Math.random() * 100 < this.stats.dynamiteSpawnRockChance
    ) {
      this.spawnOneRock(false);
    }

    if (
      !this.isBigRockMode &&
      this.stats.dynamiteAddTimeChance > 0 &&
      Math.random() * 100 < this.stats.dynamiteAddTimeChance
    ) {
      this.timeElapsed = Math.max(0, this.timeElapsed - 1);
    }

    if (
      this.stats.dynamiteSpawnLightningChance > 0 &&
      Math.random() * 100 < this.stats.dynamiteSpawnLightningChance
    ) {
      this.spawnLightningOnRandomRock('hit');
    }
  }

  private spawnPlasmaBall(isSmall: boolean, originX?: number, originY?: number): void {
    if (this.plasmaBalls.length >= 22) {
      return;
    }
    this.save.stats.plasmaBallsSpawned += 1;
    let x = originX ?? WORLD_WIDTH / 2;
    let y = originY ?? WORLD_HEIGHT / 2;
    if (originX === undefined && this.rocks.length > 0) {
      const target = this.rocks[Math.floor(Math.random() * this.rocks.length)];
      x = target.x;
      y = target.y;
    }
    const angle = Math.random() * Math.PI * 2;
    const speed = isSmall ? 115 : 88;
    this.plasmaBalls.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: (isSmall ? 24 : 42) * this.stats.plasmaSizeMult,
      elapsed: 0,
      duration: isSmall ? Math.max(2.5, this.stats.plasmaDuration * 0.6) : this.stats.plasmaDuration,
      damageTick: 0,
      splitTick: 0,
      isSmall,
    });
  }

  private updatePlasmaBalls(delta: number): void {
    for (let i = this.plasmaBalls.length - 1; i >= 0; i -= 1) {
      const ball = this.plasmaBalls[i];
      ball.elapsed += delta;
      ball.x += ball.vx * delta;
      ball.y += ball.vy * delta;

      if (ball.x < FIELD_LEFT || ball.x > FIELD_RIGHT) {
        ball.vx *= -1;
        ball.x = Math.max(FIELD_LEFT, Math.min(FIELD_RIGHT, ball.x));
      }
      if (ball.y < FIELD_TOP || ball.y > FIELD_BOTTOM) {
        ball.vy *= -1;
        ball.y = Math.max(FIELD_TOP, Math.min(FIELD_BOTTOM, ball.y));
      }

      ball.damageTick += delta;
      if (ball.damageTick >= 0.22) {
        ball.damageTick -= 0.22;
        let dmg = this.stats.pickaxePower * 0.75 * this.stats.plasmaDamageMult;
        if (
          this.stats.allProjectileDoubleDamageChance > 0 &&
          Math.random() * 100 < this.stats.allProjectileDoubleDamageChance
        ) {
          dmg *= 2;
        }
        for (const rock of [...this.rocks]) {
          const dx = rock.x - ball.x;
          const dy = rock.y - ball.y;
          const r = ball.radius + 18;
          if (dx * dx + dy * dy <= r * r) {
            this.damageRock(rock, dmg, false, false);
            if (
              this.stats.plasmaPickaxeChance > 0 &&
              Math.random() * 100 < this.stats.plasmaPickaxeChance
            ) {
              this.spawnPickaxeOnRandomRock();
            }
          }
        }
      }

      if (!ball.isSmall && this.stats.plasmaSplitChance > 0) {
        ball.splitTick += delta;
        if (ball.splitTick >= 1) {
          ball.splitTick -= 1;
          if (Math.random() * 100 < this.stats.plasmaSplitChance) {
            this.spawnPlasmaBall(true, ball.x, ball.y);
          }
        }
      }

      if (ball.elapsed >= ball.duration) {
        if (
          this.stats.plasmaExplosionChance > 0 &&
          Math.random() * 100 < this.stats.plasmaExplosionChance
        ) {
          this.spawnDynamiteAt(ball.x, ball.y, true, false);
        }
        this.plasmaBalls.splice(i, 1);
      }
    }
  }

  private updateFlyingCircles(delta: number): void {
    for (let i = this.flyingCircles.length - 1; i >= 0; i -= 1) {
      const circle = this.flyingCircles[i];
      circle.elapsed += delta;
      circle.x += circle.vx * delta;
      circle.y += circle.vy * delta;
      if (circle.x < FIELD_LEFT || circle.x > FIELD_RIGHT) {
        circle.vx *= -1;
      }
      if (circle.y < FIELD_TOP || circle.y > FIELD_BOTTOM) {
        circle.vy *= -1;
      }
      circle.pulseTimer += delta;
      if (circle.pulseTimer >= this.stats.pickaxeMineTime) {
        circle.pulseTimer -= this.stats.pickaxeMineTime;
        this.triggerAreaMiningPulse(circle.x, circle.y, circle.radius, 'circle');
      }
      if (circle.elapsed >= circle.duration) {
        this.flyingCircles.splice(i, 1);
      }
    }
  }

  private getOreHudTarget(oreKind: OreKind): { tx: number; ty: number } {
    const dynamicTarget = this.oreHudTargets[oreKind];
    if (dynamicTarget) {
      return dynamicTarget;
    }
    const idx = Math.max(0, this.stats.unlockedOres.indexOf(oreKind));
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return {
      tx: 58 + col * 86,
      ty: 34 + row * 38,
    };
  }

  private updateVisualEntities(delta: number): void {
    for (let r = 0; r < TILE_ROW_COUNT; r += 1) {
      if (this.tileRowWaveElapsed[r] >= 0) {
        this.tileRowWaveElapsed[r] += delta;
        if (this.tileRowWaveElapsed[r] >= 0.21) {
          this.tileRowWaveElapsed[r] = -1;
        }
      }
    }

    for (const ore of ORE_ORDER) {
      if (this.orePulseTimers[ore] > 0) {
        this.orePulseTimers[ore] = Math.max(0, this.orePulseTimers[ore] - delta);
      }
    }

    for (const rock of this.rocks) {
      if (rock.spawnDelay > 0) {
        rock.spawnDelay = Math.max(0, rock.spawnDelay - delta);
        rock.scaleX = 0.001;
        rock.scaleY = 0.001;
      } else if (rock.spawnAnim < 1) {
        rock.spawnAnim = Math.min(1, rock.spawnAnim + delta / 0.18);
        const t = rock.spawnAnim;
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const popScale = t >= 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        rock.scaleX = rock.baseScale * Math.max(0.01, popScale);
        rock.scaleY = rock.baseScale * Math.max(0.01, popScale);
      } else if (rock.recoilDuration > 0 && rock.recoilElapsed < rock.recoilDuration) {
        rock.recoilElapsed = Math.min(rock.recoilDuration, rock.recoilElapsed + delta);
        const half = rock.recoilDuration * 0.5;
        const factor =
          rock.recoilElapsed <= half
            ? rock.recoilElapsed / half
            : 1 - (rock.recoilElapsed - half) / half;
        const recoilX = rock.tier === 'bigRock' ? 0.048 : 0.1304;
        const recoilY = rock.tier === 'bigRock' ? 0.058 : 0.1765;
        rock.scaleX = rock.baseScale * (1 - recoilX * factor);
        rock.scaleY = rock.baseScale * (1 + recoilY * factor);
      } else {
        rock.scaleX = rock.baseScale;
        rock.scaleY = rock.baseScale;
      }
      if (rock.flashTimer > 0) {
        rock.flashTimer = Math.max(0, rock.flashTimer - delta);
      }
    }

    const timeLeft = Math.max(0, this.timeLimit - this.timeElapsed);
    const isEndingFast = this.phase === 'outro' || timeLeft < 1;
    const dropTimeScale = isEndingFast
      ? 2.6
      : timeLeft < 2
        ? 1.85
        : timeLeft < 3
          ? 1.35
          : 1;

    for (let i = this.oreDrops.length - 1; i >= 0; i -= 1) {
      const drop = this.oreDrops[i];
      drop.stageElapsed += delta * dropTimeScale;

      if (drop.stage === 'delay') {
        if (drop.stageElapsed >= drop.delayDuration || isEndingFast) {
          drop.stage = 'pop';
          drop.stageElapsed = 0;
        }
      } else if (drop.stage === 'pop') {
        const t = Math.min(1, drop.stageElapsed / drop.popDuration);
        const backOut = 1 + 1.5 * Math.pow(t - 1, 3) + 0.5 * Math.pow(t - 1, 2);
        drop.currentScale = drop.targetScale * Math.max(0.01, backOut);
        drop.y = drop.startY - Math.sin(t * Math.PI * 0.5) * 14;
        if (t >= 1) {
          drop.startY = drop.y;
          drop.stage = 'hover';
          drop.stageElapsed = 0;
        }
      } else if (drop.stage === 'hover') {
        drop.y = drop.startY + Math.sin(drop.stageElapsed * 9) * 2.5;
        if (drop.stageElapsed >= drop.hoverDuration) {
          const liveTarget = this.getOreHudTarget(drop.oreKind);
          drop.startX = drop.x;
          drop.startY = drop.y;
          drop.targetX = liveTarget.tx;
          drop.targetY = liveTarget.ty;
          const prevMidOffset = drop.ctrlX - (drop.startX + liveTarget.tx) * 0.5;
          drop.ctrlX = (drop.startX + liveTarget.tx) * 0.5 + Math.max(-90, Math.min(90, prevMidOffset));
          drop.ctrlY = Math.min(drop.startY, liveTarget.ty) - 46;
          drop.stage = 'fly';
          drop.stageElapsed = 0;
        }
      } else {
        const t = Math.min(1, drop.stageElapsed / drop.flyDuration);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const inv = 1 - eased;
        drop.x = inv * inv * drop.startX + 2 * inv * eased * drop.ctrlX + eased * eased * drop.targetX;
        drop.y = inv * inv * drop.startY + 2 * inv * eased * drop.ctrlY + eased * eased * drop.targetY;
        drop.currentScale = drop.targetScale * (1 - 0.25 * eased);
        if (t >= 1) {
          this.displayedOresGathered[drop.oreKind] += drop.oreValue;
          this.orePulseTimers[drop.oreKind] = 0.22;
          this.audio.play('coins', { minGapMs: 48, pitchSpread: 0.14, volume: 0.42 });
          this.oreDrops.splice(i, 1);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.elapsed += delta;
      if (p.kind === 'ring') {
        p.alpha = Math.max(0, 1 - p.elapsed / p.duration);
      } else {
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.vy += (p.kind === 'spark' ? 120 : 380) * delta;
        p.rotation += p.vr * delta;
        p.alpha = Math.max(0, 1 - p.elapsed / p.duration);
      }
      if (p.elapsed >= p.duration) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.elapsed += delta;
      ft.y += ft.vy * delta;
      if (ft.elapsed >= ft.duration) {
        this.floatingTexts.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i -= 1) {
      this.beams[i].elapsed += delta;
      if (this.beams[i].elapsed >= this.beams[i].duration) {
        this.beams.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      this.sparks[i].elapsed += delta;
      if (this.sparks[i].elapsed >= this.sparks[i].duration) {
        this.sparks.splice(i, 1);
      }
    }
  }

  private spawnOreDropVisual(x: number, y: number, oreKind: OreKind, oreValue: number): void {
    if (this.oreDrops.length >= 150) {
      this.displayedOresGathered[oreKind] += oreValue;
      this.orePulseTimers[oreKind] = 0.18;
      return;
    }
    const startX = x + (Math.random() - 0.5) * 52;
    const startY = y - (14 + Math.random() * 20);
    const { tx, ty } = this.getOreHudTarget(oreKind);
    const midX = (startX + tx) * 0.5 + (Math.random() - 0.5) * 140;
    const midY = Math.min(startY, ty) - (35 + Math.random() * 75);

    this.oreDrops.push({
      startX,
      startY,
      x: startX,
      y: startY,
      ctrlX: midX,
      ctrlY: midY,
      targetX: tx,
      targetY: ty,
      oreKind,
      oreValue,
      stage: 'delay',
      stageElapsed: 0,
      delayDuration: 0.025 + Math.random() * 0.02,
      popDuration: 0.24,
      hoverDuration: 0.1 + Math.random() * 0.36,
      flyDuration: 0.26 + Math.random() * 0.14,
      targetScale: 0.85 + Math.random() * 0.32,
      currentScale: 0,
      rotation: (Math.random() - 0.5) * 0.5,
    });
  }

  private spawnImpactRing(x: number, y: number, color: string, maxRadius: number): void {
    if (this.particles.length >= 210) {
      return;
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: maxRadius,
      rotation: 0,
      vr: 0,
      color,
      alpha: 0.75,
      elapsed: 0,
      duration: 0.24,
      kind: 'ring',
    });
  }

  private spawnHitSparks(x: number, y: number, color: string): void {
    const budget = Math.min(6, Math.max(0, 210 - this.particles.length));
    for (let i = 0; i < budget; i += 1) {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const speed = 75 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 2.5 + Math.random() * 2.5,
        rotation: angle,
        vr: 0,
        color,
        alpha: 1,
        elapsed: 0,
        duration: 0.16 + Math.random() * 0.12,
        kind: 'spark',
      });
    }
  }

  private spawnRockBreakParticles(x: number, y: number, color: string, count: number): void {
    const budget = Math.min(count, Math.max(0, 210 - this.particles.length));
    for (let i = 0; i < budget; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 175;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 75,
        size: 4 + Math.random() * 6,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 14,
        color: i % 3 === 0 ? '#94a3b8' : color,
        alpha: 1,
        elapsed: 0,
        duration: 0.34 + Math.random() * 0.24,
        kind: 'shard',
      });
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number,
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      scale,
      elapsed: 0,
      duration: 0.72,
    });
  }

  private finishSession(): void {
    this.phase = 'finished';
    let d100Roll: number | null = null;
    let d100Multiplied = false;

    const finalOres: Record<OreKind, number> = { ...this.oresGathered };
    if (hasTalent(this.save, 'd100')) {
      d100Roll = Math.floor(Math.random() * 100) + 1;
      if (d100Roll === 1 || d100Roll === 10 || d100Roll === 100) {
        d100Multiplied = true;
        this.save.stats.d100Rolls += 1;
        for (const ore of ORE_ORDER) {
          const bonusOre = finalOres[ore] * 4;
          finalOres[ore] += bonusOre;
          this.save.stats.oresMined += bonusOre;
        }
      }
    }

    this.displayedOresGathered = { ...finalOres };

    const barsCrafted = smeltOresToBars(finalOres, this.stats, this.save);
    for (const ore of ORE_ORDER) {
      this.save.bars[ore] += barsCrafted[ore];
      this.save.stats.barsCrafted += barsCrafted[ore];
    }

    this.summaryBuilt = {
      oresGathered: finalOres,
      barsCrafted,
      xpGathered: this.xpThisRound,
      levelsGained: this.levelsGained,
      talentPointsGained: this.talentPointsGained,
      rocksMined: this.rocksMinedThisSession,
      d100Roll,
      d100Multiplied,
      artifactFound: this.artifactCollectedInSession,
    };
  }

  getHudSnapshot(): SessionHudSnapshot {
    const bigRock = this.isBigRockMode ? this.rocks[0] : undefined;
    return {
      isBigRockMode: this.isBigRockMode,
      timeLeft: Math.max(0, this.timeLimit - this.timeElapsed),
      totalTime: this.timeLimit,
      rocksLeft: this.rocks.length,
      bigRockHp: bigRock ? Math.max(0, Math.ceil(bigRock.hp)) : 0,
      bigRockMaxHp: bigRock ? bigRock.maxHp : 3500,
      oresGathered: { ...this.displayedOresGathered },
      orePulseTimers: { ...this.orePulseTimers },
      level: this.save.level,
      currentXp: this.save.currentXp,
      xpNeedForNextLevel: this.save.xpNeedForNextLevel,
      xpThisRound: this.xpThisRound,
      totalTalentPoints: this.save.totalTalentPoints,
      potions: this.potions,
      flowersCount: this.flowers.length,
      isGoldenCursor: this.isGoldenCursor,
      isEnergyActive: this.energyTimeLeft > 0,
      isInflateActive: this.inflateTimeLeft > 0,
      areaShape: this.areaShape,
      bannerText: this.bannerText,
      levelUpToast: this.levelUpToast,
    };
  }
}
