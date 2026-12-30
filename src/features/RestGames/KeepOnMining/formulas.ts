import {
  ARTIFACTS,
  ORE_ORDER,
  PICKAXE_BY_ID,
  PICKAXE_COLL_TIME,
  TALENTS,
} from './catalogData';
import {
  SKILL_TREE_NODES,
  TOTAL_FINITE_SKILL_PURCHASES,
} from './skillTreeData';
import type {
  ActiveSessionPotions,
  ActiveSignBuff,
  ArtifactId,
  DerivedStats,
  GameSaveData,
  OreKind,
  PickaxeCostEntry,
  PickaxeDefinition,
  PotionKind,
  SignBuffKind,
  SkillNodeDefinition,
  TalentDefinition,
  TalentId,
} from './types';

export function createZeroOreRecord(): Record<OreKind, number> {
  return {
    gold: 0,
    copper: 0,
    iron: 0,
    cobalt: 0,
    uranium: 0,
    ismium: 0,
    iridium: 0,
    painite: 0,
  };
}

export function createEmptySessionPotions(): ActiveSessionPotions {
  return {
    oreValueBonus: 0,
    pickaxeStatsBonus: 0,
    xpBonus: 0,
    doubleChanceBonus: 0,
    activeKinds: [],
  };
}

export function hasTalent(save: GameSaveData, talentId: TalentId): boolean {
  return save.chosenTalents.includes(talentId);
}

export function hasArtifact(save: GameSaveData, artifactId: ArtifactId): boolean {
  return save.foundArtifacts.includes(artifactId);
}

export function getSkillLevel(save: GameSaveData, skillId: string): number {
  return save.skillLevels[skillId] ?? 0;
}

export function countFiniteSkillPurchases(save: GameSaveData): number {
  let total = 0;
  for (const node of SKILL_TREE_NODES) {
    if (!node.isEndless) {
      total += Math.min(node.maxLevel, getSkillLevel(save, node.id));
    }
  }
  return total;
}

export function isSkillNodeUnlocked(node: SkillNodeDefinition, save: GameSaveData): boolean {
  if (node.isEndless) {
    return countFiniteSkillPurchases(save) >= TOTAL_FINITE_SKILL_PURCHASES;
  }
  if (node.parents.length === 0) {
    return true;
  }
  return node.parents.some((parentId) => getSkillLevel(save, parentId) > 0);
}

export function computeSkillNodePrice(node: SkillNodeDefinition, save: GameSaveData): number {
  const currentLevel = Math.max(0, getSkillLevel(save, node.id));
  const discount = hasTalent(save, 'steamSale') ? 0.93 : 1;
  const rawPrice = node.isEndless
    ? node.basePrice * Math.pow(node.priceGrowth, currentLevel) * discount
    : node.basePrice * discount;
  if (!Number.isFinite(rawPrice) || rawPrice >= Number.MAX_SAFE_INTEGER) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Math.max(1, Math.round(rawPrice));
}

export function isSkillNodeMaxed(node: SkillNodeDefinition, save: GameSaveData): boolean {
  return getSkillLevel(save, node.id) >= node.maxLevel;
}

export function computePickaxeCost(
  pickaxe: PickaxeDefinition,
  save: GameSaveData,
): PickaxeCostEntry[] {
  const discount = hasTalent(save, 'efficientBlacksmith') ? 0.75 : 1;
  return pickaxe.costs.map((entry) => ({
    ore: entry.ore,
    amount: Math.max(1, Math.floor(entry.amount * discount)),
  }));
}

export function computeNextLevelXp(level: number, previousXpNeed: number): number {
  const stepDecay = Math.max(1.075, 1.7 - 0.024 * Math.max(0, level - 1));
  return Math.max(1, previousXpNeed) * stepDecay;
}

