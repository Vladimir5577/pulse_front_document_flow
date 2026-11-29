export type NodeCategory = 'numeric' | 'direct_mechanic' | 'synergy' | 'big_node';

export type EffectType = 'stat' | 'param' | 'grant' | 'unlock_affix' | 'unlock_event';

export interface ConstellationEffect {
  type: EffectType;
  family?: string;
  key?: string;
  id?: string;
  value?: number;
  perRank?: boolean;
}

export interface ConstellationNode {
  id: string;
  epoch: number;
  displayName: string;
  desc: string;
  category: NodeCategory;
  slot: string;
  cost: number;
  goldCost: number;
  diamondCost: number;
  maxRank: number;
  position: [number, number];
  primaryFamily: string;
  bridgeEpochs: [number, number] | null;
  requiresEpoch: number;
  requiresAny: string[];
  requiresAnyCount: number;
  requiresPurchased: string[];
  requiresPurchasedPerEpoch: number | null;
  requiresPurchasedInEitherEpoch: number | null;
  tags: string[];
  effects: ConstellationEffect[];
}

export interface EpochCore {
  id: string;
  epoch: number;
  displayName: string;
  desc: string;
  cost: number;
  position: [number, number];
  grants: Record<string, number>;
  effects: ConstellationEffect[];
}

export interface EpochMeta {
  id: string;
  index: number;
  displayName: string;
  kind: 'D' | 'G';
  unit: number;
}

export interface EpochTargetType {
  epoch: number;
  id: string;
  displayName: string;
  fractureProfile: string;
  baseRadius: number;
  hp: number;
  massValue: number;
  stardustValue: number;
  shapePoints: [number, number];
  shapeRough: number;
  fillColor: string;
  edgeColor: string;
}

export interface MilestoneDef {
  id: string;
  index: number;
  displayName: string;
  baseDurationSec: number;
  growthThresholds: number[];
  sessionFieldSize: number;
  behaviorFlags: string[];
  previewLine: string;
  nextEpochId: string | null;
}

export interface RelativeScaleRule {
  visual: number;
  collision: number;
}

export interface TuningConfig {
  impact: {
    baseImpactPower: number;
    sameTargetImpactCooldown: number;
    baseCollisionSlowdown: number;
    recoilRatioMin: number;
    recoilRatioMax: number;
    targetPushFactor: number;
  };
  captureBuff: {
    duration: number;
    stackCap: number;
    impactPerStack: number;
    speedPerStack: number;
    gravityPerStack: number;
    lootFoodRatio: number;
  };
  player: {
    baseMaxSpeed: number;
    baseAcceleration: number;
    baseTurnAssist: number;
    cameraFollowSmoothing: number;
    pointerDeadzone: number;
    radiusBase: number;
    radiusLogCoeff: number;
    radiusMax: number;
    massGainMultiplier: number;
    startMassBase: number;
    startMassRatioOfPrevFinal: number;
  };
  fragment: {
    baseGravityRadius: number;
    baseGravityStrength: number;
    pullExponent: number;
    pullSoftening: number;
    swirlRatio: number;
    orbitDrag: number;
    captureHysteresis: number;
    pullRampDelay: number;
    pullRampRate: number;
    enemyPullFactor: number;
    enemyPullVmax: number;
    enemyPullRampDelay: number;
    enemyPullRampRate: number;
    enemyPullVmaxChaseMult: number;
    enemyPullAccelRampMult: number;
    enemyPullSizeResist: number;
    freeFlightMin: number;
    freeFlightMax: number;
    looseLifetime: number;
    hardCap: number;
    absorbDistanceBonus: number;
  };
  chain: {
    perKill: number;
    maxCount: number;
    baseCap: number;
    extPerDouble: number;
    extCap: number;
  };
  run: {
    countdownSec: number;
    graceMaxSec: number;
    successFreezeSec: number;
    noTargetPauseSec: number;
    maxTimeGainSec: number;
  };
  world: {
    wrapMarginRatio: number;
    appearSec: number;
    futurePreviewHpMult: number;
    emChargeChance: number;
    emChargeChanceNext: number;
    emChargeChanceTail: number;
    gravityChargeChance: number;
    gravityChargeChanceNext: number;
    gravityChargeChanceTail: number;
    cataclysmChargeChance: number;
    chainDepthMax: number;
  };
  economy: {
    comboCap: number;
    disturbanceAfterRuns: number;
    disturbanceRefillBonus: number;
    goldEpochMultipliers: number[];
    diamondEpochMultipliers: number[];
  };
  spawn: {
    targetHardCap: number;
    effectHardCap: number;
    refillInterval: number;
    refillSpreadSec: number;
    scatterMin: number;
    scatterMax: number;
    clusterChance: number;
    cometShare: number;
  };
  limits: {
    maxBaseTimeTotal: number;
  };
}

