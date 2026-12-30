import {
  EPOCH_TARGETS,
  EPOCH_TARGET_BY_EPOCH,
  MILESTONES,
  TUNING,
} from './balanceData';
import {
  ARC_CONSTANTS,
  ERUPTION_CONSTANTS,
  GAMMA_BURST_CONSTANTS,
  GRAVITY_WAVE_CONSTANTS,
  PULSAR_CONSTANTS,
  RARE_BODY_CONSTANTS,
  SHARD_CONSTANTS,
  buildFieldEpochPool,
  clamp,
  computeChainMultiplier,
  computeEarnedStardust,
  computeEpochResonanceMultiplier,
  computeGrowthMomentumMultiplier,
  computeLeaderboardScore,
  computePostImpactSpeed,
  computePulsarParams,
  computeRecoilRatio,
  computeStageMassScale,
  computeStageStardustScale,
  computeTargetValues,
  countsAsLowerTier,
  creditCurrency,
  dropParticleCount,
  getFamParam,
  getM9LawsStatus,
  impactDamage,
  isM9FamilyDisabled,
  lerp,
  playerVisualRadius,
  randomRange,
  relativeScaleFor,
  resolveStats,
  sizeCapForEpoch,
  sizeScaleForTarget,
} from './formulas';
import type {
  ActiveBuffBadge,
  ArcVisual,
  BodyAffix,
  BodyEntity,
  BurstParticleVisual,
  EruptionVisual,
  FloatingNumber,
  FragmentEntity,
  GammaBurstEntity,
  GravityWaveVisual,
  GrowthRippleVisual,
  HudSnapshot,
  ImpactFlashVisual,
  MatterStreamEntity,
  M9LawStatus,
  PlayerTrailPoint,
  PulsarEntity,
  PulsarJetVisual,
  RadiationZoneEntity,
  ResolvedStats,
  RunPhase,
  RunSummarySnapshot,
  ShardEntity,
  ShatterShardVisual,
  SingularitySaveData,
  StageTransitionVisual,
} from './types';

export interface SimInput {
  pointerActive: boolean;
  targetWorldX: number;
  targetWorldY: number;
  moveX: number;
  moveY: number;
}

export type SimSoundType =
  | 'countdown'
  | 'start'
  | 'impact'
  | 'shatter'
  | 'absorb'
  | 'comet_white'
  | 'comet_blue'
  | 'danger'
  | 'arc'
  | 'gravity'
  | 'eruption'
  | 'pulsar'
  | 'growth'
  | 'win'
  | 'end';

export interface SimCallbacks {
  onSound?: (type: SimSoundType, pitch?: number) => void;
  onFinish?: (summary: RunSummarySnapshot, meta: {
    nextDiamondState: { remaining: number; debt: number };
    nextGoldFraction: number;
    nextDiamondFraction: number;
  }) => void;
}

export const VIEW_HALF_X = 960;
export const VIEW_HALF_Y = 540;
const GOLDEN_ANGLE = 2.399963229728653;

type DestroySource =
  | 'direct'
  | 'cascade'
  | 'em'
  | 'gravity'
  | 'eruption'
  | 'scorch'
  | 'pulsar'
  | 'induction'
  | 'swallow'
  | 'hazard';

export class RunSimulation {
  readonly milestoneIndex: number;
  readonly stats: ResolvedStats;
  readonly epochResonanceMult: number;
  readonly stageMassScale: number;
  readonly stageStardustScale: number;
  readonly m9Laws: M9LawStatus[];
  readonly saveSnapshot: SingularitySaveData;
  readonly callbacks: SimCallbacks;

  phase: RunPhase = 'countdown';
  countdownLeft = TUNING.run.countdownSec;
  totalTime = 21;
  timeLeft = 21;
  elapsedRunning = 0;
  graceLeft = 0;

  camX = 0;
  camY = 0;

  playerX = 0;
  playerY = 0;
  playerVx = 0;
  playerVy = 0;
  playerAngle = -Math.PI / 2;
  playerRadius = 30;
  playerPhysMass = 1;

  mass = 1;
  peakMass = 1;
  startMass = 1;
  growthIndex = 0;
  wonMilestone = false;

  runStardustRaw = 0;
  runStardustBaseRaw = 0;
  runGoldRaw = 0;
  runDiamondRaw = 0;

  chainCount = 0;
  maxChain = 0;
  chainWindowLeft = 0;
  chainSamples: number[] = [];

  killsTotal = 0;
  goldKills = 0;
  diamondKills = 0;

  captureStacks = 0;
  captureTimeLeft = 0;
  whiteCometLeft = 0;
  gammaSlowLeft = 0;
  goldEruptionBuffLeft = 0;
  diamondEruptionBuffLeft = 0;
  gravitySystemBuffLeft = 0;
  growthGainBuffLeft = 0;
  timeGainedSoFar = 0;
  firstGoldSpawnedDiamond = false;
  firstGoldConvertedToSystem = false;

  shakeTrauma = 0;
  absorbPulse = 0;
  reducedEffects = false;
  bannerText: string | null = null;
  bannerTimer = 0;

  bodies: BodyEntity[] = [];
  fragments: FragmentEntity[] = [];
  shards: ShardEntity[] = [];
  radZones: RadiationZoneEntity[] = [];
  pulsars: PulsarEntity[] = [];
  pulsarJets: PulsarJetVisual[] = [];
  arcs: ArcVisual[] = [];
  gravityWaves: GravityWaveVisual[] = [];
  eruptions: EruptionVisual[] = [];
  gammaBursts: GammaBurstEntity[] = [];
  matterStreams: MatterStreamEntity[] = [];
  floatingNumbers: FloatingNumber[] = [];
  playerTrail: PlayerTrailPoint[] = [];
  impactFlashes: ImpactFlashVisual[] = [];
  burstParticles: BurstParticleVisual[] = [];
  shatterShards: ShatterShardVisual[] = [];
  growthRipples: GrowthRippleVisual[] = [];
  transitionVisual: StageTransitionVisual | null = null;

  private nextId = 1;
  private spawnDirAngle = 0;
  private dirUses = 0;
  private refillTimer = 0.45;
  private streamTimer = 2.8;
  private cometTimer = 7.5;
  private dangerCometTimer = 11;
  private gammaBurstTimer = 9;
  private trailEmitAccum = 0;
  private delayedWaves: Array<{
    delay: number;
    x: number;
    y: number;
    radius: number;
    damage: number;
    kind: 'gravity' | 'eruption';
    waveDepth?: number;
    angle?: number;
    sectorDeg?: number;
  }> = [];
  private cascadeIonizeCooldown = 0;
  private eruptionIonizeCooldown = 0;
  private diamondState: { remaining: number; debt: number };
  private goldFraction: number;
  private diamondFraction: number;
  private desiredFieldCount: number;
  private lastCountdownStep = 1;
  private finishedEmitted = false;
  private disturbanceBonus = 0;
  private showDamageNumbers = true;

  constructor(
    save: SingularitySaveData,
    milestoneIndex: number,
    callbacks: SimCallbacks = {},
  ) {
    this.saveSnapshot = save;
    this.milestoneIndex = clamp(milestoneIndex, 0, MILESTONES.length - 1);
    this.callbacks = callbacks;
    this.showDamageNumbers = save.settings.showDamageNumbers;
    this.reducedEffects = save.settings.reducedEffects;

    this.stats = resolveStats(
      save.purchasedNodes,
      save.purchasedCores,
      this.milestoneIndex,
      save.prevFinalMass,
    );
    this.epochResonanceMult = computeEpochResonanceMultiplier(
      save.purchasedNodes,
      this.milestoneIndex,
    );
    this.stageMassScale = computeStageMassScale(this.milestoneIndex);
    this.stageStardustScale = computeStageStardustScale(this.milestoneIndex);
    this.m9Laws = getM9LawsStatus(this.stats, this.milestoneIndex);

    this.diamondState = { ...save.diamondSpawnState };
    this.goldFraction = save.goldFraction;
    this.diamondFraction = save.diamondFraction;

    const bonusPostBreak =
      save.postBreakthroughBonusRuns > 0
        ? getFamParam(this.stats, 'misc', 'post_breakthrough_first_run_add', 0)
        : 0;
    this.totalTime = this.stats.baseTimeTotal + bonusPostBreak;
    this.timeLeft = this.totalTime;

    this.startMass = this.stats.startMass;
    this.mass = this.startMass;
    this.peakMass = this.startMass;
    this.playerPhysMass = Math.pow(3, this.milestoneIndex);

    if (
      this.milestoneIndex === save.bestMilestoneIndex &&
      save.runsAtCurrentMilestone >= TUNING.economy.disturbanceAfterRuns
    ) {
      this.disturbanceBonus = TUNING.economy.disturbanceRefillBonus;
    }

    const milestone = MILESTONES[this.milestoneIndex];
    this.desiredFieldCount = clamp(
      Math.round(milestone.sessionFieldSize * this.stats.targetCapMult * (1 + this.disturbanceBonus)),
      6,
      TUNING.spawn.targetHardCap,
    );

    this.updatePlayerRadius();
    this.spawnInitialField();
  }

  getFragmentGravityRadius(): number {
    const potency = 1 + getFamParam(this.stats, 'capture', 'capture_buff_potency_add', 0);
    const gravPerStackAdd = getFamParam(this.stats, 'capture', 'gravity_per_stack_add', 0);
    const captureGravRadiusBonus =
      this.captureStacks *
      (TUNING.captureBuff.gravityPerStack * potency + gravPerStackAdd) *
      4;
    return (
      this.playerRadius +
      (this.stats.fragmentGravityRadius + captureGravRadiusBonus) *
        (this.milestoneIndex >= 9 ? this.stats.horizonRadiusMult : 1)
    );
  }

  getHorizonRadius(): number {
    return this.playerRadius * 1.62 * this.stats.horizonRadiusMult;
  }

  getRocheRadius(): number {
    return this.getFragmentGravityRadius() * 1.12;
  }

  getEffectiveDirectImpactPower(): number {
    const potency = 1 + getFamParam(this.stats, 'capture', 'capture_buff_potency_add', 0);
    const impactBuff = this.captureStacks * TUNING.captureBuff.impactPerStack * potency;
    const chainImpactBonus = Math.min(
      this.stats.chainImpactCap,
      this.chainCount * this.stats.chainImpactPerCount,
    );
    return this.stats.impactPower + impactBuff + chainImpactBonus;
  }

  private allocId(): number {
    return this.nextId++;
  }

  private hasSatellites(bodyId: number): boolean {
    return this.bodies.some((candidate) => candidate.satelliteOf === bodyId);
  }

  private isOrbitalSystemMember(body: BodyEntity, hadSatellites = false): boolean {
    return (
      body.isOrbitalCenter ||
      body.satelliteOf !== null ||
      body.affix === 'captured' ||
      body.isGoldenSystem ||
      hadSatellites ||
      this.hasSatellites(body.id)
    );
  }

  private emitImpactFlash(
    x: number,
    y: number,
    maxRadius: number,
    tone: ImpactFlashVisual['tone'],
  ): void {
    const cap = this.reducedEffects ? 16 : 36;
    if (this.impactFlashes.length >= cap) {
      this.impactFlashes.shift();
    }
    const maxLife = tone === 'shatter' || tone === 'diamond' || tone === 'gold' ? 0.3 : 0.2;
    this.impactFlashes.push({
      x,
      y,
      radius: Math.max(6, maxRadius * 0.25),
      maxRadius,
      life: maxLife,
      maxLife,
      tone,
    });
  }