export function computeDerivedStats(
  save: GameSaveData,
  sessionPotions: ActiveSessionPotions = createEmptySessionPotions(),
): DerivedStats {
  const totalFiniteSkillPurchases = countFiniteSkillPurchases(save);
  const allFiniteSkillsPurchased = totalFiniteSkillPurchases >= TOTAL_FINITE_SKILL_PURCHASES;

  let mineSessionTime = 15;
  let totalRocksToSpawn = 25;
  let xpFromRock = 0.03;
  let extraTalentPointPerLevel = 7;

  const chunkChance: Record<OreKind, number> = {
    gold: 11.0,
    copper: 3.1,
    iron: 2.4,
    cobalt: 1.5,
    uranium: 1.1,
    ismium: 0.9,
    iridium: 0.7,
    painite: 0.5,
  };

  const fullChance: Record<OreKind, number> = {
    gold: 4.2,
    copper: 2.2,
    iron: 1.7,
    cobalt: 1.3,
    uranium: 1.0,
    ismium: 0.8,
    iridium: 0.6,
    painite: 0.4,
  };

  let materialsFromChunkRocks = 3;
  let materialsFromFullRocks = 7;
  let materialsTotalWorth = 1;
  let improvedPickaxeStrength = 1;
  let reducePickaxeMineTime = 0;
  let miningAreaSize = 1;
  let spawnRockEveryXRock = 6;
  let spawnXRockEveryXSecond = 2;
  let chanceToSpawnRockWhenMined = 0;
  let chanceToMineRandomRock = 0;
  let spawnPickaxeEverySecond = 1.2;
  let doubleXpAndGoldChance = 0;
  let lightningTriggerChanceS = 0;
  let lightningTriggerChancePH = 0;
  let lightningDamage = 1;
  let lightningSize = 1;
  let dynamiteStickChance = 0;
  let explosionSize = 1;
  let explosionDamage = 1;
  let plasmaBallChance = 0;
  let plasmaBallTimer = 5;
  let plasmaBallTotalSize = 1;
  let plasmaBallTotalDamage = 1;
  let doubleDamageChance = 0;
  let instaMineChance = 0;
  let allRockChanceMultipliers = 0;

  for (const node of SKILL_TREE_NODES) {
    const level = getSkillLevel(save, node.id);
    if (level <= 0) {
      continue;
    }
    for (const effect of node.effects) {
      const totalDelta = effect.value * level;
      switch (effect.stat) {
        case 'mineSessionTime':
          mineSessionTime += totalDelta;
          break;
        case 'totalRocksToSpawn':
          totalRocksToSpawn += totalDelta;
          break;
        case 'xpFromRock':
          xpFromRock += totalDelta;
          break;
        case 'extraTalentPointPerLevel':
          extraTalentPointPerLevel = Math.max(2, extraTalentPointPerLevel - level);
          break;
        case 'goldRockChance':
          chunkChance.gold += totalDelta;
          break;
        case 'fullGoldRockChance':
          fullChance.gold += totalDelta;
          break;
        case 'copperRockChance':
          chunkChance.copper += totalDelta;
          break;
        case 'fullCopperRockChance':
          fullChance.copper += totalDelta;
          break;
        case 'ironRockChance':
          chunkChance.iron += totalDelta;
          break;
        case 'fullIronRockChance':
          fullChance.iron += totalDelta;
          break;
        case 'cobaltRockChance':
          chunkChance.cobalt += totalDelta;
          break;
        case 'fullCobaltRockChance':
          fullChance.cobalt += totalDelta;
          break;
        case 'uraniumRockChance':
          chunkChance.uranium += totalDelta;
          break;
        case 'fullUraniumRockChance':
          fullChance.uranium += totalDelta;
          break;
        case 'ismiumRockChance':
          chunkChance.ismium += totalDelta;
          break;
        case 'fullIsmiumRockChance':
          fullChance.ismium += totalDelta;
          break;
        case 'iridiumRockChance':
          chunkChance.iridium += totalDelta;
          break;
        case 'fullIridiumRockChance':
          fullChance.iridium += totalDelta;
          break;
        case 'painiteRockChance':
          chunkChance.painite += totalDelta;
          break;
        case 'fullPainiteRockChance':
          fullChance.painite += totalDelta;
          break;
        case 'materialsFromChunkRocks':
          materialsFromChunkRocks += totalDelta;
          break;
        case 'materialsFromFullRocks':
          materialsFromFullRocks += totalDelta;
          break;
        case 'materialsTotalWorth':
          materialsTotalWorth += totalDelta;
          break;
        case 'improvedPickaxeStrength':
          improvedPickaxeStrength += totalDelta;
          break;
        case 'reducePickaxeMineTime':
          reducePickaxeMineTime += Math.abs(totalDelta);
          break;
        case 'miningAreaSize':
          miningAreaSize += totalDelta;
          break;
        case 'spawnRockEveryXRock':
          spawnRockEveryXRock = Math.max(2, spawnRockEveryXRock - level);
          break;
        case 'spawnXRockEveryXSecond':
          spawnXRockEveryXSecond = Math.max(0.25, spawnXRockEveryXSecond - level * 0.2);
          break;
        case 'chanceToSpawnRockWhenMined':
          chanceToSpawnRockWhenMined += totalDelta;
          break;
        case 'chanceToMineRandomRock':
          chanceToMineRandomRock += totalDelta;
          break;
        case 'spawnPickaxeEverySecond':
          spawnPickaxeEverySecond = Math.max(0.15, spawnPickaxeEverySecond - Math.abs(totalDelta));
          break;
        case 'doubleXpAndGoldChance':
          doubleXpAndGoldChance += totalDelta;
          break;
        case 'lightningTriggerChanceS':
          lightningTriggerChanceS += totalDelta;
          break;
        case 'lightningTriggerChancePH':
          lightningTriggerChancePH += totalDelta;
          break;
        case 'lightningDamage':
          lightningDamage += totalDelta;
          break;
        case 'lightningSize':
          lightningSize += totalDelta;
          break;
        case 'dynamiteStickChance':
          dynamiteStickChance += totalDelta;
          break;
        case 'explosionSize':
          explosionSize += totalDelta;
          break;
        case 'explosionDamagage':
          explosionDamage += totalDelta;
          break;
        case 'plazmaBallChance':
          plasmaBallChance += totalDelta;
          break;
        case 'plazmaBallTimer':
          plasmaBallTimer += totalDelta;
          break;
        case 'plazmaBallTotalSize':
          plasmaBallTotalSize += totalDelta;
          break;
        case 'plazmaBallTotalDamage':
          plasmaBallTotalDamage += totalDelta;
          break;
        case 'doubleDamageChance':
          doubleDamageChance += totalDelta;
          break;
        case 'instaMineChance':
          instaMineChance += totalDelta;
          break;
        case 'allRockChances':
          allRockChanceMultipliers += level;
          break;
        default:
          break;
      }
    }
  }

  const artifactMultiplier =
    1 +
    (hasTalent(save, 'archaeologist') ? 0.08 : 0) +
    (hasArtifact(save, 'rune') ? 0.05 : 0);

  if (hasArtifact(save, 'skull')) {
    totalRocksToSpawn += Math.round(10 * artifactMultiplier);
  }

  if (hasArtifact(save, 'bone')) {
    const boneBoost = 0.04 * artifactMultiplier;
    improvedPickaxeStrength += boneBoost;
    reducePickaxeMineTime += boneBoost;
  }

  if (hasArtifact(save, 'wolfClaw')) {
    improvedPickaxeStrength += 0.06 * artifactMultiplier;
  }

  if (allRockChanceMultipliers > 0) {
    const mult = Math.pow(1.05, allRockChanceMultipliers);
    for (const ore of ORE_ORDER) {
      chunkChance[ore] *= mult;
      fullChance[ore] *= mult;
    }
  }

  if (hasArtifact(save, 'meteoriteOre')) {
    const fullBoost = 1 + 0.03 * artifactMultiplier;
    for (const ore of ORE_ORDER) {
      fullChance[ore] *= fullBoost;
    }
  }

  const pickaxe = PICKAXE_BY_ID[save.equippedPickaxeId] ?? PICKAXE_BY_ID[1];
  const potionPickaxeBonus = sessionPotions.pickaxeStatsBonus;
  const shapeShifterBonus = hasTalent(save, 'shapeShifter') ? 0.06 : 0;

  const pickaxePower =
    pickaxe.minePower * (improvedPickaxeStrength + potionPickaxeBonus);
  const rawMineTime =
    (pickaxe.mineTime + PICKAXE_COLL_TIME) *
    Math.max(0.28, 1 - reducePickaxeMineTime - potionPickaxeBonus);
  const pickaxeMineTime = Math.max(0.08, rawMineTime);
  const pickaxeDoubleChance =
    (pickaxe.doubleChance + doubleDamageChance) * (1 + potionPickaxeBonus);
  const miningAreaScale =
    pickaxe.miningAreaSize * (miningAreaSize + shapeShifterBonus + potionPickaxeBonus);
  const miningAreaRadius = 46 * miningAreaScale;

  let rockHp = 10 + Math.max(0, save.talentLevel - 3) * 1.25;
  if (hasArtifact(save, 'horn')) {
    rockHp *= 1 - 0.03 * artifactMultiplier;
  }

  const unlockedOres: OreKind[] = ['gold'];
  if (getSkillLevel(save, 'spawnCopper') > 0) unlockedOres.push('copper');
  if (getSkillLevel(save, 'spawnIron') > 0) unlockedOres.push('iron');
  if (getSkillLevel(save, 'cobaltSpawn') > 0) unlockedOres.push('cobalt');
  if (getSkillLevel(save, 'uraniumSpawn') > 0) unlockedOres.push('uranium');
  if (getSkillLevel(save, 'ismiumSpawn') > 0) unlockedOres.push('ismium');
  if (getSkillLevel(save, 'iridiumSpawn') > 0) unlockedOres.push('iridium');
  if (getSkillLevel(save, 'painiteSpawn') > 0) unlockedOres.push('painite');

  const allProjectileTriggerMult =
    getSkillLevel(save, 'allProjectileTriggerChance') > 0 ? 1.15 : 1;

  return {
    totalFiniteSkillPurchases,
    allFiniteSkillsPurchased,
    unlockedOreCount: unlockedOres.length,
    unlockedOres,
    mineSessionTime,
    totalRocksToSpawn: Math.min(420, Math.round(totalRocksToSpawn)),
    rockHp: Math.max(1, rockHp),
    xpFromRock,
    extraTalentPointPerLevel,
    chunkChance,
    fullChance,
    materialsFromChunkRocks: Math.round(materialsFromChunkRocks),
    materialsFromFullRocks: Math.round(materialsFromFullRocks),
    materialsTotalWorth: materialsTotalWorth + sessionPotions.oreValueBonus,
    pickaxePower,
    pickaxeMineTime,
    pickaxeDoubleChance,
    miningAreaRadius,
    miningAreaScale,
    instaMineChance,
    doubleXpAndOreChance: doubleXpAndGoldChance + sessionPotions.doubleChanceBonus,
    spawnRockEveryXRock,
    hasSpawnRockEveryXRock:
      getSkillLevel(save, 'spawnRockEveryXrock_1') > 0 ||
      getSkillLevel(save, 'spawnRockEveryXrock_2') > 0 ||
      getSkillLevel(save, 'spawnRockEveryXrock_3') > 0,
    spawnXRockEveryXSecond,
    hasSpawnXRockEveryXSecond:
      getSkillLevel(save, 'spawnXRockEveryXSecond_1') > 0 ||
      getSkillLevel(save, 'spawnXRockEveryXSecond_2') > 0 ||
      getSkillLevel(save, 'spawnXRockEveryXSecond_3') > 0,
    chanceToSpawnRockWhenMined,
    chanceToMineRandomRock,
    spawnPickaxeEverySecond,
    hasSpawnPickaxeEverySecond:
      getSkillLevel(save, 'spawnPickaxeEverySecond_1') > 0 ||
      getSkillLevel(save, 'spawnPickaxeEverySecond_2') > 0 ||
      getSkillLevel(save, 'spawnPickaxeEverySecond_3') > 0,
    shootCircleChance: getSkillLevel(save, 'shootCircleChance') > 0 ? 30 : 0,
    pulsingMiningArea: getSkillLevel(save, 'increaseAndDecreaseMinignErea') > 0,
    chanceToAdd1SecEverySec: getSkillLevel(save, 'chanceToAdd1SecondEverySecond') > 0 ? 9 : 0,
    chanceToAdd1SecEveryRockMined:
      getSkillLevel(save, 'chanceAdd1SecondEveryRockMined') > 0 ? 0.075 : 0,
    lightningChancePerSec: lightningTriggerChanceS,
    lightningChancePerHit: lightningTriggerChancePH,
    lightningDamageMult: lightningDamage,
    lightningSizeMult: lightningSize,
    lightningChainChance: getSkillLevel(save, 'lightningBeamSpawnAnotherOneChance') > 0 ? 22 : 0,
    lightningSplashChance: getSkillLevel(save, 'lightningSplashes') > 0 ? 17 : 0,
    lightningSpawnRockChance: getSkillLevel(save, 'lightningBeamSpawnRock') > 0 ? 24 : 0,
    lightningExplosionChance: getSkillLevel(save, 'lightningBeamExplosion') > 0 ? 20 : 0,
    lightningAddTimeChance: getSkillLevel(save, 'lightningBeamAddTime') > 0 ? 0.8 : 0,
    dynamiteChancePerHit: dynamiteStickChance,
    dynamiteDamageMult: explosionDamage,
    dynamiteSizeMult: explosionSize,
    dynamiteClusterChance: getSkillLevel(save, 'dynamiteSpawn2SmallChance') > 0 ? 10 : 0,
    dynamiteSpawnRockChance: getSkillLevel(save, 'dynamiteExplosionSpawnRock') > 0 ? 22 : 0,
    dynamiteAddTimeChance: getSkillLevel(save, 'dynamiteExplosionAddTimeChance') > 0 ? 0.8 : 0,
    dynamiteSpawnLightningChance:
      getSkillLevel(save, 'dynamiteExplosionSpawnLightning') > 0 ? 10 : 0,
    plasmaChancePerSec: plasmaBallChance,
    plasmaDuration: plasmaBallTimer,
    plasmaSizeMult: plasmaBallTotalSize,
    plasmaDamageMult: plasmaBallTotalDamage,
    plasmaExplosionChance: getSkillLevel(save, 'plazmaBallExplosionChance') > 0 ? 17 : 0,
    plasmaSplitChance: getSkillLevel(save, 'plazmaBallSpawnSmallChance') > 0 ? 13 : 0,
    plasmaPickaxeChance: getSkillLevel(save, 'plazmaBallSpawnPickaxeChance') > 0 ? 4 : 0,
    allProjectileDoubleDamageChance:
      getSkillLevel(save, 'allProjectileDoubleDamageChance') > 0 ? 5 : 0,
    allProjectileTriggerMult,
    oresPerBar: getSkillLevel(save, 'craft2Material') > 0 ? 2 : 3,
    artifactMultiplier,
    steamSaleDiscount: hasTalent(save, 'steamSale') ? 0.93 : 1,
    blacksmithDiscount: hasTalent(save, 'efficientBlacksmith') ? 0.75 : 1,
    finalUpgradeUnlocked: getSkillLevel(save, 'finalUpgrade') > 0,
  };
}