export interface SizeRule {
  offset: number;
  maxAdd: number;
}

export interface ResolvedStats {
  litIndex: number;
  coreTimeAdd: number;
  adds: Record<string, number>;
  families: Record<string, Record<string, number>>;
  coreGrants: Record<string, number>;
  unlockedEvents: string[];
  unlockedAffixes: string[];
  startMass: number;
  impactPower: number;
  secondaryDamageMult: number;
  maxSpeed: number;
  acceleration: number;
  turnAssist: number;
  collisionSpeedRetention: number;
  criticalChance: number;
  criticalDamageMult: number;
  fragmentGravityRadius: number;
  fragmentGravityStrength: number;
  absorbRadiusMult: number;
  horizonRadiusMult: number;
  massGainMultiplier: number;
  stardustGainMult: number;
  chainStardustPerCount: number;
  chainStardustCap: number;
  chainImpactPerCount: number;
  chainImpactCap: number;
  chainWindow: number;
  comboCap: number;
  baseTimeTotal: number;
  targetCapMult: number;
  goldRewardMult: number;
  diamondRewardMult: number;
  sizeRules: Record<number, SizeRule>;
}

export interface M9LawStatus {
  id: string;
  label: string;
  family: string;
  disabled: boolean;
  reasonNodeId: string;
}

export interface SingularitySettings {
  soundEnabled: boolean;
  screenShake: boolean;
  reducedEffects: boolean;
  showDamageNumbers: boolean;
  darkArenaBackdrop: boolean;
  pointerControl: 'follow' | 'drag';
}

export interface SingularitySaveData {
  version: number;
  stardust: number;
  gold: number;
  diamond: number;
  goldFraction: number;
  diamondFraction: number;
  purchasedCores: string[];
  purchasedNodes: Record<string, number>;
  bestMilestoneIndex: number;
  selectedMilestoneIndex: number;
  completedMilestones: number[];
  bestScore: number;
  bestRunMass: number;
  totalRuns: number;
  runsAtCurrentMilestone: number;
  prevFinalMass: number;
  diamondSpawnState: { remaining: number; debt: number };
  postBreakthroughBonusRuns: number;
  hasCompletedOnboarding: boolean;
  settings: SingularitySettings;
}

export type BodyAffix = '' | 'rare_gold' | 'rare_diamond' | 'captured';

export interface BodyEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  seed: number;
  nativeEpoch: number;
  sizeTier: number;
  sizeScale: number;
  baseRadius: number;
  visualScale: number;
  collisionScale: number;
  radius: number;
  hp: number;
  maxHp: number;
  massValue: number;
  stardustValue: number;
  physMass: number;
  affix: BodyAffix;
  eventCore: '' | 'cataclysm';
  emCharged: boolean;
  gravityCharged: boolean;
  isComet: boolean;
  isDangerComet: boolean;
  isMagneticComet: boolean;
  isStreamMember: boolean;
  isFutureProjection: boolean;
  isAnchorPart: boolean;
  isGoldenSystem: boolean;
  isEventDebris: boolean;
  satelliteOf: number | null;
  orbitRadius: number;
  orbitAngle: number;
  orbitSpeed: number;
  appearLeft: number;
  appearTotal: number;
  lastImpactTime: number;
  ionizedUntil: number;
  ionizedExtraTaken: number;
  scorchedUntil: number;
  scorchedTickTimer: number;
  scorchedTickDmg: number;
  fusingUntil: number;
  fusingTickTimer: number;
  fusingDmgPerSec: number;
  pullSeconds: number;
  pulledNow: boolean;
  shapePoints: number;
  shapeRough: number;
  estimatedHits: number;
  hitFlashLeft: number;
}

export interface FragmentEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  matter: number;
  stardust: number;
  gold: number;
  diamond: number;
  baseMatter: number;
  baseStardust: number;
  freeLeft: number;
  looseLeft: number;
  size: number;
  captured: boolean;
  magnetForced: boolean;
  pullTime: number;
  colorKind: 'dust' | 'gold' | 'diamond' | 'stream' | 'system';
}

