export type OreKind =
  | 'gold'
  | 'copper'
  | 'iron'
  | 'cobalt'
  | 'uranium'
  | 'ismium'
  | 'iridium'
  | 'painite';

export type MiningAreaShape = 'circle' | 'square' | 'hexagon';

export type PotionKind = 'oreValue' | 'pickaxeStats' | 'xp' | 'doubleChance';

export type SignBuffKind = 'fasterMine' | 'moreMaterials' | 'doubleMaterialsChance' | 'tripleSpeedChance';

export type ActiveSignBuff = {
  kind: SignBuffKind;
  amount: number;
  expiresAt: number;
};

export type SkillEffectOp = 'add' | 'sub' | 'mul' | 'set';

export type SkillEffect = {
  stat: string;
  op: SkillEffectOp;
  value: number;
};

export type SkillNodeDefinition = {
  id: string;
  x: number;
  y: number;
  currency: OreKind;
  basePrice: number;
  priceGrowth: number;
  maxLevel: number;
  isEndless: boolean;
  parents: readonly string[];
  icon: string;
  effects: readonly SkillEffect[];
  ruTitle: string;
  ruDesc: string;
};

export type OreDefinition = {
  kind: OreKind;
  index: number;
  ruName: string;
  color: string;
  glowColor: string;
  unlockSkillId: string | null;
  chunkSprite: string;
  fullSprite: string;
  brokenSprite: string;
  oreSprite: string;
  barSprite: string;
};

export type PickaxeCostEntry = {
  ore: OreKind;
  amount: number;
};

export type PickaxeDefinition = {
  id: number;
  ruName: string;
  mineTime: number;
  minePower: number;
  doubleChance: number;
  miningAreaSize: number;
  costs: readonly PickaxeCostEntry[];
  skinSprites: readonly string[];
  isDiamondReward?: boolean;
};

export type TalentId =
  | 'potionDrinker'
  | 'potionChugger'
  | 'chests'
  | 'goldenChests'
  | 'skilledMiners'
  | 'efficientBlacksmith'
  | 'itsASign'
  | 'steamSale'
  | 'bigMiningArea'
  | 'itsHammerTime'
  | 'goldenTouch'
  | 'zeus'
  | 'shapeShifter'
  | 'xMarksTheSpot'
  | 'explorer'
  | 'archaeologist'
  | 'energyDrinker'
  | 'springSeason'
  | 'camper'
  | 'd100';

export type TalentDefinition = {
  id: TalentId;
  ruName: string;
  ruDesc: string;
  sprite: string;
  accentColor: string;
  requires?: {
    talent?: TalentId;
    anvilUnlocked?: boolean;
    mineUnlocked?: boolean;
  };
};

export type ArtifactId =
  | 'horn'
  | 'ancientDevice'
  | 'bone'
  | 'meteoriteOre'
  | 'book'
  | 'goldStack'
  | 'goldRing'
  | 'purpleRing'
  | 'ancientDice'
  | 'cheese'
  | 'wolfClaw'
  | 'axe'
  | 'rune'
  | 'skull';

export type ArtifactDefinition = {
  id: ArtifactId;
  ruName: string;
  ruDesc: string;
  baseSpawnChance: number;
  iconSprite: string;
  stuckSprite: string;
};

export type PotionDefinition = {
  kind: PotionKind;
  ruName: string;
  sprite: string;
  color: string;
};

export type AchievementDefinition = {
  id: string;
  ruTitle: string;
  ruDesc: string;
};

export type GameStats = {
  potionsDrank: number;
  chestsOpened: number;
  goldenChestsOpened: number;
  theMine2XTriggers: number;
  theMineDoubleTriggers: number;
  inflateBurstTriggers: number;
  hammersSpawned: number;
  midasTouchSessions: number;
  zeusTriggers: number;
  energyDrinksDrank: number;
  flowersSpawned: number;
  campfiresSpawned: number;
  d100Rolls: number;
  miningSessions: number;
  timeSpentMining: number;
  totalRocksSpawned: number;
  totalRocksMined: number;
  pickaxesSpawned: number;
  pickaxeHits: number;
  totalLevelUps: number;
  doubleXpGained: number;
  doubleOreGained: number;
  doublePickaxePowerHits: number;
  instaMinePickaxeHits: number;
  lightningStrikes: number;
  dynamiteExplosions: number;
  plasmaBallsSpawned: number;
  oresMined: number;
  barsCrafted: number;
  barsMinedTheMine: number;
  experienceGained: number;
  chunkMined: Record<OreKind, number>;
  fullMined: Record<OreKind, number>;
};