export function rollRockOreSpawn(
  stats: DerivedStats,
  randomFraction = Math.random(),
): { oreKind: OreKind; tier: 'normal' | 'chunk' | 'full' } {
  let totalUnlockedChance = 0;
  for (let index = ORE_ORDER.length - 1; index >= 0; index -= 1) {
    const ore = ORE_ORDER[index];
    if (!stats.unlockedOres.includes(ore)) {
      continue;
    }
    totalUnlockedChance +=
      Math.max(0, stats.chunkChance[ore]) + Math.max(0, stats.fullChance[ore]);
  }
  if (totalUnlockedChance <= 0) {
    return { oreKind: 'gold', tier: 'normal' };
  }

  const rollCeiling = Math.max(100, totalUnlockedChance);
  const clampedRandom = Math.min(0.999999999, Math.max(0, randomFraction));
  let remainingRoll = clampedRandom * rollCeiling;
  let fallbackUnlockedOre: OreKind = 'gold';
  let fallbackUnlockedTier: 'chunk' | 'full' = 'chunk';

  for (let index = ORE_ORDER.length - 1; index >= 0; index -= 1) {
    const ore = ORE_ORDER[index];
    if (!stats.unlockedOres.includes(ore)) {
      continue;
    }
    const chunkChance = Math.max(0, stats.chunkChance[ore]);
    if (chunkChance > 0) {
      fallbackUnlockedOre = ore;
      fallbackUnlockedTier = 'chunk';
      if (remainingRoll < chunkChance) {
        return { oreKind: ore, tier: 'chunk' };
      }
      remainingRoll -= chunkChance;
    }

    const fullChance = Math.max(0, stats.fullChance[ore]);
    if (fullChance > 0) {
      fallbackUnlockedOre = ore;
      fallbackUnlockedTier = 'full';
      if (remainingRoll < fullChance) {
        return { oreKind: ore, tier: 'full' };
      }
      remainingRoll -= fullChance;
    }
  }

  if (totalUnlockedChance >= 100) {
    return { oreKind: fallbackUnlockedOre, tier: fallbackUnlockedTier };
  }
  return { oreKind: 'gold', tier: 'normal' };
}