  private emitBurstParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    sizeBase: number,
    biasX = 0,
    biasY = 0,
  ): void {
    const cap = this.reducedEffects ? 32 : 90;
    const effectiveCount = this.reducedEffects ? Math.max(1, Math.ceil(count * 0.45)) : count;
    for (let i = 0; i < effectiveCount; i++) {
      if (this.burstParticles.length >= cap) {
        this.burstParticles.shift();
      }
      const ang = randomRange(0, Math.PI * 2);
      const spd = randomRange(speedMin, speedMax);
      const life = randomRange(0.22, 0.48);
      this.burstParticles.push({
        x,
        y,
        vx: Math.cos(ang) * spd + biasX,
        vy: Math.sin(ang) * spd + biasY,
        size: sizeBase * randomRange(0.75, 1.35),
        life,
        maxLife: life,
        color,
      });
    }
  }

  private nextSpawnDir(): { dx: number; dy: number } {
    if (this.dirUses >= 2) {
      this.dirUses = 0;
      this.spawnDirAngle = (this.spawnDirAngle + GOLDEN_ANGLE) % (Math.PI * 2);
    }
    this.dirUses += 1;
    const jitter = randomRange(-0.28, 0.28);
    const a = this.spawnDirAngle + jitter;
    return { dx: Math.cos(a), dy: Math.sin(a) };
  }

  private ringPosition(near: boolean): { x: number; y: number } {
    const dir = this.nextSpawnDir();
    const minDist = near ? 220 : TUNING.spawn.scatterMin;
    const maxDist = near ? 520 : TUNING.spawn.scatterMax * 0.72;
    const dist = randomRange(minDist, maxDist);
    return {
      x: this.playerX + dir.dx * dist,
      y: this.playerY + dir.dy * dist,
    };
  }

  private safeRingPosition(near: boolean, radius: number): { x: number; y: number } {
    for (let i = 0; i < 8; i++) {
      const p = this.ringPosition(near);
      const d = Math.hypot(p.x - this.playerX, p.y - this.playerY);
      if (d > this.playerRadius + radius + 90) {
        return p;
      }
    }
    const ang = randomRange(0, Math.PI * 2);
    const dist = Math.max(260, this.playerRadius + radius + 120);
    return {
      x: this.playerX + Math.cos(ang) * dist,
      y: this.playerY + Math.sin(ang) * dist,
    };
  }

  private pushBanner(text: string, duration = 2.6): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private spawnInitialField(): void {
    const epochPool = buildFieldEpochPool(this.milestoneIndex, this.desiredFieldCount);
    const nearCount = Math.min(8, Math.max(4, Math.ceil(epochPool.length * 0.45)));
    for (let i = 0; i < epochPool.length; i++) {
      this.spawnTargetForEpoch(epochPool[i], i < nearCount);
    }

    if (this.milestoneIndex < EPOCH_TARGETS.length - 1) {
      this.spawnTargetForEpoch(this.milestoneIndex + 1, false, true);
    }

    if (this.milestoneIndex >= 3) {
      const hostCount = 1 + Math.round(getFamParam(this.stats, 'capture', 'host_count_add', 0));
      for (let i = 0; i < hostCount; i++) {
        this.spawnOrbitalSystem(i === 0);
      }
    }

    if (this.isEventActive('gravity_anomaly')) {
      this.chargeRandomBody('gravity');
    }
    if (this.isEventActive('em_anomaly')) {
      this.chargeRandomBody('em');
    }
    if (this.isEventActive('cataclysm')) {
      this.chargeRandomBody('cataclysm');
    }

    if (getFamParam(this.stats, 'matter_stream', 'k_growth_ring_stream', 0) > 0) {
      this.spawnMatterStream();
    }
  }

  private rollAffix(isSystemHost = false): BodyAffix {
    const canGold = this.stats.unlockedAffixes.includes('rare_gold') || this.milestoneIndex >= 3;
    const canDiamond = this.stats.unlockedAffixes.includes('rare_diamond') || this.milestoneIndex >= 7;
    const canCaptured =
      !isSystemHost &&
      (this.stats.unlockedAffixes.includes('captured') || this.milestoneIndex >= 5) &&
      !isM9FamilyDisabled(this.stats, this.milestoneIndex, 'capture');

    if (canDiamond) {
      this.diamondState.remaining -= 1;
      if (this.diamondState.remaining <= 0) {
        this.diamondState.remaining =
          RARE_BODY_CONSTANTS.diamondGapMin +
          Math.floor(
            Math.random() * (RARE_BODY_CONSTANTS.diamondGapMax - RARE_BODY_CONSTANTS.diamondGapMin + 1),
          );
        return 'rare_diamond';
      }
      if (Math.random() < RARE_BODY_CONSTANTS.diamondChance) {
        return 'rare_diamond';
      }
    }

    if (canGold && Math.random() < RARE_BODY_CONSTANTS.goldChance) {
      return 'rare_gold';
    }

    if (canCaptured && Math.random() < 0.08) {
      return 'captured';
    }

    return '';
  }

  private createBody(params: {
    nativeEpoch: number;
    sizeTier?: number;
    x: number;
    y: number;
    vx?: number;
    vy?: number;
    affix?: BodyAffix;
    isComet?: boolean;
    isDangerComet?: boolean;
    isMagneticComet?: boolean;
    isStreamMember?: boolean;
    isFutureProjection?: boolean;
    isAnchorPart?: boolean;
    isOrbitalCenter?: boolean;
    isGoldenSystem?: boolean;
    isEventDebris?: boolean;
    satelliteOf?: number | null;
    orbitRadius?: number;
    orbitAngle?: number;
    orbitSpeed?: number;
  }): BodyEntity {
    const targetType = EPOCH_TARGET_BY_EPOCH[clamp(params.nativeEpoch, 0, 9)] ?? EPOCH_TARGETS[0];
    const maxTier = sizeCapForEpoch(this.stats, params.nativeEpoch);
    const e9SizeBonus =
      this.milestoneIndex >= 9 && (this.saveSnapshot.purchasedNodes['E9V0'] ?? 0) > 0 ? 1 : 0;
    const sizeTier = clamp(
      params.sizeTier ?? (1 + Math.floor(Math.random() * maxTier) + e9SizeBonus),
      1,
      3,
    );
    const scaleRule = relativeScaleFor(params.nativeEpoch, this.milestoneIndex);
    const sizeScale = sizeScaleForTarget(
      this.milestoneIndex,
      params.nativeEpoch,
      sizeTier,
      scaleRule.visual,
    );
    const radius = targetType.baseRadius * sizeScale * scaleRule.visual;
    const vals = computeTargetValues(targetType, sizeTier, Boolean(params.isFutureProjection));

    const speedDrift = params.isComet ? 0 : randomRange(16, 46);
    const ang = randomRange(0, Math.PI * 2);

    return {
      id: this.allocId(),
      x: params.x,
      y: params.y,
      vx: params.vx ?? Math.cos(ang) * speedDrift,
      vy: params.vy ?? Math.sin(ang) * speedDrift,
      rotation: randomRange(0, Math.PI * 2),
      spin: randomRange(-0.9, 0.9),
      seed: Math.floor(Math.random() * 100000),
      nativeEpoch: params.nativeEpoch,
      sizeTier,
      sizeScale,
      baseRadius: targetType.baseRadius,
      visualScale: scaleRule.visual,
      collisionScale: scaleRule.collision,
      radius,
      hp: params.isAnchorPart ? vals.hp * 2.5 : vals.hp,
      maxHp: params.isAnchorPart ? vals.hp * 2.5 : vals.hp,
      massValue: params.isAnchorPart ? vals.massValue * 3.0 : vals.massValue,
      stardustValue: params.isAnchorPart ? vals.stardustValue * 2.5 : vals.stardustValue,
      physMass: vals.physMass,
      affix: params.affix ?? '',
      eventCore: '',
      emCharged: false,
      gravityCharged: false,
      isComet: Boolean(params.isComet),
      isDangerComet: Boolean(params.isDangerComet),
      isMagneticComet: Boolean(params.isMagneticComet),
      isStreamMember: Boolean(params.isStreamMember),
      isFutureProjection: Boolean(params.isFutureProjection),
      isAnchorPart: Boolean(params.isAnchorPart),
      isOrbitalCenter: Boolean(params.isOrbitalCenter),
      isGoldenSystem: Boolean(params.isGoldenSystem),
      isEventDebris: Boolean(params.isEventDebris),
      satelliteOf: params.satelliteOf ?? null,
      orbitRadius: params.orbitRadius ?? 0,
      orbitAngle: params.orbitAngle ?? 0,
      orbitSpeed: params.orbitSpeed ?? 0,
      appearLeft: TUNING.world.appearSec,
      appearTotal: TUNING.world.appearSec,
      lastImpactTime: -10,
      ionizedUntil: 0,
      ionizedExtraTaken: 0,
      scorchedUntil: 0,
      scorchedTickTimer: 0,
      scorchedTickDmg: 0,
      pullSeconds: 0,
      pulledNow: false,
      shapePoints:
        targetType.shapePoints[0] +
        Math.floor(Math.random() * (targetType.shapePoints[1] - targetType.shapePoints[0] + 1)),
      shapeRough: targetType.shapeRough,
      estimatedHits: Math.ceil(vals.hp / Math.max(1, this.getEffectiveDirectImpactPower())),
      hitFlashLeft: 0,
    };
  }

  private spawnTargetForEpoch(
    epoch: number,
    near: boolean,
    isFutureProjection = false,
  ): BodyEntity | null {
    if (this.bodies.length >= TUNING.spawn.targetHardCap) return null;

    const milestone = MILESTONES[this.milestoneIndex];
    const isAnchor =
      !isFutureProjection &&
      epoch === this.milestoneIndex &&
      milestone.behaviorFlags.includes('final_anchors') &&
      Math.random() < 0.1;

    const scaleRule = relativeScaleFor(epoch, this.milestoneIndex);
    const baseR = (EPOCH_TARGET_BY_EPOCH[epoch]?.baseRadius ?? 28) * scaleRule.visual;
    const pos = this.safeRingPosition(near, baseR);
    const affix = isFutureProjection || isAnchor ? '' : this.rollAffix(false);

    const body = this.createBody({
      nativeEpoch: epoch,
      x: pos.x,
      y: pos.y,
      affix,
      isFutureProjection,
      isAnchorPart: isAnchor,
    });

    if (!isFutureProjection && !isAnchor && affix === '') {
      this.maybeChargeOnSpawn(body);
    }

    this.bodies.push(body);
    return body;
  }

  private spawnOrbitalSystem(near: boolean): void {
    const hasPlanetOrbiters =
      (this.stats.coreGrants.planet_orbiters ?? 0) > 0 || this.milestoneIndex >= 6;
    const satCount = hasPlanetOrbiters ? 4 : this.milestoneIndex >= 5 ? 3 : 2;
    if (this.bodies.length >= TUNING.spawn.targetHardCap - (satCount + 1)) return;

    const goldenSystem =
      getFamParam(this.stats, 'capture', 'golden_system_enabled', 0) > 0 && Math.random() < 0.28;
    const centerPos = this.safeRingPosition(near, 60);
    const hostAffix: BodyAffix = goldenSystem
      ? 'rare_gold'
      : this.milestoneIndex >= 5 && !isM9FamilyDisabled(this.stats, this.milestoneIndex, 'capture')
        ? 'captured'
        : '';

    const host = this.createBody({
      nativeEpoch: this.milestoneIndex,
      sizeTier: clamp(sizeCapForEpoch(this.stats, this.milestoneIndex), 1, 2),
      x: centerPos.x,
      y: centerPos.y,
      affix: hostAffix,
      isOrbitalCenter: true,
      isGoldenSystem: goldenSystem,
    });
    this.bodies.push(host);

    const orbitBase = host.radius + 54;
    for (let i = 0; i < satCount; i++) {
      const ang = (i * Math.PI * 2) / satCount;
      const satEpoch =
        hasPlanetOrbiters && i % 2 === 1
          ? Math.max(0, this.milestoneIndex - 2)
          : Math.max(0, this.milestoneIndex - 1);
      const orbitRadius = orbitBase + (i % 2) * 22;
      const sat = this.createBody({
        nativeEpoch: satEpoch,
        sizeTier: 1,
        x: host.x + Math.cos(ang) * orbitRadius,
        y: host.y + Math.sin(ang) * orbitRadius,
        satelliteOf: host.id,
        orbitRadius,
        orbitAngle: ang,
        orbitSpeed: randomRange(0.95, 1.45),
      });
      this.bodies.push(sat);
    }
  }

  private isEventActive(family: string): boolean {
    if (isM9FamilyDisabled(this.stats, this.milestoneIndex, family)) return false;
    return this.stats.unlockedEvents.includes(family);
  }

  private chargeChanceTiered(debutEpoch: number, base: number, next: number, tail: number): number {
    const dist = this.milestoneIndex - debutEpoch;
    if (dist <= 0) return base;
    if (dist === 1) return next;
    return tail;
  }

  private maybeChargeOnSpawn(body: BodyEntity): void {
    if (body.affix || body.eventCore || body.isAnchorPart || body.isComet) return;
    if (body.nativeEpoch < this.milestoneIndex - 1 || body.nativeEpoch > this.milestoneIndex) return;

    if (
      this.isEventActive('em_anomaly') &&
      Math.random() <
        this.chargeChanceTiered(
          2,
          TUNING.world.emChargeChance,
          TUNING.world.emChargeChanceNext,
          TUNING.world.emChargeChanceTail,
        )
    ) {
      body.emCharged = true;
      return;
    }

    if (
      this.isEventActive('gravity_anomaly') &&
      Math.random() <
        this.chargeChanceTiered(
          4,
          TUNING.world.gravityChargeChance,
          TUNING.world.gravityChargeChanceNext,
          TUNING.world.gravityChargeChanceTail,
        )
    ) {
      body.gravityCharged = true;
      return;
    }

    if (
      this.isEventActive('cataclysm') &&
      body.nativeEpoch >= 8 &&
      Math.random() < TUNING.world.cataclysmChargeChance
    ) {
      body.eventCore = 'cataclysm';
    }
  }

  private chargeRandomBody(kind: 'em' | 'gravity' | 'cataclysm'): void {
    const candidates = this.bodies.filter(
      (b) =>
        !b.isFutureProjection &&
        !b.affix &&
        !b.eventCore &&
        !b.emCharged &&
        !b.gravityCharged &&
        !b.isAnchorPart &&
        b.satelliteOf === null &&
        b.nativeEpoch >= this.milestoneIndex - 1,
    );
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (kind === 'em') pick.emCharged = true;
    else if (kind === 'gravity') pick.gravityCharged = true;
    else pick.eventCore = 'cataclysm';
  }

  private spawnComet(kind: 'white' | 'blue' | 'danger'): void {
    if (this.bodies.length >= TUNING.spawn.targetHardCap) return;
    const ang = randomRange(0, Math.PI * 2);
    const startDist = randomRange(820, 1080);
    const sx = this.playerX + Math.cos(ang) * startDist;
    const sy = this.playerY + Math.sin(ang) * startDist;
    const aimX = this.playerX + randomRange(-210, 210);
    const aimY = this.playerY + randomRange(-210, 210);
    const dx = aimX - sx;
    const dy = aimY - sy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const spd = kind === 'danger' ? randomRange(340, 460) : randomRange(260, 390);
    const epoch = Math.max(0, this.milestoneIndex - 1);

    const comet = this.createBody({
      nativeEpoch: epoch,
      sizeTier: 1,
      x: sx,
      y: sy,
      vx: (dx / len) * spd,
      vy: (dy / len) * spd,
      isComet: true,
      isDangerComet: kind === 'danger',
      isMagneticComet: kind === 'blue',
    });
    comet.hp = kind === 'danger' ? comet.maxHp * 2 : Math.max(1, this.stats.impactPower);
    comet.maxHp = comet.hp;
    this.bodies.push(comet);

    if (kind === 'danger') {
      this.pushBanner('Опасный красный метеор на курсе!', 1.8);
    }
  }

  private spawnMatterStream(): void {
    if (this.matterStreams.length >= 3) return;
    const ang = randomRange(0, Math.PI * 2);
    const perpX = -Math.sin(ang);
    const perpY = Math.cos(ang);
    const offsetDist = randomRange(-180, 180);
    const widthAdd = getFamParam(this.stats, 'matter_stream', 'width_add', 0);
    const durAdd = getFamParam(this.stats, 'matter_stream', 'duration_add', 0);
    this.matterStreams.push({
      id: this.allocId(),
      x: this.playerX + perpX * offsetDist,
      y: this.playerY + perpY * offsetDist,
      dx: Math.cos(ang),
      dy: Math.sin(ang),
      width: 165 * (1 + widthAdd),
      timeLeft: 4.4 + durAdd,
      spawnTimer: 0.05,
      index: 0,
    });
    this.pushBanner('Обнаружен космический поток материи', 2.0);
  }

  private spawnGammaBurst(): void {
    const ang = randomRange(0, Math.PI * 2);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const originX = this.playerX + randomRange(-240, 240) - dx * 980;
    const originY = this.playerY + randomRange(-180, 180) - dy * 980;
    this.gammaBursts.push({
      id: this.allocId(),
      x: originX,
      y: originY,
      dx,
      dy,
      halfWidth: GAMMA_BURST_CONSTANTS.halfWidth,
      warningLeft: GAMMA_BURST_CONSTANTS.warningSec,
      emissionLeft: GAMMA_BURST_CONSTANTS.emissionSec,
      fadeLeft: 0.45,
      hitPlayer: false,
      capturedLight: false,
      frontDist: 0,
    });
    this.pushBanner('Предупреждение: гамма-всплеск!', 1.6);
  }

  private updatePlayerRadius(dt?: number): void {
    const milestone = MILESTONES[this.milestoneIndex];
    const prevThreshold =
      this.growthIndex > 0 ? milestone.growthThresholds[this.growthIndex - 1] : this.startMass;
    const nextThreshold =
      milestone.growthThresholds[
        clamp(this.growthIndex, 0, milestone.growthThresholds.length - 1)
      ];
    const targetRadius = playerVisualRadius(
      this.milestoneIndex,
      this.peakMass,
      prevThreshold,
      nextThreshold,
    );
    if (dt !== undefined && dt > 0) {
      this.playerRadius = lerp(this.playerRadius, targetRadius, clamp(dt * 8, 0, 1));
    } else {
      this.playerRadius = targetRadius;
    }
  }

  step(dt: number, input: SimInput): void {
    const safeDt = Math.min(dt, 0.05);

    if (this.phase === 'idle' || this.phase === 'paused' || this.phase === 'finished') {
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= safeDt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    this.shakeTrauma = Math.max(0, this.shakeTrauma - safeDt * 2.4);

    if (this.phase === 'countdown') {
      this.countdownLeft -= safeDt;
      const stepNum = Math.ceil(this.countdownLeft / 0.22);
      if (stepNum !== this.lastCountdownStep && this.countdownLeft > 0) {
        this.lastCountdownStep = stepNum;
        this.callbacks.onSound?.('countdown', 1.1);
      }
      if (this.countdownLeft <= 0) {
        this.countdownLeft = 0;
        this.phase = 'playing';
        this.callbacks.onSound?.('start', 1);
      }
      return;
    }

    if (this.phase === 'grace') {
      this.graceLeft -= safeDt;
      const drag = Math.exp(-3.2 * safeDt);
      this.playerVx *= drag;
      this.playerVy *= drag;
      this.playerX += this.playerVx * safeDt;
      this.playerY += this.playerVy * safeDt;
      const camT = clamp(TUNING.player.cameraFollowSmoothing * safeDt, 0, 1);
      this.camX = lerp(this.camX, this.playerX, camT);
      this.camY = lerp(this.camY, this.playerY, camT);
      this.stepFragments(safeDt, true);
      this.stepVisuals(safeDt);
      this.updatePlayerRadius(safeDt);
      if (this.graceLeft <= 0 || this.fragments.length === 0) {
        this.finalizeRun();
      }
      return;
    }

    this.elapsedRunning += safeDt;
    this.timeLeft = Math.max(0, this.timeLeft - safeDt);
    this.cascadeIonizeCooldown = Math.max(0, this.cascadeIonizeCooldown - safeDt);
    this.eruptionIonizeCooldown = Math.max(0, this.eruptionIonizeCooldown - safeDt);

    if (this.chainWindowLeft > 0) {
      this.chainWindowLeft -= safeDt;
      if (this.chainWindowLeft <= 0) {
        this.chainCount = 0;
      }
    }

    this.stepBuffs(safeDt);
    this.stepPlayer(safeDt, input);
    this.stepEvents(safeDt);
    this.stepDelayedWaves(safeDt);
    this.stepBodies(safeDt);
    this.stepCollisions();
    this.stepE9RocheAndHorizon(safeDt);
    this.stepShards(safeDt);
    this.stepRadZones(safeDt);
    this.stepPulsars(safeDt);
    this.stepGammaBursts(safeDt);
    this.stepFragments(safeDt, false);
    this.stepRefill(safeDt);
    this.stepVisuals(safeDt);
    this.updatePlayerRadius(safeDt);

    if (this.timeLeft <= 0) {
      if (this.fragments.length > 0) {
        this.phase = 'grace';
        this.graceLeft = TUNING.run.graceMaxSec;
      } else {
        this.finalizeRun();
      }
    }
  }

  private stepBuffs(dt: number): void {
    const e9Immune = this.milestoneIndex >= 9;
    if (e9Immune) {
      this.captureStacks = 0;
      this.captureTimeLeft = 0;
      this.whiteCometLeft = 0;
      this.gammaSlowLeft = 0;
      this.growthGainBuffLeft = 0;
    } else {
      if (this.captureTimeLeft > 0) {
        this.captureTimeLeft -= dt;
        if (this.captureTimeLeft <= 0) {
          this.captureStacks = 0;
        }
      }
      this.whiteCometLeft = Math.max(0, this.whiteCometLeft - dt);
      this.gammaSlowLeft = Math.max(0, this.gammaSlowLeft - dt);
      this.growthGainBuffLeft = Math.max(0, this.growthGainBuffLeft - dt);
    }
    this.goldEruptionBuffLeft = Math.max(0, this.goldEruptionBuffLeft - dt);
    this.diamondEruptionBuffLeft = Math.max(0, this.diamondEruptionBuffLeft - dt);
    this.gravitySystemBuffLeft = Math.max(0, this.gravitySystemBuffLeft - dt);
  }

  getEffectiveMaxSpeed(): number {
    const potency = 1 + getFamParam(this.stats, 'capture', 'capture_buff_potency_add', 0);
    const captureSpeedBonus =
      this.captureStacks * TUNING.captureBuff.speedPerStack * potency * 4;
    const cometBoost = this.whiteCometLeft > 0 ? 1.12 : 1;
    const slowMult =
      this.gammaSlowLeft > 0
        ? 1 - GAMMA_BURST_CONSTANTS.slowFraction * (this.gammaSlowLeft / GAMMA_BURST_CONSTANTS.recoverySec)
        : 1;
    return (this.stats.maxSpeed + captureSpeedBonus) * cometBoost * Math.max(0.2, slowMult);
  }

  private stepPlayer(dt: number, input: SimInput): void {
    let dirX = 0;
    let dirY = 0;
    let thrustScale = 1;
    let wantsThrust = false;

    if (Math.hypot(input.moveX, input.moveY) > 0.1) {
      const len = Math.hypot(input.moveX, input.moveY);
      dirX = input.moveX / len;
      dirY = input.moveY / len;
      wantsThrust = true;
    } else if (input.pointerActive) {
      const dx = input.targetWorldX - this.playerX;
      const dy = input.targetWorldY - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > TUNING.player.pointerDeadzone) {
        dirX = dx / dist;
        dirY = dy / dist;
        thrustScale = clamp((dist - TUNING.player.pointerDeadzone) / 56, 0.25, 1);
        wantsThrust = true;
      }
    }

    const effMaxSpeed = this.getEffectiveMaxSpeed();
    if (wantsThrust) {
      const curSpeed = Math.hypot(this.playerVx, this.playerVy);
      const dot = curSpeed > 1 ? (this.playerVx * dirX + this.playerVy * dirY) / curSpeed : 1;
      const turnBoost = dot < 0 ? 1.35 : 1;
      const targetVx = dirX * effMaxSpeed * thrustScale;
      const targetVy = dirY * effMaxSpeed * thrustScale;
      const steer = clamp(this.stats.turnAssist * turnBoost * dt, 0, 1);
      const accelStep =
        this.stats.acceleration *
        (1 + (this.stats.adds.max_speed_add ?? 0) * 0.5) *
        turnBoost *
        dt;
      const dvx = targetVx - this.playerVx;
      const dvy = targetVy - this.playerVy;
      const dLen = Math.hypot(dvx, dvy);
      if (dLen > 0.01) {
        const moveAmt = Math.min(dLen, Math.max(accelStep, dLen * steer * 0.55));
        this.playerVx += (dvx / dLen) * moveAmt;
        this.playerVy += (dvy / dLen) * moveAmt;
      }
    } else {
      const drag = Math.exp(-2.2 * dt);
      this.playerVx *= drag;
      this.playerVy *= drag;
    }

    const speed = Math.hypot(this.playerVx, this.playerVy);
    if (speed > effMaxSpeed) {
      const s = effMaxSpeed / speed;
      this.playerVx *= s;
      this.playerVy *= s;
    }

    if (speed > 12) {
      this.playerAngle = Math.atan2(this.playerVy, this.playerVx);
    }

    this.playerX += this.playerVx * dt;
    this.playerY += this.playerVy * dt;

    if (speed > 45) {
      this.trailEmitAccum += dt;
      const emitInterval = this.reducedEffects ? 0.065 : 0.032;
      const trailCap = this.reducedEffects ? 12 : 24;
      while (this.trailEmitAccum >= emitInterval) {
        this.trailEmitAccum -= emitInterval;
        if (this.playerTrail.length >= trailCap) {
          this.playerTrail.shift();
        }
        this.playerTrail.push({
          x: this.playerX,
          y: this.playerY,
          radius: this.playerRadius,
          speedFrac: clamp(speed / Math.max(1, effMaxSpeed), 0, 1.25),
          life: 0.36,
          maxLife: 0.36,
        });
      }
    }

    const camT = clamp(TUNING.player.cameraFollowSmoothing * dt, 0, 1);
    this.camX = lerp(this.camX, this.playerX, camT);
    this.camY = lerp(this.camY, this.playerY, camT);
  }

  private stepEvents(dt: number): void {
    if (this.isEventActive('matter_stream')) {
      this.streamTimer -= dt;
      if (this.streamTimer <= 0) {
        this.streamTimer = randomRange(8.5, 11.5);
        this.spawnMatterStream();
      }
    }

    const streamDensityAdd = getFamParam(this.stats, 'matter_stream', 'density_add', 0);
    const streamRate = 4.6 * Math.max(1, 1 + streamDensityAdd);
    const streamInterval = Math.max(0.1, 1 / streamRate);
    for (let i = this.matterStreams.length - 1; i >= 0; i--) {
      const st = this.matterStreams[i];
      st.timeLeft -= dt;
      st.spawnTimer -= dt;
      while (st.spawnTimer <= 0 && st.timeLeft > 0) {
        st.spawnTimer += streamInterval;
        st.index += 1;
        if (this.bodies.length < TUNING.spawn.targetHardCap) {
          const forward = randomRange(-640, -280);
          const lateral = randomRange(-st.width * 0.48, st.width * 0.48);
          const perpX = -st.dy;
          const perpY = st.dx;
          const bx = this.playerX + st.dx * forward + perpX * lateral;
          const by = this.playerY + st.dy * forward + perpY * lateral;
          const streamEpoch = Math.max(0, this.milestoneIndex - 1);
          const latFrac = Math.abs(lateral) / Math.max(1, st.width * 0.5);
          const streamSpeed = 250 * (1.25 - 0.5 * latFrac * latFrac) * randomRange(0.88, 1.12);
          let affix: BodyAffix = '';
          if (
            getFamParam(this.stats, 'gold_diamond', 'stream_diamond_enabled', 0) > 0 &&
            Math.random() < 0.04
          ) {
            affix = 'rare_diamond';
          } else if (
            getFamParam(this.stats, 'gold_diamond', 'stream_gold_enabled', 0) > 0 &&
            Math.random() < 0.09
          ) {
            affix = 'rare_gold';
          }
          const b = this.createBody({
            nativeEpoch: streamEpoch,
            x: bx,
            y: by,
            vx: st.dx * streamSpeed,
            vy: st.dy * streamSpeed,
            affix,
            isStreamMember: true,
          });
          if (this.milestoneIndex < 9) {
            b.hp = 1;
            b.maxHp = 1;
            b.estimatedHits = 1;
          }
          this.bodies.push(b);
        }
      }
      if (st.timeLeft <= 0) {
        this.matterStreams.splice(i, 1);
      }
    }

    if (this.milestoneIndex >= 2) {
      this.cometTimer -= dt;
      if (this.cometTimer <= 0) {
        this.cometTimer = randomRange(8.5, 13.5);
        const allowBlue =
          (this.stats.coreGrants.magnetic_comets ?? 0) > 0 ||
          this.milestoneIndex >= 3;
        const kind = allowBlue && Math.random() < 0.48 ? 'blue' : 'white';
        this.spawnComet(kind);
      }
    }

    if (
      (this.stats.coreGrants.danger_comets ?? 0) > 0 &&
      this.milestoneIndex >= 4 &&
      this.milestoneIndex < 9
    ) {
      this.dangerCometTimer -= dt;
      if (this.dangerCometTimer <= 0) {
        this.dangerCometTimer = randomRange(11, 16);
        this.spawnComet('danger');
      }
    }

    if (
      (this.stats.coreGrants.gamma_bursts ?? 0) > 0 &&
      this.milestoneIndex >= 7 &&
      this.milestoneIndex < 9
    ) {
      this.gammaBurstTimer -= dt;
      if (this.gammaBurstTimer <= 0) {
        this.gammaBurstTimer = randomRange(10, 15);
        this.spawnGammaBurst();
      }
    }
  }

  private stepDelayedWaves(dt: number): void {
    for (let i = this.delayedWaves.length - 1; i >= 0; i--) {
      const w = this.delayedWaves[i];
      w.delay -= dt;
      if (w.delay <= 0) {
        this.delayedWaves.splice(i, 1);
        if (w.kind === 'gravity') {
          this.triggerGravityWave(w.x, w.y, w.radius, w.damage, w.waveDepth ?? 1, 'gravity');
        } else {
          this.triggerEruption(
            w.x,
            w.y,
            w.angle ?? 0,
            w.sectorDeg ?? ERUPTION_CONSTANTS.baseAngleDeg,
            w.radius,
            w.damage,
            true,
          );
        }
      }
    }
  }

  private stepBodies(dt: number): void {
    const wrapX = VIEW_HALF_X * TUNING.world.wrapMarginRatio;
    const wrapY = VIEW_HALF_Y * TUNING.world.wrapMarginRatio;
    const byId = new Map<number, BodyEntity>();
    for (const b of this.bodies) byId.set(b.id, b);

    const effImpactPower = Math.max(1, this.getEffectiveDirectImpactPower());
    const gravPullRadius =
      this.playerRadius + this.stats.fragmentGravityRadius * TUNING.fragment.enemyPullFactor;

    for (const b of [...this.bodies]) {
      if (b.hp <= 0) continue;
      b.appearLeft = Math.max(0, b.appearLeft - dt);
      b.hitFlashLeft = Math.max(0, b.hitFlashLeft - dt);
      b.rotation += b.spin * dt;

      if (b.satelliteOf !== null) {
        const host = byId.get(b.satelliteOf);
        if (!host) {
          b.satelliteOf = null;
        } else {
          b.orbitAngle += b.orbitSpeed * dt;
          b.x = host.x + Math.cos(b.orbitAngle) * b.orbitRadius;
          b.y = host.y + Math.sin(b.orbitAngle) * b.orbitRadius;
        }
      } else {
        if (
          !b.isComet &&
          !b.isFutureProjection &&
          !b.isAnchorPart &&
          b.nativeEpoch <= this.milestoneIndex
        ) {
          const dx = this.playerX - b.x;
          const dy = this.playerY - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < gravPullRadius * 1.4 && dist > 1) {
            b.pulledNow = true;
            b.pullSeconds += dt;
            if (b.pullSeconds >= TUNING.fragment.enemyPullRampDelay) {
              const ramp =
                1 +
                (b.pullSeconds - TUNING.fragment.enemyPullRampDelay) *
                  TUNING.fragment.enemyPullRampRate *
                  TUNING.fragment.enemyPullAccelRampMult;
              const sizeResist =
                1 / (1 + Math.max(0, b.sizeTier - 1) * TUNING.fragment.enemyPullSizeResist);
              const pullAccel = 180 * ramp * sizeResist;
              b.vx += (dx / dist) * pullAccel * dt;
              b.vy += (dy / dist) * pullAccel * dt;
              const spd = Math.hypot(b.vx, b.vy);
              const cap = TUNING.fragment.enemyPullVmax;
              if (spd > cap) {
                b.vx = (b.vx / spd) * cap;
                b.vy = (b.vy / spd) * cap;
              }
            }
          } else {
            b.pulledNow = false;
            b.pullSeconds = Math.max(0, b.pullSeconds - dt * 1.5);
          }
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (!b.isComet && !b.isStreamMember) {
          const rx = b.x - this.playerX;
          const ry = b.y - this.playerY;
          if (rx > wrapX) b.x -= wrapX * 2;
          else if (rx < -wrapX) b.x += wrapX * 2;
          if (ry > wrapY) b.y -= wrapY * 2;
          else if (ry < -wrapY) b.y += wrapY * 2;
        } else {
          const dist = Math.hypot(b.x - this.playerX, b.y - this.playerY);
          const limit = b.isStreamMember ? wrapX * 1.2 : wrapX * 1.8;
          if (dist > limit) {
            const removeIdx = this.bodies.indexOf(b);
            if (removeIdx !== -1) this.bodies.splice(removeIdx, 1);
            b.hp = 0;
            continue;
          }
        }
      }

      b.estimatedHits = Math.ceil(b.hp / effImpactPower);

      if (b.scorchedUntil > this.elapsedRunning) {
        b.scorchedTickTimer -= dt;
        if (b.scorchedTickTimer <= 0) {
          b.scorchedTickTimer += 0.35;
          this.applySecondaryDamage(b, b.scorchedTickDmg * 0.35, 'scorch', false);
          if (b.hp <= 0) continue;
        }
      }
    }
  }

  private stepCollisions(): void {
    const effMaxSpeed = this.getEffectiveMaxSpeed();
    const speed = Math.hypot(this.playerVx, this.playerVy);
    const speedFrac = clamp(speed / Math.max(1, effMaxSpeed), 0, 1.5);
    const power = this.getEffectiveDirectImpactPower();

    for (const b of [...this.bodies]) {
      if (b.hp <= 0 || b.collisionScale <= 0 || b.appearLeft > 0.12) continue;
      if (this.elapsedRunning - b.lastImpactTime < TUNING.impact.sameTargetImpactCooldown) {
        continue;
      }

      const dx = b.x - this.playerX;
      const dy = b.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      const minDist = this.playerRadius + b.radius * 0.92;
      if (dist > minDist) continue;

      const nx = dist > 0.001 ? dx / dist : Math.cos(this.playerAngle);
      const ny = dist > 0.001 ? dy / dist : Math.sin(this.playerAngle);
      const contactX = this.playerX + nx * this.playerRadius;
      const contactY = this.playerY + ny * this.playerRadius;

      if (b.isDangerComet) {
        if (this.whiteCometLeft > 0 || this.milestoneIndex >= 9) {
          this.destroyBody(b, 'direct');
        } else {
          this.applyDangerCometPenalty();
          this.destroyBody(b, 'hazard');
        }
        continue;
      }

      b.lastImpactTime = this.elapsedRunning;
      const lower = countsAsLowerTier(b.nativeEpoch, this.milestoneIndex, b.isStreamMember);
      const immuneWhite = this.whiteCometLeft > 0;

      if (immuneWhite && !b.isFutureProjection && !b.isAnchorPart) {
        b.hitFlashLeft = 0.14;
        this.applyDirectHitVisuals(b, b.hp, false, contactX, contactY, nx, ny);
        this.destroyBody(b, 'direct');
        continue;
      }

      const closing = Math.max(
        0,
        (this.playerVx - b.vx) * nx + (this.playerVy - b.vy) * ny,
      );
      const effSpeedFrac = Math.max(speedFrac, closing / Math.max(1, effMaxSpeed));
      const baseDmg = impactDamage(power, 1.0, effSpeedFrac, lower);

      if (baseDmg <= 0) {
        const push = 90;
        b.vx += nx * push;
        b.vy += ny * push;
        this.playerVx *= 0.78;
        this.playerVy *= 0.78;
        this.emitImpactFlash(contactX, contactY, 22, 'bounce');
        this.emitBurstParticles(contactX, contactY, 3, 'muted', 45, 110, 2.2);
        this.spawnFloater(b.x, b.y - b.radius, 'Медленно!', 'muted', 13, false);
        this.callbacks.onSound?.('impact', 0.7);
        continue;
      }

      const isCrit = Math.random() < this.stats.criticalChance;
      const ionizedMult = b.ionizedUntil > this.elapsedRunning ? 1 + b.ionizedExtraTaken : 1;
      const totalDmg =
        (lower ? Math.max(baseDmg, b.hp + 1) : baseDmg) *
        (isCrit ? this.stats.criticalDamageMult : 1) *
        ionizedMult;

      const willShatter = b.hp - totalDmg <= 0;
      const rRatio = computeRecoilRatio(b.physMass, this.playerPhysMass);
      if (this.milestoneIndex < 9 && !lower && !willShatter) {
        const postSpd = computePostImpactSpeed(speed, rRatio, this.stats.collisionSpeedRetention);
        const curSpd = Math.max(1, speed);
        this.playerVx = (this.playerVx / curSpd) * postSpd;
        this.playerVy = (this.playerVy / curSpd) * postSpd;
      }
      if (!lower) {
        const pushVel = Math.max(85, speed * TUNING.impact.targetPushFactor);
        b.vx += nx * pushVel;
        b.vy += ny * pushVel;
        b.spin += (Math.random() - 0.5) * 1.4;

        const overlap = minDist - dist;
        if (overlap > 0 && b.satelliteOf === null && !willShatter) {
          b.x += nx * overlap * 0.65;
          b.y += ny * overlap * 0.65;
        }
      }

      b.hp -= totalDmg;
      b.hitFlashLeft = 0.14;
      this.applyDirectHitVisuals(b, totalDmg, isCrit, contactX, contactY, nx, ny);
      this.handleDirectImpactProcs(b, nx, ny);

      if (b.hp <= 0) {
        this.destroyBody(b, 'direct');
      }
    }
  }

  private applyDirectHitVisuals(
    b: BodyEntity,
    dmg: number,
    isCrit: boolean,
    contactX: number,
    contactY: number,
    nx: number,
    ny: number,
  ): void {
    this.callbacks.onSound?.('impact', isCrit ? 1.25 : 0.95);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + (isCrit ? 0.28 : 0.14));
    this.emitImpactFlash(contactX, contactY, isCrit ? 40 : 28, isCrit ? 'crit' : 'impact');
    this.emitBurstParticles(
      contactX,
      contactY,
      isCrit ? 8 : 5,
      isCrit ? 'warning' : 'foreground',
      80,
      200,
      isCrit ? 3.2 : 2.5,
      nx * 60,
      ny * 60,
    );
    if (this.showDamageNumbers) {
      this.spawnFloater(
        b.x + randomRange(-12, 12),
        b.y - b.radius * 0.8,
        Math.round(dmg).toString(),
        isCrit ? 'warning' : 'foreground',
        isCrit ? 19 : 14,
        isCrit,
      );
    }
  }

  private handleDirectImpactProcs(b: BodyEntity, nx: number, ny: number): void {
    if (this.isEventActive('eruption')) {
      const chance = ERUPTION_CONSTANTS.baseChance + (b.isGoldenSystem ? 0.35 : 0);
      if (Math.random() < chance) {
        const ang = Math.atan2(ny, nx);
        this.fireEruptionWithEcho(b.x, b.y, ang);
      }
    }
  }

  private applyDangerCometPenalty(): void {
    this.callbacks.onSound?.('danger', 0.65);
    this.shakeTrauma = 1;
    const lossReduction = getFamParam(this.stats, 'misc', 'danger_comet_loss_reduction', 0);
    const keepRatio = 1 - clamp(0.5 - lossReduction, 0.05, 0.5);
    this.runStardustRaw *= keepRatio;
    this.runStardustBaseRaw *= keepRatio;
    const gainMass = Math.max(0, this.mass - this.startMass);
    this.mass = this.startMass + gainMass * keepRatio;
    this.pushBanner('Удар красного метеора! Потеря ресурсов', 2.0);
  }

  private stepE9RocheAndHorizon(dt: number): void {
    const hasHorizon =
      (this.stats.coreGrants.horizon_swallow_base ?? 0) > 0 || this.milestoneIndex >= 9;
    if (!hasHorizon) return;

    const horizonRadius = this.getHorizonRadius();
    const rocheRadius = this.getRocheRadius();

    for (const b of [...this.bodies]) {
      if (b.hp <= 0 || b.collisionScale <= 0) continue;
      const dx = this.playerX - b.x;
      const dy = this.playerY - b.y;
      const dist = Math.hypot(dx, dy);

      if (dist < rocheRadius && dist > 1 && b.satelliteOf === null) {
        const pullFactor = 1 - dist / rocheRadius;
        const pull = 620 * pullFactor * dt;
        b.vx += (dx / dist) * pull;
        b.vy += (dy / dist) * pull;
        if (!b.isFutureProjection && dist > horizonRadius) {
          b.hp -= this.stats.impactPower * 0.25 * pullFactor * dt;
          if (b.hp <= 0) {
            this.emitImpactFlash(b.x, b.y, Math.max(26, b.radius * 1.1), 'absorb');
            this.destroyBody(b, 'swallow');
            continue;
          }
        }
      }

      if (dist <= horizonRadius + b.radius && !b.isFutureProjection) {
        this.emitImpactFlash(b.x, b.y, Math.max(26, b.radius * 1.1), 'absorb');
        this.destroyBody(b, 'swallow');
      }
    }

    for (let i = this.pulsars.length - 1; i >= 0; i--) {
      const p = this.pulsars[i];
      if (Math.hypot(this.playerX - p.x, this.playerY - p.y) <= horizonRadius) {
        p.swallowed = true;
      }
    }
  }

  private activeChainDepth = 0;

  private applySecondaryDamage(
    target: BodyEntity,
    rawDmg: number,
    source: 'cascade' | 'em' | 'gravity' | 'eruption' | 'scorch' | 'pulsar' | 'induction',
    canCrit = true,
    canRegenShard = false,
  ): void {
    if (target.hp <= 0) return;
    if (target.isFutureProjection && source !== 'pulsar' && source !== 'eruption') {
      rawDmg *= 0.25;
    }

    const crit = canCrit && source !== 'scorch' && Math.random() < this.stats.criticalChance;
    const ionizedMult =
      target.ionizedUntil > this.elapsedRunning ? 1 + target.ionizedExtraTaken : 1;
    const finalDmg =
      rawDmg *
      (source === 'pulsar' ? 1 : this.stats.secondaryDamageMult) *
      (crit ? this.stats.criticalDamageMult : 1) *
      ionizedMult;

    target.hp -= finalDmg;
    target.hitFlashLeft = Math.max(target.hitFlashLeft, 0.11);

    if (this.showDamageNumbers && finalDmg >= 1) {
      const color =
        source === 'em' || source === 'induction'
          ? 'accent'
          : source === 'eruption' || source === 'scorch'
            ? 'warning'
            : source === 'gravity'
              ? 'chart3'
              : 'muted';
      this.spawnFloater(
        target.x + randomRange(-10, 10),
        target.y - target.radius * 0.6,
        Math.round(finalDmg).toString(),
        crit ? 'warning' : color,
        crit ? 17 : 12,
        crit,
      );
    }

    if (target.hp <= 0) {
      this.activeChainDepth += 1;
      try {
        this.destroyBody(target, source, canRegenShard);
      } finally {
        this.activeChainDepth = Math.max(0, this.activeChainDepth - 1);
      }
    }
  }

  private destroyBody(
    b: BodyEntity,
    source: DestroySource,
    canRegenShard = false,
  ): void {
    const idx = this.bodies.indexOf(b);
    if (idx === -1) return;
    const hadSatellites = this.hasSatellites(b.id);
    const isSystemMember = this.isOrbitalSystemMember(b, hadSatellites);
    b.hp = 0;
    this.bodies.splice(idx, 1);

    if (source === 'hazard') {
      this.emitImpactFlash(b.x, b.y, Math.max(36, b.radius * 1.4), 'crit');
      this.emitBurstParticles(b.x, b.y, 12, 'danger', 110, 260, 3.6);
      return;
    }

    this.killsTotal += 1;
    this.callbacks.onSound?.('shatter', b.affix === 'rare_diamond' ? 1.45 : b.affix === 'rare_gold' ? 1.25 : 1);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);

    const flashTone: ImpactFlashVisual['tone'] =
      b.affix === 'rare_diamond'
        ? 'diamond'
        : b.affix === 'rare_gold'
          ? 'gold'
          : 'shatter';
    const burstColor =
      b.affix === 'rare_diamond'
        ? 'diamond'
        : b.affix === 'rare_gold'
          ? 'gold'
          : b.isMagneticComet
            ? 'chart3'
            : 'accent';
    this.emitImpactFlash(b.x, b.y, Math.max(30, b.radius * 1.35), flashTone);
    this.emitBurstParticles(b.x, b.y, 9, burstColor, 90, 220, 3.0);
    this.emitShatterDebris(b);

    if (source === 'gravity' && isSystemMember) {
      const sysBuffSec = getFamParam(this.stats, 'gravity_anomaly', 'system_kill_buff_sec', 0);
      if (sysBuffSec > 0) {
        this.gravitySystemBuffLeft = sysBuffSec;
      }
    }

    this.chainCount += 1;
    if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
    this.chainWindowLeft = this.stats.chainWindow;
    this.chainSamples.push(
      computeChainMultiplier(this.chainCount, this.stats.adds.chain_stardust_cap_add ?? 0),
    );

    if (b.isComet && !b.isDangerComet) {
      if (b.isMagneticComet) {
        this.callbacks.onSound?.('comet_blue', 1.1);
        for (const f of this.fragments) {
          f.magnetForced = true;
          f.captured = true;
        }
        this.pushBanner('Синий метеор: магнитный сбор!', 1.6);
      } else if (this.milestoneIndex < 9) {
        this.callbacks.onSound?.('comet_white', 1.2);
        const dur = 5 + getFamParam(this.stats, 'misc', 'comet_buff_duration_add', 0);
        this.whiteCometLeft = Math.max(this.whiteCometLeft, dur);
        this.pushBanner(`Белый метеор: сокрушение (${dur.toFixed(0)} с)`, 1.8);
      }
    }

    const timeChance = getFamParam(this.stats, 'misc', 'time_gain_chance', 0);
    if (timeChance > 0 && Math.random() < timeChance) {
      const gainSec = getFamParam(this.stats, 'misc', 'time_gain_sec', 1);
      const unlimited = getFamParam(this.stats, 'misc', 'time_gain_unlimited', 0) > 0;
      const cap = TUNING.run.maxTimeGainSec + getFamParam(this.stats, 'misc', 'time_gain_cap_add', 0);
      const allowed = unlimited ? gainSec : Math.max(0, Math.min(gainSec, cap - this.timeGainedSoFar));
      if (allowed > 0) {
        this.timeLeft += allowed;
        this.timeGainedSoFar += allowed;
        this.spawnFloater(b.x, b.y - 26, `+${allowed.toFixed(1).replace('.', ',')} с`, 'success', 15, true);
      }
    }

    if (b.satelliteOf !== null) {
      const host = this.bodies.find((h) => h.id === b.satelliteOf);
      if (host) {
        host.hp = Math.max(1, host.hp - host.maxHp * 0.25);
      }
    }

    const isOrbitalCenterBody = b.isOrbitalCenter || b.affix === 'captured' || b.isGoldenSystem;
    if (
      isOrbitalCenterBody &&
      !isM9FamilyDisabled(this.stats, this.milestoneIndex, 'capture')
    ) {
      const gravityCenterStackAdd =
        source === 'gravity'
          ? Math.round(getFamParam(this.stats, 'capture', 'gravity_center_stack_add', 0))
          : 0;
      const eruptionCenterStackAdd =
        source === 'eruption'
          ? Math.round(getFamParam(this.stats, 'capture', 'eruption_center_stack_add', 0))
          : 0;
      if (
        this.milestoneIndex >= 5 ||
        b.affix === 'captured' ||
        b.isGoldenSystem ||
        gravityCenterStackAdd > 0 ||
        eruptionCenterStackAdd > 0
      ) {
        const stackCap =
          TUNING.captureBuff.stackCap +
          Math.round(getFamParam(this.stats, 'capture', 'capture_buff_cap_add', 0));
        const buffDur =
          TUNING.captureBuff.duration +
          getFamParam(this.stats, 'capture', 'capture_buff_duration_add', 0);
        this.captureStacks = Math.min(
          stackCap,
          this.captureStacks +
            1 +
            Math.max(0, gravityCenterStackAdd) +
            Math.max(0, eruptionCenterStackAdd),
        );
        this.captureTimeLeft = buffDur;
      }

      const harvestCometChance = getFamParam(this.stats, 'capture', 'k_harvest_comet', 0);
      if (harvestCometChance > 0 && Math.random() < harvestCometChance) {
        const allowBlueComet =
          (this.stats.coreGrants.magnetic_comets ?? 0) > 0 ||
          this.milestoneIndex >= 3;
        const cometKind = allowBlueComet && Math.random() < 0.48 ? 'blue' : 'white';
        this.spawnComet(cometKind);
      }
    }

    if (b.affix === 'rare_gold') {
      this.goldKills += 1;
      if (
        !this.firstGoldConvertedToSystem &&
        getFamParam(this.stats, 'capture', 'k_gold_converts_capture', 0) > 0 &&
        !isM9FamilyDisabled(this.stats, this.milestoneIndex, 'capture')
      ) {
        this.firstGoldConvertedToSystem = true;
        this.spawnOrbitalSystem(true);
        this.pushBanner('Золотое тело породило орбитальную систему!', 2.0);
      }
      if (
        b.ionizedUntil > this.elapsedRunning &&
        this.bodies.length < TUNING.spawn.targetHardCap
      ) {
        const spawnGoldChance = getFamParam(this.stats, 'em_anomaly', 'ionized_gold_spawns_gold', 0);
        if (spawnGoldChance > 0 && Math.random() < spawnGoldChance) {
          const pos = this.safeRingPosition(true, 40);
          this.bodies.push(
            this.createBody({
              nativeEpoch: this.milestoneIndex,
              sizeTier: 1,
              x: pos.x,
              y: pos.y,
              affix: 'rare_gold',
            }),
          );
        }
      }
      if (
        getFamParam(this.stats, 'gold_diamond', 'k_gold_spawns_diamond', 0) > 0 &&
        !this.firstGoldSpawnedDiamond
      ) {
        this.firstGoldSpawnedDiamond = true;
        const pos = this.safeRingPosition(true, 45);
        this.bodies.push(
          this.createBody({
            nativeEpoch: this.milestoneIndex,
            sizeTier: 1,
            x: pos.x,
            y: pos.y,
            affix: 'rare_diamond',
          }),
        );
      }
    } else if (b.affix === 'rare_diamond') {
      this.diamondKills += 1;
    }

    this.spawnBodyFragments(b, source);

    const indChance = getFamParam(this.stats, 'gold_diamond', 'induction_charge_chance', 0);
    if ((b.affix === 'rare_gold' || b.affix === 'rare_diamond') && indChance > 0) {
      const baseInductionRadius = getFamParam(this.stats, 'gold_diamond', 'induction_wave_radius', 250);
      const inductionRadiusAdd = getFamParam(this.stats, 'gold_diamond', 'induction_wave_radius_add', 0);
      const indRad = baseInductionRadius * (1 + inductionRadiusAdd);
      const chargeCap = Math.max(
        1,
        Math.round(getFamParam(this.stats, 'gold_diamond', 'induction_charge_cap', 1)),
      );
      this.triggerGravityWave(b.x, b.y, indRad, ARC_CONSTANTS.baseDamage * 1.4, 0, 'induction');
      if (this.isEventActive('em_anomaly')) {
        let chargedCount = 0;
        for (const cand of this.bodies) {
          if (chargedCount >= chargeCap) break;
          if (
            cand.hp <= 0 ||
            cand.collisionScale <= 0 ||
            cand.isFutureProjection ||
            cand.isComet ||
            cand.emCharged
          ) {
            continue;
          }
          if (Math.hypot(cand.x - b.x, cand.y - b.y) <= indRad && Math.random() < indChance) {
            cand.emCharged = true;
            chargedCount += 1;
          }
        }
      }
    }

    const canTriggerChainReaction = this.activeChainDepth < TUNING.world.chainDepthMax;
    const hasCascade =
      canTriggerChainReaction &&
      (this.stats.coreGrants.unlock_cascade ?? 0) > 0 &&
      !isM9FamilyDisabled(this.stats, this.milestoneIndex, 'cascade');
    if (hasCascade) {
      if (source === 'direct' || source === 'swallow') {
        const extraShards = Math.round(getFamParam(this.stats, 'cascade', 'extra_shards', 0));
        const baseShardDmg = Math.max(SHARD_CONSTANTS.baseDamage, this.stats.impactPower * 0.22);
        const dmg =
          baseShardDmg *
          (1 + getFamParam(this.stats, 'cascade', 'shard_damage_add', 0));
        this.spawnShards(b.x, b.y, 2 + extraShards, dmg, false);
      } else if (source === 'pulsar' && getFamParam(this.stats, 'cataclysm', 'kill_cascade_shards', 0) > 0) {
        const count = Math.round(getFamParam(this.stats, 'cataclysm', 'kill_cascade_shards', 1));
        const dmg = getFamParam(this.stats, 'cataclysm', 'kill_cascade_damage', PULSAR_CONSTANTS.shardDamage);
        this.spawnShards(b.x, b.y, count, dmg, true);
      } else if (source === 'em' && getFamParam(this.stats, 'em_anomaly', 'kill_cascade_shards', 0) > 0) {
        const count = Math.round(getFamParam(this.stats, 'em_anomaly', 'kill_cascade_shards', 1));
        const dmg = getFamParam(this.stats, 'em_anomaly', 'kill_cascade_damage', 5);
        this.spawnShards(b.x, b.y, count, dmg, true);
      } else if (source === 'eruption' && getFamParam(this.stats, 'eruption', 'kill_cascade_shards', 0) > 0) {
        const count = Math.round(getFamParam(this.stats, 'eruption', 'kill_cascade_shards', 1));
        const ratio = getFamParam(this.stats, 'eruption', 'kill_cascade_ratio', 0.4);
        const dmg = ERUPTION_CONSTANTS.baseDamage * ratio;
        this.spawnShards(b.x, b.y, count, dmg, true);
      } else if (source === 'cascade' && canRegenShard) {
        const regenCount = Math.round(getFamParam(this.stats, 'cascade', 'regen_per_kill', 0));
        if (regenCount > 0) {
          const regenDmg =
            SHARD_CONSTANTS.baseDamage *
            (1 + getFamParam(this.stats, 'cascade', 'shard_damage_add', 0)) *
            (1 + getFamParam(this.stats, 'cascade', 'regen_damage_add', 0));
          this.spawnShards(b.x, b.y, regenCount, regenDmg, true);
        }
      }
    }

    if (canTriggerChainReaction && b.emCharged && this.isEventActive('em_anomaly')) {
      this.triggerEmArcs(b.x, b.y, b.id, 1.0);
    }

    if (canTriggerChainReaction && b.gravityCharged && this.isEventActive('gravity_anomaly')) {
      const radMult =
        1 +
        getFamParam(this.stats, 'gravity_anomaly', 'radius_add', 0) +
        (this.elapsedRunning <= GRAVITY_WAVE_CONSTANTS.openingBoostSec
          ? getFamParam(this.stats, 'gravity_anomaly', 'opening_wave_add', 0)
          : 0);
      const dmgMult =
        1 +
        getFamParam(this.stats, 'gravity_anomaly', 'pulse_damage_add', 0) +
        (this.elapsedRunning <= GRAVITY_WAVE_CONSTANTS.openingBoostSec
          ? getFamParam(this.stats, 'gravity_anomaly', 'opening_wave_add', 0)
          : 0);
      const baseGravityDamage = Math.max(
        GRAVITY_WAVE_CONSTANTS.baseDamage,
        this.stats.impactPower * 0.42,
      );
      this.triggerGravityWave(
        b.x,
        b.y,
        GRAVITY_WAVE_CONSTANTS.baseRadius * radMult,
        baseGravityDamage * dmgMult,
      );
      const gravRechargeChance = getFamParam(this.stats, 'gravity_anomaly', 'k_grav_recharge', 0);
      if (gravRechargeChance > 0 && Math.random() < gravRechargeChance) {
        this.chargeRandomBody('gravity');
      }
    }

    if (canTriggerChainReaction && b.eventCore === 'cataclysm' && this.isEventActive('cataclysm')) {
      const pParams = computePulsarParams(this.stats);
      this.pulsars.push({
        id: this.allocId(),
        x: b.x,
        y: b.y,
        angle: randomRange(0, Math.PI * 2),
        angularVel: 1.35,
        timeLeft: pParams.duration,
        fireTimer: 0.08,
        beams: pParams.beams,
        reach: pParams.reach,
        interval: pParams.interval,
      });
      this.callbacks.onSound?.('pulsar', 1);
      this.pushBanner('Сверхновая! Пульсар активирован', 2.0);
    }
  }

  private spawnBodyFragments(b: BodyEntity, source: DestroySource): void {
    const count = dropParticleCount(b.nativeEpoch, b.sizeTier, b.isFutureProjection);
    const streamBonusMass = b.isStreamMember
      ? 1 + getFamParam(this.stats, 'matter_stream', 'stream_mass_value_add', 0)
      : 1;
    const streamBonusDust = b.isStreamMember
      ? 1 + getFamParam(this.stats, 'matter_stream', 'value_add', 0)
      : 1;
    const chainStreamBonus =
      b.isStreamMember && this.chainCount >= 10
        ? 1 + getFamParam(this.stats, 'cascade', 'k_chain_stream_bonus', 0)
        : 1;
    const streamCascadeMassBonus =
      b.isStreamMember && source === 'cascade'
        ? 1 + getFamParam(this.stats, 'matter_stream', 'cascade_kill_mass_add', 0)
        : 1;
    const growthGainMult =
      this.growthGainBuffLeft > 0
        ? 1 + getFamParam(this.stats, 'misc', 'growth_gain_add', 0)
        : 1;
    const centerDustBonus = b.isOrbitalCenter
      ? 1 + getFamParam(this.stats, 'capture', 'center_stardust_add', 0)
      : 1;
    const goldMassMult =
      b.affix === 'rare_gold' ? 1 + getFamParam(this.stats, 'gold_diamond', 'gold_mass_add', 0) : 1;

    const rawChainMult = computeChainMultiplier(
      this.chainCount,
      this.stats.adds.chain_stardust_cap_add ?? 0,
    );
    const chainMassMult = 1 + (rawChainMult - 1) * 0.55;
    const growthMomentumMult = computeGrowthMomentumMultiplier(this.growthIndex);

    const totalMatter =
      b.massValue *
      this.stageMassScale *
      this.stats.massGainMultiplier *
      this.epochResonanceMult *
      chainMassMult *
      growthMomentumMult *
      streamBonusMass *
      chainStreamBonus *
      streamCascadeMassBonus *
      growthGainMult *
      goldMassMult;

    let dustBudget = 0;
    let goldBudget = 0;
    let diamondBudget = 0;
    let colorKind: FragmentEntity['colorKind'] = b.isStreamMember ? 'stream' : 'dust';

    if (b.affix === 'rare_gold') {
      colorKind = 'gold';
      const goldValueAdd = getFamParam(this.stats, 'gold_diamond', 'gold_value_add', 0);
      const goldGravAdd =
        source === 'gravity'
          ? getFamParam(this.stats, 'gold_diamond', 'gold_in_gravity_reward_add', 0)
          : 0;
      goldBudget = count * (this.stats.goldRewardMult + goldValueAdd + goldGravAdd);
      dustBudget = b.stardustValue * this.stageStardustScale * 0.4 * growthGainMult;
    } else if (b.affix === 'rare_diamond') {
      colorKind = 'diamond';
      const diamGravAdd =
        source === 'gravity'
          ? getFamParam(this.stats, 'gold_diamond', 'diamond_in_gravity_reward_add', 0)
          : 0;
      diamondBudget = this.stats.diamondRewardMult / 4 + diamGravAdd;
      dustBudget =
        b.stardustValue *
        this.stageStardustScale *
        this.stats.diamondRewardMult *
        (1 + diamGravAdd) *
        0.45 *
        growthGainMult;
    } else {
      const chainDustBonus =
        1 +
        Math.min(
          this.stats.chainStardustCap,
          this.chainCount * this.stats.chainStardustPerCount,
        ) +
        (this.chainCount * getFamParam(this.stats, 'misc', 'chain_stardust_per_count_add', 0));
      dustBudget =
        b.stardustValue *
        this.stageStardustScale *
        centerDustBonus *
        streamBonusDust *
        chainStreamBonus *
        growthGainMult *
        chainDustBonus;
    }

    if (source === 'swallow') {
      this.absorbFragment({
        id: this.allocId(),
        x: b.x,
        y: b.y,
        vx: 0,
        vy: 0,
        matter: totalMatter,
        stardust: dustBudget,
        gold: goldBudget,
        diamond: diamondBudget,
        baseMatter: totalMatter,
        baseStardust: dustBudget,
        freeLeft: 0,
        looseLeft: 0,
        size: 5,
        captured: true,
        magnetForced: true,
        pullTime: 0,
        colorKind,
      });
      return;
    }

    const freeFlight = randomRange(
      TUNING.fragment.freeFlightMin,
      TUNING.fragment.freeFlightMax,
    );
    const perMatter = totalMatter / count;
    const perDust = dustBudget / count;
    const perGold = goldBudget / count;
    const perDiamond = diamondBudget / count;

    for (let i = 0; i < count; i++) {
      if (this.fragments.length >= TUNING.fragment.hardCap) {
        this.mergeOldestFragments();
      }
      const ang = (i * Math.PI * 2) / count + randomRange(-0.25, 0.25);
      const spd = randomRange(110, 260);
      this.fragments.push({
        id: this.allocId(),
        x: b.x + Math.cos(ang) * (b.radius * 0.3),
        y: b.y + Math.sin(ang) * (b.radius * 0.3),
        vx: Math.cos(ang) * spd + b.vx * 0.25,
        vy: Math.sin(ang) * spd + b.vy * 0.25,
        matter: perMatter,
        stardust: perDust,
        gold: perGold,
        diamond: perDiamond,
        baseMatter: perMatter,
        baseStardust: perDust,
        freeLeft: freeFlight,
        looseLeft: TUNING.fragment.looseLifetime,
        size: b.affix === 'rare_diamond' ? 7 : b.affix === 'rare_gold' ? 6 : 4.5,
        captured: false,
        magnetForced: false,
        pullTime: 0,
        colorKind,
      });
    }
  }

  private mergeOldestFragments(): void {
    if (this.fragments.length < 4) return;
    const a = this.fragments.shift()!;
    const b = this.fragments[0];
    b.matter += a.matter;
    b.stardust += a.stardust;
    b.gold += a.gold;
    b.diamond += a.diamond;
    b.baseMatter += a.baseMatter;
    b.baseStardust += a.baseStardust;
    b.size = Math.min(10, b.size + 0.5);
  }

  private spawnShards(
    x: number,
    y: number,
    count: number,
    damage: number,
    fromKillCascade: boolean,
  ): void {
    const speed = SHARD_CONSTANTS.speed;
    const range = SHARD_CONSTANTS.range * (1 + getFamParam(this.stats, 'cascade', 'range_add', 0));
    const bounces = Math.round(getFamParam(this.stats, 'cascade', 'hop_add', 0));
    const splits = Math.round(getFamParam(this.stats, 'cascade', 'split_count', 0));
    const splitRatio = getFamParam(this.stats, 'cascade', 'split_ratio', 0.35);
    const baseAngle = randomRange(0, Math.PI * 2);

    for (let i = 0; i < count; i++) {
      if (this.shards.length >= SHARD_CONSTANTS.maxActive) break;
      const a = baseAngle + (i * Math.PI * 2) / Math.max(1, count);
      this.shards.push({
        id: this.allocId(),
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        damage,
        rangeLeft: range,
        bouncesLeft: bounces,
        splitsRemaining: splits,
        isSplitChild: false,
        splitRatio,
        isFromSystemHit: false,
        isFromKillCascade: fromKillCascade,
        regenPct: getFamParam(this.stats, 'cascade', 'regen_damage_add', 0),
        bouncesDone: 0,
        hitIds: new Set<number>(),
      });
    }
  }

  private stepShards(dt: number): void {
    const ionizeChance = getFamParam(this.stats, 'em_anomaly', 'cascade_hit_ionize_chance', 0);
    const ionizeSec = getFamParam(this.stats, 'em_anomaly', 'cascade_hit_ionize_sec', 3);
    const onIonArcChance = getFamParam(this.stats, 'em_anomaly', 'cascade_on_ionized_arc_chance', 0);
    const onIonArcRatio = getFamParam(this.stats, 'em_anomaly', 'cascade_on_ionized_arc_ratio', 0.5);
    const decaySet = getFamParam(this.stats, 'cascade', 'decay_set', SHARD_CONSTANTS.baseDecay);
    const systemBounceAdd = getFamParam(this.stats, 'cascade', 'system_hit_bounce_damage_add', 0);
    const foodClusterCount = Math.round(getFamParam(this.stats, 'cascade', 'chain_food_cluster', 0));

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      const stepDist = Math.hypot(s.vx, s.vy) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rangeLeft -= stepDist;

      let consumed = false;
      for (const b of [...this.bodies]) {
        if (b.hp <= 0 || b.collisionScale <= 0 || s.hitIds.has(b.id)) continue;
        if (Math.hypot(b.x - s.x, b.y - s.y) <= b.radius + 7) {
          s.hitIds.add(b.id);
          if (ionizeChance > 0 && Math.random() < ionizeChance) {
            b.ionizedUntil = Math.max(b.ionizedUntil, this.elapsedRunning + ionizeSec);
            b.ionizedExtraTaken = Math.max(
              b.ionizedExtraTaken,
              getFamParam(this.stats, 'em_anomaly', 'ionize_taken_add', 0.15),
            );
          }
          if (
            onIonArcChance > 0 &&
            b.ionizedUntil > this.elapsedRunning &&
            this.cascadeIonizeCooldown <= 0 &&
            Math.random() < onIonArcChance &&
            this.isEventActive('em_anomaly')
          ) {
            this.cascadeIonizeCooldown = 0.5;
            this.triggerEmArcs(b.x, b.y, b.id, onIonArcRatio);
          }

          if (this.isOrbitalSystemMember(b)) {
            s.isFromSystemHit = true;
            if (systemBounceAdd > 0) {
              s.damage *= 1 + systemBounceAdd;
            }
          }

          this.applySecondaryDamage(b, s.damage, 'cascade', true, !s.isSplitChild);

          if (s.bouncesDone >= 2 && foodClusterCount > 0) {
            const perMatter = Math.max(
              0.25,
              b.massValue * 0.12 * this.stats.massGainMultiplier,
            );
            const perDust = Math.max(0.5, b.stardustValue * 0.12);
            for (let fc = 0; fc < foodClusterCount; fc++) {
              if (this.fragments.length >= TUNING.fragment.hardCap) {
                this.mergeOldestFragments();
              }
              const fang = randomRange(0, Math.PI * 2);
              const fspd = randomRange(70, 160);
              this.fragments.push({
                id: this.allocId(),
                x: b.x,
                y: b.y,
                vx: Math.cos(fang) * fspd,
                vy: Math.sin(fang) * fspd,
                matter: perMatter,
                stardust: perDust,
                gold: 0,
                diamond: 0,
                baseMatter: perMatter,
                baseStardust: perDust,
                freeLeft: 0.16,
                looseLeft: TUNING.fragment.looseLifetime,
                size: 4.2,
                captured: false,
                magnetForced: false,
                pullTime: 0,
                colorKind: 'dust',
              });
            }
          }

          if (!s.isSplitChild && s.splitsRemaining > 0 && this.shards.length < SHARD_CONSTANTS.maxActive) {
            const ang = Math.atan2(s.vy, s.vx);
            for (let sp = 0; sp < s.splitsRemaining; sp++) {
              const offset = sp % 2 === 0 ? 0.55 : -0.55;
              const childSpd = Math.hypot(s.vx, s.vy);
              this.shards.push({
                id: this.allocId(),
                x: s.x,
                y: s.y,
                vx: Math.cos(ang + offset) * childSpd,
                vy: Math.sin(ang + offset) * childSpd,
                damage: s.damage * s.splitRatio,
                rangeLeft: 260,
                bouncesLeft: 0,
                splitsRemaining: 0,
                isSplitChild: true,
                splitRatio: 0,
                isFromSystemHit: false,
                isFromKillCascade: s.isFromKillCascade,
                regenPct: 0,
                bouncesDone: 0,
                hitIds: new Set(s.hitIds),
              });
            }
          }

          if (s.bouncesLeft > 0) {
            s.bouncesLeft -= 1;
            s.bouncesDone += 1;
            s.damage *= Math.max(0.15, decaySet);
            const nextTarget = this.bodies.find(
              (cand) =>
                cand.collisionScale > 0 &&
                !s.hitIds.has(cand.id) &&
                Math.hypot(cand.x - s.x, cand.y - s.y) < 360,
            );
            const spd = Math.hypot(s.vx, s.vy);
            if (nextTarget) {
              const a = Math.atan2(nextTarget.y - s.y, nextTarget.x - s.x);
              s.vx = Math.cos(a) * spd;
              s.vy = Math.sin(a) * spd;
            } else {
              s.vx = -s.vx;
              s.vy = -s.vy;
            }
          } else {
            consumed = true;
          }
          break;
        }
      }

      if (consumed || s.rangeLeft <= 0) {
        this.shards.splice(i, 1);
      }
    }
  }

  private triggerEmArcs(
    originX: number,
    originY: number,
    excludeId: number,
    damageRatio: number,
    maxInitialTargets?: number,
  ): void {
    if (this.arcs.length >= TUNING.spawn.effectHardCap) return;
    this.callbacks.onSound?.('arc', 1.15);

    const targetsCount =
      maxInitialTargets ??
      (ARC_CONSTANTS.baseTargets +
        Math.round(getFamParam(this.stats, 'em_anomaly', 'arc_targets_add', 0)));
    const baseHopsCount =
      ARC_CONSTANTS.baseHops + Math.round(getFamParam(this.stats, 'em_anomaly', 'hop_add', 0));
    const goldExtraHops = Math.round(
      getFamParam(this.stats, 'em_anomaly', 'gold_conduct_hop_add', 0),
    );
    const range =
      ARC_CONSTANTS.baseRange * (1 + getFamParam(this.stats, 'em_anomaly', 'arc_range_add', 0));
    const baseArcDmg = Math.max(ARC_CONSTANTS.baseDamage, this.stats.impactPower * 0.38);
    const baseDmg =
      baseArcDmg *
      (1 + getFamParam(this.stats, 'em_anomaly', 'arc_damage_add', 0)) *
      damageRatio;
    const ionizeSec = getFamParam(this.stats, 'em_anomaly', 'ionize_sec', 0);
    const lastHopBonus = 1 + getFamParam(this.stats, 'em_anomaly', 'last_hop_damage_add', 0);

    const visited = new Set<number>([excludeId]);
    const initialPicks = this.bodies
      .filter(
        (b) =>
          b.collisionScale > 0 &&
          !visited.has(b.id) &&
          Math.hypot(b.x - originX, b.y - originY) <= range,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - originX, a.y - originY) - Math.hypot(b.x - originX, b.y - originY),
      )
      .slice(0, targetsCount);

    for (const first of initialPicks) {
      let curX = originX;
      let curY = originY;
      let cur: BodyEntity | undefined = first;
      let hopDmg = baseDmg;
      let remainingHops = baseHopsCount;

      for (let h = 0; h < remainingHops && cur; h++) {
        visited.add(cur.id);
        if (cur.affix === 'rare_gold' && goldExtraHops > 0) {
          remainingHops += goldExtraHops;
        }
        this.arcs.push({
          x1: curX,
          y1: curY,
          x2: cur.x,
          y2: cur.y,
          life: 0.24,
          maxLife: 0.24,
        });
        if (ionizeSec > 0) {
          cur.ionizedUntil = Math.max(cur.ionizedUntil, this.elapsedRunning + ionizeSec);
          cur.ionizedExtraTaken = Math.max(
            cur.ionizedExtraTaken,
            getFamParam(this.stats, 'em_anomaly', 'ionize_taken_add', 0.15),
          );
        }
        const appliedDmg = h === remainingHops - 1 ? hopDmg * lastHopBonus : hopDmg;
        this.applySecondaryDamage(cur, appliedDmg, 'em');

        curX = cur.x;
        curY = cur.y;
        hopDmg *= ARC_CONSTANTS.decay;

        const nextBody = this.bodies.find(
          (cand) =>
            cand.collisionScale > 0 &&
            !visited.has(cand.id) &&
            Math.hypot(cand.x - curX, cand.y - curY) <= range * 0.85,
        );
        cur = nextBody;
      }
    }
  }

  private triggerGravityWave(
    x: number,
    y: number,
    radius: number,
    damage: number,
    waveDepth = 0,
    kind: 'gravity' | 'induction' = 'gravity',
  ): void {
    this.callbacks.onSound?.('gravity', waveDepth > 0 ? 0.9 : 1);
    this.gravityWaves.push({
      x,
      y,
      radius: 18,
      maxRadius: radius,
      life: 0.38,
      maxLife: 0.38,
      kind,
    });

    const inRange = this.bodies.filter(
      (b) => b.collisionScale > 0 && Math.hypot(b.x - x, b.y - y) <= radius,
    );
    const perBodyBonus =
      Math.min(10, inRange.length) *
      getFamParam(this.stats, 'gravity_anomaly', 'per_body_damage_add', 0);
    const crowd6Bonus =
      inRange.length >= 6 ? getFamParam(this.stats, 'gravity_anomaly', 'crowd6_damage_add', 0) : 0;
    const systemBuffMult =
      kind === 'gravity' && this.gravitySystemBuffLeft > 0
        ? 1 + getFamParam(this.stats, 'gravity_anomaly', 'system_kill_damage_add', 0)
        : 1;
    const centerDamageAdd =
      kind === 'gravity'
        ? getFamParam(this.stats, 'gravity_anomaly', 'center_damage_add', 0)
        : 0;
    const waveIonArcRatio =
      kind === 'gravity'
        ? getFamParam(this.stats, 'gravity_anomaly', 'wave_ionized_arc_ratio', 0)
        : 0;
    const totalDmg = damage * (1 + perBodyBonus + crowd6Bonus) * systemBuffMult;

    for (const b of inRange) {
      const dx = x - b.x;
      const dy = y - b.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (b.satelliteOf === null) {
        b.vx += (dx / d) * 75;
        b.vy += (dy / d) * 75;
      }
      const centerBonus =
        centerDamageAdd > 0 ? centerDamageAdd * clamp(1 - d / Math.max(1, radius), 0, 1) : 0;
      const wasIonized = b.ionizedUntil > this.elapsedRunning;
      this.applySecondaryDamage(
        b,
        totalDmg * (1 + centerBonus),
        kind === 'induction' ? 'induction' : 'gravity',
      );
      if (
        wasIonized &&
        b.hp > 0 &&
        waveIonArcRatio > 0 &&
        this.isEventActive('em_anomaly')
      ) {
        this.triggerEmArcs(b.x, b.y, b.id, waveIonArcRatio);
      }
    }

    const maxDepth =
      GRAVITY_WAVE_CONSTANTS.secondaryBaseCap +
      Math.round(getFamParam(this.stats, 'gravity_anomaly', 'secondary_wave_cap_add', 0));
    if (kind === 'gravity' && waveDepth < maxDepth) {
      const secChance = getFamParam(this.stats, 'gravity_anomaly', 'secondary_wave_chance', 0);
      const effectiveChance =
        secChance > 0
          ? Math.max(0.05, secChance - waveDepth * GRAVITY_WAVE_CONSTANTS.secondaryChanceDecay)
          : 0;
      if (effectiveChance > 0 && Math.random() < effectiveChance) {
        this.delayedWaves.push({
          delay: 0.35,
          x,
          y,
          radius: radius * 0.9,
          damage: damage * 0.85,
          kind: 'gravity',
          waveDepth: waveDepth + 1,
        });
      }
    }
  }

  private fireEruptionWithEcho(x: number, y: number, angle: number): void {
    const sectorDeg =
      ERUPTION_CONSTANTS.baseAngleDeg +
      getFamParam(this.stats, 'eruption', 'sector_deg_add', 0);
    const isRing =
      Math.random() < getFamParam(this.stats, 'eruption', 'ring_chance', 0);
    const reach =
      ERUPTION_CONSTANTS.reach * (1 + getFamParam(this.stats, 'eruption', 'reach_add', 0));
    const hitGoldDamageAdd = getFamParam(this.stats, 'eruption', 'hit_gold_damage_add', 0);
    const goldMult = this.goldEruptionBuffLeft > 0 ? 1 + hitGoldDamageAdd : 1;
    const diamondMult = this.diamondEruptionBuffLeft > 0 ? 2.0 : 1;
    const baseEruptionDmg = Math.max(ERUPTION_CONSTANTS.baseDamage, this.stats.impactPower * 0.5);
    const dmg =
      baseEruptionDmg *
      (1 + getFamParam(this.stats, 'eruption', 'damage_add', 0)) *
      goldMult *
      diamondMult;

    this.triggerEruption(
      x,
      y,
      angle,
      isRing ? 360 : sectorDeg,
      reach,
      dmg,
      false,
    );

    const extraTargets = Math.round(getFamParam(this.stats, 'eruption', 'burst_targets_add', 0));
    if (extraTargets > 0) {
      const candidates = this.bodies.filter(
        (cand) =>
          cand.hp > 0 &&
          cand.collisionScale > 0 &&
          !cand.isFutureProjection &&
          Math.hypot(cand.x - x, cand.y - y) <= reach,
      );
      for (let t = 0; t < extraTargets && candidates.length > 0; t++) {
        const pickIdx = Math.floor(Math.random() * candidates.length);
        const target = candidates.splice(pickIdx, 1)[0];
        const targetAngle = Math.atan2(target.y - y, target.x - x);
        this.triggerEruption(
          x,
          y,
          targetAngle,
          isRing ? 360 : sectorDeg,
          reach,
          dmg,
          false,
        );
      }
    }

    const echoRatio = getFamParam(this.stats, 'eruption', 'second_wave_ratio', 0);
    if (echoRatio > 0) {
      const echoDmgAdd = getFamParam(this.stats, 'eruption', 'second_wave_damage_add', 0);
      const echoStackAdd =
        this.captureStacks *
        getFamParam(this.stats, 'eruption', 'capture_stack_second_damage_add', 0);
      this.delayedWaves.push({
        delay: ERUPTION_CONSTANTS.secondDelay,
        x,
        y,
        angle: angle + Math.PI,
        sectorDeg: (isRing ? 360 : sectorDeg) * 0.85,
        radius: reach,
        damage: dmg * echoRatio * (1 + echoDmgAdd + echoStackAdd),
        kind: 'eruption',
      });
    }
  }

  private triggerEruption(
    x: number,
    y: number,
    angle: number,
    sectorDeg: number,
    reach: number,
    damage: number,
    _isEcho: boolean,
  ): void {
    this.callbacks.onSound?.('eruption', 1);
    const sectorRad = (sectorDeg * Math.PI) / 180;
    this.eruptions.push({
      x,
      y,
      angle,
      sectorRad,
      reach,
      frontFrac: 0,
      life: ERUPTION_CONSTANTS.jetLifetime,
      maxLife: ERUPTION_CONSTANTS.jetLifetime,
    });

    const halfSector = sectorRad * 0.5;
    const radEnabled = getFamParam(this.stats, 'eruption', 'radiation_enabled', 0) > 0;
    const scorchChance = getFamParam(this.stats, 'eruption', 'scorch_chance', 0);
    const ionizedHitArcRatio = getFamParam(this.stats, 'em_anomaly', 'ionized_hit_arc_ratio', 0);

    for (const b of [...this.bodies]) {
      if (b.hp <= 0 || b.collisionScale <= 0) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach) continue;

      if (sectorDeg < 359) {
        let diff = Math.atan2(dy, dx) - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > halfSector) continue;
      }

      if (b.affix === 'rare_gold' && getFamParam(this.stats, 'eruption', 'hit_gold_damage_add', 0) > 0) {
        this.goldEruptionBuffLeft = ERUPTION_CONSTANTS.goldDamageBuffSec;
      }
      if (
        b.affix === 'rare_diamond' &&
        getFamParam(this.stats, 'eruption', 'hit_diamond_damage_add', 0) > 0
      ) {
        this.diamondEruptionBuffLeft = ERUPTION_CONSTANTS.diamondDamageBuffSec;
      }

      const wasIonized = b.ionizedUntil > this.elapsedRunning;

      if (scorchChance > 0 && Math.random() < scorchChance) {
        b.scorchedUntil =
          this.elapsedRunning + getFamParam(this.stats, 'eruption', 'scorch_duration', 2.4);
        b.scorchedTickDmg = damage * getFamParam(this.stats, 'eruption', 'scorch_tick_ratio', 0.3);
      }

      const prevHp = b.hp;
      this.applySecondaryDamage(b, damage, 'eruption');
      if (
        wasIonized &&
        ionizedHitArcRatio > 0 &&
        this.eruptionIonizeCooldown <= 0 &&
        this.isEventActive('em_anomaly')
      ) {
        this.eruptionIonizeCooldown = 0.5;
        this.triggerEmArcs(b.x, b.y, b.id, ionizedHitArcRatio, 1);
      }
      if (prevHp > 0 && b.hp <= 0 && radEnabled && this.radZones.length < ERUPTION_CONSTANTS.radZoneCap) {
        const radRadius =
          ERUPTION_CONSTANTS.radZoneRadius *
          (1 + getFamParam(this.stats, 'eruption', 'radiation_radius_add', 0));
        const radDmg =
          ERUPTION_CONSTANTS.radiationBaseDamage *
          (1 + getFamParam(this.stats, 'eruption', 'radiation_damage_add', 0));
        const radDur =
          ERUPTION_CONSTANTS.radZoneSec *
          (1 + getFamParam(this.stats, 'eruption', 'radiation_duration_add', 0));
        this.radZones.push({
          id: this.allocId(),
          x: b.x,
          y: b.y,
          radius: radRadius,
          timeLeft: radDur,
          tickTimer: ERUPTION_CONSTANTS.radZoneTick,
          damagePerTick: radDmg,
        });
      }
    }
  }

  private stepRadZones(dt: number): void {
    for (let i = this.radZones.length - 1; i >= 0; i--) {
      const z = this.radZones[i];
      z.timeLeft -= dt;
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer += ERUPTION_CONSTANTS.radZoneTick;
        for (const b of [...this.bodies]) {
          if (b.hp <= 0 || b.collisionScale <= 0) continue;
          if (Math.hypot(b.x - z.x, b.y - z.y) <= z.radius + b.radius * 0.3) {
            this.applySecondaryDamage(b, z.damagePerTick, 'scorch', true);
          }
        }
      }
      if (z.timeLeft <= 0) {
        this.radZones.splice(i, 1);
      }
    }
  }

  private stepPulsars(dt: number): void {
    const rareDebrisShare = getFamParam(this.stats, 'cataclysm', 'debris_rare_share', 0);
    for (let i = this.pulsars.length - 1; i >= 0; i--) {
      const p = this.pulsars[i];
      p.timeLeft -= dt;
      p.angle += p.angularVel * dt;
      p.fireTimer -= dt;

      if (p.fireTimer <= 0) {
        p.fireTimer += p.interval;
        for (let bIdx = 0; bIdx < p.beams; bIdx++) {
          const jetAngle = p.angle + (bIdx * Math.PI * 2) / p.beams;
          this.pulsarJets.push({
            x: p.x,
            y: p.y,
            angle: jetAngle,
            reach: p.reach,
            frontProgress: 0,
            life: 0.28,
            maxLife: 0.28,
          });
          const cosA = Math.cos(jetAngle);
          const sinA = Math.sin(jetAngle);
          for (const target of [...this.bodies]) {
            if (target.hp <= 0 || target.collisionScale <= 0) continue;
            const tx = target.x - p.x;
            const ty = target.y - p.y;
            const proj = tx * cosA + ty * sinA;
            if (proj < 0 || proj > p.reach) continue;
            const perp = Math.abs(-tx * sinA + ty * cosA);
            if (perp <= target.radius + 14) {
              const dmg = target.isFutureProjection ? target.maxHp * 0.2 : target.hp;
              const wasAlive = target.hp > 0;
              this.applySecondaryDamage(target, dmg, 'pulsar', false);
              if (wasAlive && target.hp <= 0 && rareDebrisShare > 0 && Math.random() < rareDebrisShare) {
                this.bodies.push(
                  this.createBody({
                    nativeEpoch: Math.max(0, this.milestoneIndex - 1),
                    sizeTier: 1,
                    x: target.x + randomRange(-24, 24),
                    y: target.y + randomRange(-24, 24),
                    affix: 'rare_gold',
                    isEventDebris: true,
                  }),
                );
              }
            }
          }
        }
      }

      if (p.timeLeft <= 0) {
        this.pulsars.splice(i, 1);
      }
    }
  }

  private stepGammaBursts(dt: number): void {
    for (let i = this.gammaBursts.length - 1; i >= 0; i--) {
      const g = this.gammaBursts[i];
      if (g.warningLeft > 0) {
        g.warningLeft -= dt;
      } else if (g.emissionLeft > 0) {
        g.emissionLeft -= dt;
        g.frontDist += GAMMA_BURST_CONSTANTS.speed * dt;
        if (!g.hitPlayer && this.whiteCometLeft <= 0 && this.milestoneIndex < 9) {
          const rx = this.playerX - g.x;
          const ry = this.playerY - g.y;
          const proj = rx * g.dx + ry * g.dy;
          const perp = Math.abs(-rx * g.dy + ry * g.dx);
          if (
            proj >= 0 &&
            proj <= g.frontDist &&
            perp <= g.halfWidth + this.playerRadius * 0.6
          ) {
            g.hitPlayer = true;
            this.callbacks.onSound?.('danger', 0.8);
            this.shakeTrauma = 0.85;
            const keep = 1 - GAMMA_BURST_CONSTANTS.lossRate;
            this.runStardustRaw *= keep;
            this.runStardustBaseRaw *= keep;
            const gainMass = Math.max(0, this.mass - this.startMass);
            this.mass = this.startMass + gainMass * keep;
            this.gammaSlowLeft = GAMMA_BURST_CONSTANTS.recoverySec;
            this.pushBanner('Попадание гамма-луча! Замедление 80%', 2.0);
          }
        }
      } else {
        g.fadeLeft -= dt;
        if (g.fadeLeft <= 0) {
          this.gammaBursts.splice(i, 1);
        }
      }
    }
  }

  private stepFragments(dt: number, forceMagnetAll: boolean): void {
    const gravRadius = this.getFragmentGravityRadius();
    const releaseRadius = gravRadius * TUNING.fragment.captureHysteresis;
    const absorbDist = this.playerRadius + TUNING.fragment.absorbDistanceBonus;

    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const f = this.fragments[i];
      if (forceMagnetAll) f.magnetForced = true;

      if (f.freeLeft > 0) {
        f.freeLeft -= dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= Math.exp(-3.0 * dt);
        f.vy *= Math.exp(-3.0 * dt);
        continue;
      }

      const dx = this.playerX - f.x;
      const dy = this.playerY - f.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= absorbDist) {
        this.absorbFragment(f);
        this.fragments.splice(i, 1);
        continue;
      }

      if (f.magnetForced || dist <= gravRadius) {
        f.captured = true;
      } else if (dist > releaseRadius) {
        f.captured = false;
      }

      if (f.captured) {
        f.pullTime += dt;
        const safeD = Math.max(dist, 8);
        const nx = dx / safeD;
        const ny = dy / safeD;
        const tx = -ny;
        const ty = nx;
        const ramp = f.magnetForced
          ? 4.2
          : 1 +
            Math.max(0, f.pullTime - TUNING.fragment.pullRampDelay) *
              TUNING.fragment.pullRampRate;
        const pullAccel =
          (this.stats.fragmentGravityStrength * ramp) /
          Math.pow(safeD / Math.max(20, gravRadius) + TUNING.fragment.pullSoftening, TUNING.fragment.pullExponent);
        const swirl = pullAccel * TUNING.fragment.swirlRatio * clamp(dist / gravRadius, 0, 1) * 0.12;

        f.vx += (nx * pullAccel + tx * swirl) * dt;
        f.vy += (ny * pullAccel + ty * swirl) * dt;
        const drag = Math.exp(-TUNING.fragment.orbitDrag * dt);
        f.vx *= drag;
        f.vy *= drag;

        const maxFragSpd = f.magnetForced ? 1450 : 980;
        const spd = Math.hypot(f.vx, f.vy);
        if (spd > maxFragSpd) {
          f.vx = (f.vx / spd) * maxFragSpd;
          f.vy = (f.vy / spd) * maxFragSpd;
        }
      } else {
        f.looseLeft -= dt;
        f.vx *= Math.exp(-2.6 * dt);
        f.vy *= Math.exp(-2.6 * dt);
        if (f.looseLeft <= 0) {
          this.fragments.splice(i, 1);
          continue;
        }
      }

      f.x += f.vx * dt;
      f.y += f.vy * dt;

      if (Math.hypot(this.playerX - f.x, this.playerY - f.y) <= absorbDist) {
        this.absorbFragment(f);
        this.fragments.splice(i, 1);
      }
    }
  }

  private absorbFragment(f: FragmentEntity): void {
    this.callbacks.onSound?.('absorb', 1 + Math.random() * 0.2);
    this.absorbPulse = Math.min(1, this.absorbPulse + 0.35);
    this.mass += f.matter;
    if (this.mass > this.peakMass) {
      this.peakMass = this.mass;
    }
    this.runStardustRaw += f.stardust;
    this.runStardustBaseRaw += f.baseStardust;
    this.runGoldRaw += f.gold;
    this.runDiamondRaw += f.diamond;

    const milestone = MILESTONES[this.milestoneIndex];
    while (
      this.growthIndex < milestone.growthThresholds.length &&
      this.peakMass >= milestone.growthThresholds[this.growthIndex]
    ) {
      this.growthIndex += 1;
      const reachedFinal = this.growthIndex >= milestone.growthThresholds.length;
      const rippleCap = this.reducedEffects ? 4 : 8;
      if (this.growthRipples.length >= rippleCap) {
        this.growthRipples.shift();
      }
      if (reachedFinal && !this.wonMilestone) {
        this.wonMilestone = true;
        this.callbacks.onSound?.('win', 1);
        this.growthRipples.push({
          x: this.playerX,
          y: this.playerY,
          radius: this.playerRadius,
          maxRadius: this.playerRadius * 4.2,
          life: 0.75,
          maxLife: 0.75,
          isBreakthrough: true,
        });
        this.transitionVisual = {
          label: milestone.nextEpochId ? `Прорыв в ${milestone.nextEpochId}!` : 'Абсолютная сингулярность!',
          sublabel: milestone.displayName,
          life: 2.8,
          maxLife: 2.8,
          isBreakthrough: true,
        };
        this.pushBanner(`Этап ${milestone.id} пройден! Открыта новая эпоха`, 3.0);
      } else {
        this.callbacks.onSound?.('growth', 1 + this.growthIndex * 0.08);
        this.growthRipples.push({
          x: this.playerX,
          y: this.playerY,
          radius: this.playerRadius,
          maxRadius: this.playerRadius * 2.5,
          life: 0.45,
          maxLife: 0.45,
          isBreakthrough: false,
        });
        this.transitionVisual = {
          label: `Эволюция ${this.growthIndex}/${milestone.growthThresholds.length}`,
          sublabel: milestone.displayName,
          life: 1.4,
          maxLife: 1.4,
          isBreakthrough: false,
        };
        this.pushBanner(
          `Рост ${this.growthIndex}/${milestone.growthThresholds.length}`,
          1.4,
        );
      }

      const growthGainSec = getFamParam(this.stats, 'misc', 'growth_gain_sec', 0);
      if (growthGainSec > 0) {
        this.growthGainBuffLeft = Math.max(this.growthGainBuffLeft, growthGainSec);
      }
      if (getFamParam(this.stats, 'matter_stream', 'k_growth_ring_stream', 0) > 0) {
        this.spawnMatterStream();
      }
    }
  }

  private stepRefill(dt: number): void {
    this.refillTimer -= dt;
    if (this.refillTimer > 0) return;
    this.refillTimer = TUNING.spawn.refillInterval;

    const regularBodies = this.bodies.filter(
      (b) =>
        !b.isFutureProjection &&
        !b.isComet &&
        !b.isStreamMember &&
        !b.isEventDebris &&
        b.satelliteOf === null,
    ).length;

    const deficit = this.desiredFieldCount - regularBodies;
    if (deficit <= 0) return;

    const batchLimit = Math.max(5, Math.ceil(this.desiredFieldCount * 0.35));
    const toSpawn = Math.min(deficit, batchLimit);
    const pool = buildFieldEpochPool(this.milestoneIndex, this.desiredFieldCount);
    for (let i = 0; i < toSpawn; i++) {
      const ep = pool[Math.floor(Math.random() * pool.length)] ?? this.milestoneIndex;
      this.spawnTargetForEpoch(ep, false);
    }
  }

  private emitShatterDebris(body: BodyEntity): void {
    const cap = this.reducedEffects ? 22 : 76;
    const shardCount = this.reducedEffects ? 2 : clamp(4 + body.sizeTier, 4, 7);
    const meta = EPOCH_TARGET_BY_EPOCH[body.nativeEpoch];
    const fractureProfile = meta?.fractureProfile ?? 'stone';
    const isStarProfile = fractureProfile === 'star' || body.nativeEpoch >= 6;
    const isIceProfile = fractureProfile === 'ice' || body.affix === 'rare_diamond';

    let fillColor = meta?.fillColor ?? '#94a3b8';
    let edgeColor = meta?.edgeColor ?? '#cbd5e1';
    let isAdditive = false;

    if (body.affix === 'rare_gold') {
      fillColor = '#eab308';
      edgeColor = '#fef08a';
      isAdditive = true;
    } else if (body.affix === 'rare_diamond') {
      fillColor = '#38bdf8';
      edgeColor = '#e0f2fe';
      isAdditive = true;
    } else if (body.isStreamMember) {
      fillColor = '#34d399';
      edgeColor = '#d1fae5';
      isAdditive = true;
    } else if (body.isComet) {
      fillColor = body.isMagneticComet ? '#38bdf8' : '#f8fafc';
      edgeColor = '#ffffff';
      isAdditive = true;
    } else if (isStarProfile) {
      isAdditive = true;
    }

    for (let index = 0; index < shardCount; index++) {
      if (this.shatterShards.length >= cap) {
        this.shatterShards.shift();
      }
      const angle = (index * Math.PI * 2) / shardCount + randomRange(-0.35, 0.35);
      const speed = randomRange(115, 290) * (isIceProfile ? 1.2 : isStarProfile ? 1.3 : 1);
      const shardRadius = clamp(body.radius * randomRange(0.24, 0.44), 4.5, 22);
      const vertexCount = isIceProfile ? 3 : fractureProfile === 'rubble' ? 4 : 5;
      const vertices: Array<[number, number]> = [];
      for (let v = 0; v < vertexCount; v++) {
        const va = (v * Math.PI * 2) / vertexCount + randomRange(-0.22, 0.22);
        const vr = shardRadius * randomRange(0.55, 1.15);
        vertices.push([Math.cos(va) * vr, Math.sin(va) * vr]);
      }
      const maxLife = randomRange(0.36, 0.62);
      this.shatterShards.push({
        x: body.x + Math.cos(angle) * body.radius * 0.35,
        y: body.y + Math.sin(angle) * body.radius * 0.35,
        vx: body.vx * 0.28 + Math.cos(angle) * speed,
        vy: body.vy * 0.28 + Math.sin(angle) * speed,
        rotation: randomRange(0, Math.PI * 2),
        angularVelocity: randomRange(-8.5, 8.5),
        radius: shardRadius,
        vertices,
        fillColor,
        edgeColor,
        fractureProfile,
        isAdditive,
        life: maxLife,
        maxLife,
      });
    }
  }

  private stepVisuals(dt: number): void {
    this.absorbPulse = Math.max(0, this.absorbPulse - dt * 3.5);

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
    for (let i = this.gravityWaves.length - 1; i >= 0; i--) {
      const w = this.gravityWaves[i];
      w.life -= dt;
      const p = 1 - Math.max(0, w.life / w.maxLife);
      w.radius = lerp(18, w.maxRadius, p);
      if (w.life <= 0) this.gravityWaves.splice(i, 1);
    }
    for (let i = this.eruptions.length - 1; i >= 0; i--) {
      const e = this.eruptions[i];
      e.life -= dt;
      const p = 1 - Math.max(0, e.life / e.maxLife);
      e.frontFrac = clamp(p / ERUPTION_CONSTANTS.jetFrontFraction, 0, 1);
      if (e.life <= 0) this.eruptions.splice(i, 1);
    }
    for (let i = this.pulsarJets.length - 1; i >= 0; i--) {
      const j = this.pulsarJets[i];
      j.life -= dt;
      j.frontProgress = 1 - Math.max(0, j.life / j.maxLife);
      if (j.life <= 0) this.pulsarJets.splice(i, 1);
    }
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.life -= dt;
      fn.y += fn.vy * dt;
      if (fn.life <= 0) this.floatingNumbers.splice(i, 1);
    }
    for (let i = this.playerTrail.length - 1; i >= 0; i--) {
      this.playerTrail[i].life -= dt;
      if (this.playerTrail[i].life <= 0) this.playerTrail.splice(i, 1);
    }
    for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
      const fl = this.impactFlashes[i];
      fl.life -= dt;
      const p = 1 - Math.max(0, fl.life / fl.maxLife);
      fl.radius = lerp(fl.maxRadius * 0.25, fl.maxRadius, p);
      if (fl.life <= 0) this.impactFlashes.splice(i, 1);
    }
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const pt = this.burstParticles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-3.4 * dt);
      pt.vy *= Math.exp(-3.4 * dt);
      if (pt.life <= 0) this.burstParticles.splice(i, 1);
    }
    for (let i = this.shatterShards.length - 1; i >= 0; i--) {
      const debris = this.shatterShards[i];
      debris.life -= dt;
      debris.x += debris.vx * dt;
      debris.y += debris.vy * dt;
      debris.rotation += debris.angularVelocity * dt;
      const drag = Math.exp(-2.6 * dt);
      debris.vx *= drag;
      debris.vy *= drag;
      if (debris.life <= 0) this.shatterShards.splice(i, 1);
    }
    for (let i = this.growthRipples.length - 1; i >= 0; i--) {
      const gr = this.growthRipples[i];
      gr.life -= dt;
      const p = 1 - Math.max(0, gr.life / gr.maxLife);
      gr.radius = lerp(this.playerRadius, gr.maxRadius, p);
      if (gr.life <= 0) this.growthRipples.splice(i, 1);
    }
    if (this.transitionVisual) {
      this.transitionVisual.life -= dt;
      if (this.transitionVisual.life <= 0) {
        this.transitionVisual = null;
      }
    }
  }

  private spawnFloater(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize: number,
    isCrit: boolean,
  ): void {
    if (this.floatingNumbers.length > 50) return;
    this.floatingNumbers.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      fontSize,
      isCrit,
    });
  }

  private finalizeRun(): void {
    if (this.finishedEmitted) return;
    this.finishedEmitted = true;
    this.phase = 'finished';
    this.callbacks.onSound?.(this.wonMilestone ? 'win' : 'end', 1);

    const avgChain =
      this.chainSamples.length > 0
        ? this.chainSamples.reduce((a, b) => a + b, 0) / this.chainSamples.length
        : 1;
    const comboMult = clamp(avgChain, 1, this.stats.comboCap);
    const stardustEarned = computeEarnedStardust(
      this.runStardustRaw,
      this.stats.stardustGainMult,
      comboMult,
      this.runStardustBaseRaw,
    );

    const goldMult = TUNING.economy.goldEpochMultipliers[this.milestoneIndex] ?? 1;
    const diamMult = TUNING.economy.diamondEpochMultipliers[this.milestoneIndex] ?? 1;
    const goldCredited = creditCurrency(this.runGoldRaw, this.goldFraction, goldMult);
    const diamondCredited = creditCurrency(this.runDiamondRaw, this.diamondFraction, diamMult);

    const milestone = MILESTONES[this.milestoneIndex];
    const totalScore = computeLeaderboardScore(this.peakMass);

    const summary: RunSummarySnapshot = {
      milestoneId: milestone.id,
      milestoneIndex: this.milestoneIndex,
      epochId: `E${this.milestoneIndex}`,
      epochName: milestone.displayName,
      won: this.wonMilestone,
      breakthroughs: this.wonMilestone && milestone.nextEpochId ? [milestone.nextEpochId] : [],
      durationSec: this.elapsedRunning,
      finalMass: this.mass,
      peakMass: this.peakMass,
      growthIndex: this.growthIndex,
      growthTotal: milestone.growthThresholds.length,
      stardustBase: Math.floor(this.runStardustBaseRaw),
      stardustEarned,
      goldEarned: goldCredited.earned,
      diamondEarned: diamondCredited.earned,
      comboMult,
      maxChain: this.maxChain,
      killsTotal: this.killsTotal,
      goldKills: this.goldKills,
      diamondKills: this.diamondKills,
      totalScore,
      isNewMilestoneRecord: this.wonMilestone && !this.saveSnapshot.completedMilestones.includes(this.milestoneIndex),
      isNewLeaderboardRecord: totalScore > this.saveSnapshot.bestScore,
    };

    this.callbacks.onFinish?.(summary, {
      nextDiamondState: this.diamondState,
      nextGoldFraction: goldCredited.nextFraction,
      nextDiamondFraction: diamondCredited.nextFraction,
    });
  }

  getSnapshot(): HudSnapshot {
    const milestone = MILESTONES[this.milestoneIndex];
    const prevThreshold =
      this.growthIndex > 0 ? milestone.growthThresholds[this.growthIndex - 1] : this.startMass;
    const nextThreshold =
      milestone.growthThresholds[
        clamp(this.growthIndex, 0, milestone.growthThresholds.length - 1)
      ];

    const buffs: ActiveBuffBadge[] = [];
    if (this.captureStacks > 0) {
      buffs.push({
        id: 'capture',
        label: 'Захват',
        stacks: this.captureStacks,
        timeLeft: this.captureTimeLeft,
        tone: 'accent',
      });
    }
    if (this.whiteCometLeft > 0) {
      buffs.push({
        id: 'white_comet',
        label: 'Сокрушение',
        timeLeft: this.whiteCometLeft,
        tone: 'success',
      });
    }
    if (this.goldEruptionBuffLeft > 0 || this.diamondEruptionBuffLeft > 0) {
      buffs.push({
        id: 'erupt_buff',
        label: 'Усиление выброса',
        timeLeft: Math.max(this.goldEruptionBuffLeft, this.diamondEruptionBuffLeft),
        tone: 'warning',
      });
    }
    if (this.gravitySystemBuffLeft > 0) {
      buffs.push({
        id: 'gravity_system',
        label: 'Приливное возбуждение',
        timeLeft: this.gravitySystemBuffLeft,
        tone: 'accent',
      });
    }
    if (this.growthGainBuffLeft > 0) {
      buffs.push({
        id: 'growth_feedback',
        label: 'Обратная связь',
        timeLeft: this.growthGainBuffLeft,
        tone: 'success',
      });
    }
    if (this.gammaSlowLeft > 0) {
      buffs.push({
        id: 'gamma_slow',
        label: 'Гамма-замедление',
        timeLeft: this.gammaSlowLeft,
        tone: 'danger',
      });
    }

    const effMaxSpeed = this.getEffectiveMaxSpeed();
    const speedFrac = clamp(Math.hypot(this.playerVx, this.playerVy) / Math.max(1, effMaxSpeed), 0, 1.25);
    const goldMult = TUNING.economy.goldEpochMultipliers[this.milestoneIndex] ?? 1;
    const diamMult = TUNING.economy.diamondEpochMultipliers[this.milestoneIndex] ?? 1;

    return {
      phase: this.phase,
      countdownLeft: this.countdownLeft,
      timeLeft: this.timeLeft,
      totalTime: this.totalTime,
      milestoneIndex: this.milestoneIndex,
      milestoneId: milestone.id,
      epochIndex: this.milestoneIndex,
      epochId: `E${this.milestoneIndex}`,
      epochName: milestone.displayName,
      mass: this.mass,
      peakMass: this.peakMass,
      nextThreshold,
      prevThreshold,
      growthIndex: this.growthIndex,
      growthTotal: milestone.growthThresholds.length,
      wonMilestone: this.wonMilestone,
      runStardust: computeEarnedStardust(
        this.runStardustRaw,
        this.stats.stardustGainMult,
        computeChainMultiplier(this.chainCount, this.stats.adds.chain_stardust_cap_add ?? 0),
        this.runStardustBaseRaw,
      ),
      runGold: Math.floor(this.runGoldRaw * goldMult),
      runDiamond: Math.floor(this.runDiamondRaw * diamMult),
      chainCount: this.chainCount,
      chainMult: computeChainMultiplier(this.chainCount, this.stats.adds.chain_stardust_cap_add ?? 0),
      maxChain: this.maxChain,
      kills: this.killsTotal,
      speedFrac,
      buffs,
      bannerText: this.bannerText,
      m9Laws: this.m9Laws,
      targetCount: this.bodies.length,
      fragmentCount: this.fragments.length,
      graceLeft: this.graceLeft,
      transitionLabel: this.transitionVisual?.label ?? null,
      transitionProgress: this.transitionVisual
        ? 1 - this.transitionVisual.life / this.transitionVisual.maxLife
        : 0,
    };
  }
}