export interface ShardEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  rangeLeft: number;
  bouncesLeft: number;
  splitsRemaining: number;
  isSplitChild: boolean;
  splitRatio: number;
  isFromSystemHit: boolean;
  isFromKillCascade: boolean;
  regenPct: number;
  bouncesDone: number;
  hitIds: Set<number>;
}

export interface RadiationZoneEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  timeLeft: number;
  tickTimer: number;
  damagePerTick: number;
}

export interface PulsarEntity {
  id: number;
  x: number;
  y: number;
  angle: number;
  angularVel: number;
  timeLeft: number;
  fireTimer: number;
  beams: number;
  reach: number;
  interval: number;
  swallowed?: boolean;
}

export interface PulsarJetVisual {
  x: number;
  y: number;
  angle: number;
  reach: number;
  frontProgress: number;
  life: number;
  maxLife: number;
}

export interface ArcVisual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  isInduction?: boolean;
}

export interface GravityWaveVisual {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  kind: 'gravity' | 'induction' | 'absorb';
}

export interface EruptionVisual {
  x: number;
  y: number;
  angle: number;
  sectorRad: number;
  reach: number;
  frontFrac: number;
  life: number;
  maxLife: number;
}

export interface GammaBurstEntity {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  halfWidth: number;
  warningLeft: number;
  emissionLeft: number;
  fadeLeft: number;
  hitPlayer: boolean;
  capturedLight: boolean;
  frontDist: number;
}

export interface MatterStreamEntity {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  width: number;
  timeLeft: number;
  spawnTimer: number;
  index: number;
}

export interface FloatingNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  fontSize: number;
  isCrit: boolean;
}

export interface PlayerTrailPoint {
  x: number;
  y: number;
  radius: number;
  speedFrac: number;
  life: number;
  maxLife: number;
}

export interface ImpactFlashVisual {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  tone: 'impact' | 'crit' | 'bounce' | 'shatter' | 'absorb' | 'gold' | 'diamond';
}

export interface BurstParticleVisual {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface ShatterShardVisual {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  angularVelocity: number;
  radius: number;
  vertices: Array<[number, number]>;
  fillColor: string;
  edgeColor: string;
  fractureProfile: string;
  isAdditive: boolean;
  life: number;
  maxLife: number;
}

export interface GrowthRippleVisual {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  isBreakthrough: boolean;
}

export interface StageTransitionVisual {
  label: string;
  sublabel: string;
  life: number;
  maxLife: number;
  isBreakthrough: boolean;
}

export interface ActiveBuffBadge {
  id: string;
  label: string;
  stacks?: number;
  timeLeft: number;
  tone: 'accent' | 'success' | 'warning' | 'danger';
}

export type RunPhase = 'idle' | 'countdown' | 'playing' | 'paused' | 'grace' | 'finished';

export interface RunSummarySnapshot {
  milestoneId: string;
  milestoneIndex: number;
  epochId: string;
  epochName: string;
  won: boolean;
  breakthroughs: string[];
  durationSec: number;
  finalMass: number;
  peakMass: number;
  growthIndex: number;
  growthTotal: number;
  stardustBase: number;
  stardustEarned: number;
  goldEarned: number;
  diamondEarned: number;
  comboMult: number;
  maxChain: number;
  killsTotal: number;
  goldKills: number;
  diamondKills: number;
  totalScore: number;
  isNewMilestoneRecord: boolean;
  isNewLeaderboardRecord: boolean;
}

export interface HudSnapshot {
  phase: RunPhase;
  countdownLeft: number;
  timeLeft: number;
  totalTime: number;
  milestoneIndex: number;
  milestoneId: string;
  epochIndex: number;
  epochId: string;
  epochName: string;
  mass: number;
  peakMass: number;
  nextThreshold: number;
  prevThreshold: number;
  growthIndex: number;
  growthTotal: number;
  wonMilestone: boolean;
  runStardust: number;
  runGold: number;
  runDiamond: number;
  chainCount: number;
  chainMult: number;
  maxChain: number;
  kills: number;
  speedFrac: number;
  buffs: ActiveBuffBadge[];
  bannerText: string | null;
  m9Laws: M9LawStatus[];
  targetCount: number;
  fragmentCount: number;
  graceLeft: number;
  transitionLabel: string | null;
  transitionProgress: number;
}

export interface PulseCanvasPalette {
  bg: string;
  surface: string;
  surfaceSecondary: string;
  border: string;
  foreground: string;
  muted: string;
  accent: string;
  accentForeground: string;
  accentSoft: string;
  success: string;
  warning: string;
  danger: string;
  gold: string;
  diamond: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  isDark: boolean;
  themeFamily: string;
}