export function computeNextMineBarsMined(currentBarsMined: number): number {
  return Math.max(currentBarsMined + 2, Math.round(currentBarsMined * 1.28));
}

export function computeNextMineMaterialsPrice(currentPrice: number): number {
  return Math.round(currentPrice * 1.48);
}

export function computeEffectiveMineCycleTime(
  save: GameSaveData,
  stats: DerivedStats,
  speedMultiplier: number,
  activeSignBuff: ActiveSignBuff | null,
): number {
  let cycleTime = save.mine.miningTime;
  if (hasArtifact(save, 'ancientDevice')) {
    cycleTime *= Math.max(0.4, 1 - 0.05 * stats.artifactMultiplier);
  }
  if (hasTalent(save, 'itsASign') && activeSignBuff?.kind === 'fasterMine') {
    cycleTime *= Math.max(0.4, 1 - activeSignBuff.amount);
  }
  return Math.max(0.25, cycleTime / Math.max(1, speedMultiplier));
}

export function rollWeightedMineOre(
  chances: Record<OreKind, number>,
  randomFn: () => number = Math.random,
): OreKind {
  let totalWeight = 0;
  for (const ore of ORE_ORDER) {
    totalWeight += Math.max(0, chances[ore]);
  }
  if (totalWeight <= 0) {
    return 'gold';
  }
  let remainingRoll = randomFn() * totalWeight;
  for (const ore of ORE_ORDER) {
    remainingRoll -= Math.max(0, chances[ore]);
    if (remainingRoll <= 0) {
      return ore;
    }
  }
  return 'gold';
}