export type TheMineState = {
  unlocked: boolean;
  miningTime: number;
  mineTimePrice: number;
  mineMaterialsPrice: number;
  barsMined: number;
  elapsed: number;
};

export type GameSettings = {
  sfxVolume: number;
  musicVolume: number;
  isMuted: boolean;
  showDamageNumbers: boolean;
  screenShakeEnabled: boolean;
};

export type TutorialSeenState = {
  mining: boolean;
  crafting: boolean;
  talents: boolean;
  anvil: boolean;
  mine: boolean;
  artifacts: boolean;
  endlessPopup: boolean;
};

export type GameSaveData = {
  version: number;
  bars: Record<OreKind, number>;
  skillLevels: Record<string, number>;
  level: number;
  currentXp: number;
  xpNeedForNextLevel: number;
  totalTalentPoints: number;
  extraTalentPointCounter: number;
  extraTalentPointBookCounter: number;
  talentLevel: number;
  newTalentsPrice: number;
  chosenTalents: TalentId[];
  pendingTalentOffer: TalentId[];
  craftedPickaxes: number[];
  equippedPickaxeId: number;
  pickaxeSkins: Record<number, number>;
  isAnvilUnlocked: boolean;
  mine: TheMineState;
  foundArtifacts: ArtifactId[];
  unlockedAchievements: string[];
  isEndingCompleted: boolean;
  stats: GameStats;
  tutorialsSeen: TutorialSeenState;
  settings: GameSettings;
};

export type ActiveSessionPotions = {
  oreValueBonus: number;
  pickaxeStatsBonus: number;
  xpBonus: number;
  doubleChanceBonus: number;
  activeKinds: PotionKind[];
};

export type DerivedStats = {
  totalFiniteSkillPurchases: number;
  allFiniteSkillsPurchased: boolean;
  unlockedOreCount: number;
  unlockedOres: OreKind[];
  mineSessionTime: number;
  totalRocksToSpawn: number;
  rockHp: number;
  xpFromRock: number;
  extraTalentPointPerLevel: number;
  chunkChance: Record<OreKind, number>;
  fullChance: Record<OreKind, number>;
  materialsFromChunkRocks: number;
  materialsFromFullRocks: number;
  materialsTotalWorth: number;
  pickaxePower: number;
  pickaxeMineTime: number;
  pickaxeDoubleChance: number;
  miningAreaRadius: number;
  miningAreaScale: number;
  instaMineChance: number;
  doubleXpAndOreChance: number;
  spawnRockEveryXRock: number;
  hasSpawnRockEveryXRock: boolean;
  spawnXRockEveryXSecond: number;
  hasSpawnXRockEveryXSecond: boolean;
  chanceToSpawnRockWhenMined: number;
  chanceToMineRandomRock: number;
  spawnPickaxeEverySecond: number;
  hasSpawnPickaxeEverySecond: boolean;
  shootCircleChance: number;
  pulsingMiningArea: boolean;
  chanceToAdd1SecEverySec: number;
  chanceToAdd1SecEveryRockMined: number;
  lightningChancePerSec: number;
  lightningChancePerHit: number;
  lightningDamageMult: number;
  lightningSizeMult: number;
  lightningChainChance: number;
  lightningSplashChance: number;
  lightningSpawnRockChance: number;
  lightningExplosionChance: number;
  lightningAddTimeChance: number;
  dynamiteChancePerHit: number;
  dynamiteDamageMult: number;
  dynamiteSizeMult: number;
  dynamiteClusterChance: number;
  dynamiteSpawnRockChance: number;
  dynamiteAddTimeChance: number;
  dynamiteSpawnLightningChance: number;
  plasmaChancePerSec: number;
  plasmaDuration: number;
  plasmaSizeMult: number;
  plasmaDamageMult: number;
  plasmaExplosionChance: number;
  plasmaSplitChance: number;
  plasmaPickaxeChance: number;
  allProjectileDoubleDamageChance: number;
  allProjectileTriggerMult: number;
  oresPerBar: number;
  artifactMultiplier: number;
  steamSaleDiscount: number;
  blacksmithDiscount: number;
  finalUpgradeUnlocked: boolean;
};

export type SessionSummary = {
  oresGathered: Record<OreKind, number>;
  barsCrafted: Record<OreKind, number>;
  xpGathered: number;
  levelsGained: number;
  talentPointsGained: number;
  rocksMined: number;
  d100Roll: number | null;
  d100Multiplied: boolean;
  artifactFound: ArtifactId | null;
};

export type GameScreenMode = 'menu' | 'mining' | 'hub' | 'bigRock' | 'ending';

export type HubTabId = 'skillTree' | 'talents' | 'anvil' | 'mine' | 'artifacts';