export type PassiveMineAdvanceResult = {
  completedCycles: number;
  remainingElapsed: number;
  barsByOre: Record<OreKind, number>;
  totalBarsAwarded: number;
  doubleTriggers: number;
  speed2XTriggers: number;
  nextSpeedMultiplier: number;
  lastDrop: { ore: OreKind; amount: number; isDouble: boolean } | null;
};

export function advancePassiveMineCycles(
  save: GameSaveData,
  stats: DerivedStats,
  elapsedSeconds: number,
  currentSpeedMultiplier: number,
  activeSignBuff: ActiveSignBuff | null,
  randomFn: () => number = Math.random,
): PassiveMineAdvanceResult {
  const cycleTime = computeEffectiveMineCycleTime(
    save,
    stats,
    currentSpeedMultiplier,
    activeSignBuff,
  );
  const completedCycles = Math.floor(Math.max(0, elapsedSeconds) / cycleTime);
  if (completedCycles <= 0) {
    return {
      completedCycles: 0,
      remainingElapsed: Math.max(0, elapsedSeconds),
      barsByOre: createZeroOreRecord(),
      totalBarsAwarded: 0,
      doubleTriggers: 0,
      speed2XTriggers: 0,
      nextSpeedMultiplier: currentSpeedMultiplier,
      lastDrop: null,
    };
  }

  const remainingElapsed = Math.max(0, elapsedSeconds - completedCycles * cycleTime);
  const mineChances = computeMineChances(stats);
  const barsByOre = createZeroOreRecord();
  let totalBarsAwarded = 0;
  let doubleTriggers = 0;
  let speed2XTriggers = 0;
  let nextSpeedMultiplier = currentSpeedMultiplier;
  let lastDrop: { ore: OreKind; amount: number; isDouble: boolean } | null = null;

  const hasSign = hasTalent(save, 'itsASign');
  const hasSkilled = hasTalent(save, 'skilledMiners');
  const signExtraBars =
    hasSign && activeSignBuff?.kind === 'moreMaterials'
      ? Math.round(activeSignBuff.amount)
      : 0;
  const doubleChancePercent =
    (hasSkilled ? 8 : 0) +
    (hasSign && activeSignBuff?.kind === 'doubleMaterialsChance'
      ? activeSignBuff.amount
      : 0);
  const worthMultiplier = Math.max(1, Math.floor(stats.materialsTotalWorth));

  for (let cycleIndex = 0; cycleIndex < completedCycles; cycleIndex += 1) {
    const ore = rollWeightedMineOre(mineChances, randomFn);
    const isDouble = doubleChancePercent > 0 && randomFn() * 100 < doubleChancePercent;
    const cycleYield = Math.max(
      1,
      Math.round((save.mine.barsMined + signExtraBars) * worthMultiplier * (isDouble ? 2 : 1)),
    );
    barsByOre[ore] += cycleYield;
    totalBarsAwarded += cycleYield;
    if (isDouble && hasSkilled) {
      doubleTriggers += 1;
    }
    lastDrop = { ore, amount: cycleYield, isDouble };

    if (
      hasSign &&
      activeSignBuff?.kind === 'tripleSpeedChance' &&
      randomFn() * 100 < activeSignBuff.amount
    ) {
      nextSpeedMultiplier = 3;
    } else if (hasSkilled && randomFn() * 100 < 10) {
      nextSpeedMultiplier = 2;
      speed2XTriggers += 1;
    } else {
      nextSpeedMultiplier = 1;
    }
  }

  return {
    completedCycles,
    remainingElapsed,
    barsByOre,
    totalBarsAwarded,
    doubleTriggers,
    speed2XTriggers,
    nextSpeedMultiplier,
    lastDrop,
  };
}

export function computeMineChances(stats: DerivedStats): Record<OreKind, number> {
  const result = createZeroOreRecord();
  if (stats.unlockedOres.length <= 1) {
    result.gold = 100;
    return result;
  }
  let remainingTenths = 1000;
  for (let i = ORE_ORDER.length - 1; i >= 1; i -= 1) {
    const ore = ORE_ORDER[i];
    if (stats.unlockedOres.includes(ore)) {
      const rawTenths = Math.max(
        0,
        Math.round((stats.chunkChance[ore] + stats.fullChance[ore]) * 10),
      );
      const clampedTenths = Math.min(remainingTenths, rawTenths);
      result[ore] = clampedTenths / 10;
      remainingTenths = Math.max(0, remainingTenths - clampedTenths);
    }
  }
  result.gold = remainingTenths / 10;
  return result;
}

export function rollSessionPotions(save: GameSaveData): ActiveSessionPotions {
  const hasDrinker = hasTalent(save, 'potionDrinker');
  const hasChugger = hasTalent(save, 'potionChugger');
  if (!hasDrinker && !hasChugger) {
    return createEmptySessionPotions();
  }
  const allKinds: PotionKind[] = ['oreValue', 'pickaxeStats', 'xp', 'doubleChance'];
  const chosen: PotionKind[] = hasChugger
    ? allKinds
    : [allKinds[Math.floor(Math.random() * allKinds.length)]];

  const potions = createEmptySessionPotions();
  potions.activeKinds = chosen;

  if (chosen.includes('oreValue')) {
    const roll = Math.floor(Math.random() * 8) + 1;
    potions.oreValueBonus = roll;
  }
  if (chosen.includes('pickaxeStats')) {
    const choices = [0.02, 0.03, 0.04, 0.05, 0.08, 0.1];
    potions.pickaxeStatsBonus = choices[Math.floor(Math.random() * choices.length)];
  }
  if (chosen.includes('xp')) {
    potions.xpBonus = 0.08 + Math.random() * 0.13;
  }
  if (chosen.includes('doubleChance')) {
    const choices = [2, 2, 3, 4, 5];
    potions.doubleChanceBonus = choices[Math.floor(Math.random() * choices.length)];
  }
  return potions;
}

export function rollSignBuff(previousKind?: SignBuffKind): ActiveSignBuff {
  const kinds: SignBuffKind[] = [
    'fasterMine',
    'moreMaterials',
    'doubleMaterialsChance',
    'tripleSpeedChance',
  ];
  const filtered = previousKind ? kinds.filter((k) => k !== previousKind) : kinds;
  const kind = filtered[Math.floor(Math.random() * filtered.length)];
  let amount = 0;
  if (kind === 'fasterMine') {
    amount = 0.04 + Math.random() * 0.03;
  } else if (kind === 'moreMaterials') {
    amount = 4 + Math.floor(Math.random() * 5);
  } else if (kind === 'doubleMaterialsChance') {
    amount = 4 + Math.floor(Math.random() * 4);
  } else {
    amount = 4 + Math.random() * 4;
  }
  return {
    kind,
    amount,
    expiresAt: Date.now() + 300_000,
  };
}

export function smeltOresToBars(
  oresGathered: Record<OreKind, number>,
  stats: DerivedStats,
  save: GameSaveData,
): Record<OreKind, number> {
  const bars = createZeroOreRecord();
  const hasGoldRing = hasArtifact(save, 'goldRing');
  const safeOresPerBar = Math.max(1, stats.oresPerBar);
  for (const ore of ORE_ORDER) {
    const oreCount = Math.floor(Math.max(0, oresGathered[ore]));
    if (oreCount <= 0) {
      continue;
    }
    let crafted = Math.ceil(oreCount / safeOresPerBar);
    if (hasGoldRing) {
      const baseBonusRate =
        safeOresPerBar === 2
          ? 0.018 + Math.random() * 0.005
          : 0.025 + Math.random() * 0.01;
      const extraBars = crafted * baseBonusRate * stats.artifactMultiplier;
      const wholeExtra = Math.floor(extraBars);
      const fractionalExtra = Math.random() < extraBars - wholeExtra ? 1 : 0;
      crafted += wholeExtra + fractionalExtra;
    }
    bars[ore] = crafted;
  }
  return bars;
}

export function rollArtifactDrop(save: GameSaveData): ArtifactId | null {
  let multiplier = 1;
  if (hasTalent(save, 'xMarksTheSpot')) multiplier *= 1.4;
  if (hasTalent(save, 'explorer')) multiplier *= 1.5;

  for (const artifact of ARTIFACTS) {
    if (hasArtifact(save, artifact.id)) {
      continue;
    }
    const chance = artifact.baseSpawnChance * multiplier;
    if (Math.random() < chance) {
      return artifact.id;
    }
  }
  return null;
}

export function getEligibleTalents(save: GameSaveData): TalentDefinition[] {
  return TALENTS.filter((talent) => {
    if (save.chosenTalents.includes(talent.id)) {
      return false;
    }
    if (!talent.requires) {
      return true;
    }
    if (talent.requires.talent && !save.chosenTalents.includes(talent.requires.talent)) {
      return false;
    }
    if (talent.requires.anvilUnlocked && !save.isAnvilUnlocked) {
      return false;
    }
    if (talent.requires.mineUnlocked && !save.mine.unlocked) {
      return false;
    }
    return true;
  });
}

export function pickRandomTalentOffer(save: GameSaveData): TalentId[] {
  const eligiblePool = [...getEligibleTalents(save)];
  const picked: TalentId[] = [];
  while (picked.length < 3 && eligiblePool.length > 0) {
    const pickedIndex = Math.floor(Math.random() * eligiblePool.length);
    picked.push(eligiblePool[pickedIndex].id);
    eligiblePool.splice(pickedIndex, 1);
  }
  return picked;
}

export function evaluateAchievements(save: GameSaveData, stats: DerivedStats): string[] {
  const unlocked = new Set(save.unlockedAchievements);
  const totalBarsAcquired = save.stats.barsCrafted + save.stats.barsMinedTheMine;
  const craftedAnvilCount = new Set(
    save.craftedPickaxes.filter((id) => id >= 2 && id <= 13),
  ).size;
  const foundArtifactCount = new Set(save.foundArtifacts).size;

  if (save.stats.totalRocksMined > 0) unlocked.add('mine_rock');
  if (save.stats.totalRocksMined >= 200_000) unlocked.add('mineRock200K');
  if (getSkillLevel(save, 'spawnCopper') > 0) unlocked.add('copper');
  if (stats.unlockedOreCount >= 8) unlocked.add('allMaterial');
  if (
    getSkillLevel(save, 'dynamiteChance_1') > 0 &&
    getSkillLevel(save, 'plazmaBallSpawn_1') > 0 &&
    (getSkillLevel(save, 'lightningBeamChancePH_1') > 0 ||
      getSkillLevel(save, 'lightningBeamChanceS_1') > 0)
  ) {
    unlocked.add('beamDynamitePlazma');
  }
  if (stats.totalFiniteSkillPurchases >= TOTAL_FINITE_SKILL_PURCHASES) unlocked.add('allSkillTree');
  if (save.chosenTalents.length >= 1) unlocked.add('talentCard');
  if (save.chosenTalents.length >= 10) unlocked.add('talentCard10');
  if (craftedAnvilCount >= 1) unlocked.add('pickaxe');
  if (craftedAnvilCount >= 12) unlocked.add('pickaxeALL');
  if (foundArtifactCount >= 1) unlocked.add('artifact');
  if (foundArtifactCount >= 7) unlocked.add('artifact7');
  if (foundArtifactCount >= 14) unlocked.add('artifactALL');
  if (totalBarsAcquired >= 100) unlocked.add('bars100');
  if (totalBarsAcquired >= 100_000_000) unlocked.add('bars100M');
  if (save.stats.oresMined >= 1000) unlocked.add('ores1000');
  if (save.stats.oresMined >= 500_000_000) unlocked.add('ores500M');
  if (save.level >= 2) unlocked.add('levelUp');
  if (save.level >= 80) unlocked.add('levelUp80');
  if (save.mine.unlocked) unlocked.add('theMine');
  if (save.isEndingCompleted) unlocked.add('beatGame');
  if (save.equippedPickaxeId === 14) unlocked.add('equipDiamondPickaxe');

  return Array.from(unlocked);
}

export function formatGameNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return value === Infinity ? '∞' : '0';
  }
  const num = Math.floor(Math.max(0, value));
  if (num >= 1e18) return `${(num / 1e18).toFixed(2)}Qi`;
  if (num >= 1e15) return `${(num / 1e15).toFixed(2)}Qa`;
  if (num >= 1e12) return `${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e4) return `${(num / 1e3).toFixed(1)}K`;
  return num.toLocaleString('ru-RU');
}

export function formatTimerClock(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const whole = Math.floor(clamped);
  const centis = Math.floor((clamped - whole) * 100);
  return `${String(whole).padStart(2, '0')}:${String(centis).padStart(2, '0')}`;
}
