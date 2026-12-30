import {
  getKopatelSaveStorageKey,
  KOPATEL_STORAGE_PREFIX,
} from '../restProgress';
import {
  ACHIEVEMENT_BY_ID,
  ARTIFACT_BY_ID,
  ORE_ORDER,
  PICKAXE_BY_ID,
  TALENT_BY_ID,
} from './catalogData';
import { createZeroOreRecord } from './formulas';
import { SKILL_NODE_BY_ID } from './skillTreeData';
import type {
  ArtifactId,
  GameSaveData,
  GameStats,
  OreKind,
  TalentId,
} from './types';

function sanitizeNumber(
  candidate: unknown,
  fallbackValue: number,
  minValue: number,
  maxValue?: number,
): number {
  if (typeof candidate !== 'number' || !Number.isFinite(candidate)) {
    return fallbackValue;
  }
  const clampedMinimum = Math.max(minValue, candidate);
  return maxValue !== undefined ? Math.min(maxValue, clampedMinimum) : clampedMinimum;
}

function sanitizeIntegerCounter(candidate: unknown): number {
  return Math.floor(sanitizeNumber(candidate, 0, 0));
}

function sanitizeOreRecord(
  rawRecord: Partial<Record<OreKind, unknown>> | undefined,
): Record<OreKind, number> {
  const sanitizedRecord = createZeroOreRecord();
  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return sanitizedRecord;
  }
  for (const ore of ORE_ORDER) {
    sanitizedRecord[ore] = sanitizeNumber(rawRecord[ore], 0, 0);
  }
  return sanitizedRecord;
}

function sanitizeGameStats(rawStats: Partial<Record<keyof GameStats, unknown>> | undefined): GameStats {
  const source =
    rawStats && typeof rawStats === 'object' && !Array.isArray(rawStats)
      ? rawStats
      : undefined;

  return {
    potionsDrank: sanitizeIntegerCounter(source?.potionsDrank),
    chestsOpened: sanitizeIntegerCounter(source?.chestsOpened),
    goldenChestsOpened: sanitizeIntegerCounter(source?.goldenChestsOpened),
    theMine2XTriggers: sanitizeIntegerCounter(source?.theMine2XTriggers),
    theMineDoubleTriggers: sanitizeIntegerCounter(source?.theMineDoubleTriggers),
    inflateBurstTriggers: sanitizeIntegerCounter(source?.inflateBurstTriggers),
    hammersSpawned: sanitizeIntegerCounter(source?.hammersSpawned),
    midasTouchSessions: sanitizeIntegerCounter(source?.midasTouchSessions),
    zeusTriggers: sanitizeIntegerCounter(source?.zeusTriggers),
    energyDrinksDrank: sanitizeIntegerCounter(source?.energyDrinksDrank),
    flowersSpawned: sanitizeIntegerCounter(source?.flowersSpawned),
    campfiresSpawned: sanitizeIntegerCounter(source?.campfiresSpawned),
    d100Rolls: sanitizeIntegerCounter(source?.d100Rolls),
    miningSessions: sanitizeIntegerCounter(source?.miningSessions),
    timeSpentMining: sanitizeNumber(source?.timeSpentMining, 0, 0),
    totalRocksSpawned: sanitizeIntegerCounter(source?.totalRocksSpawned),
    totalRocksMined: sanitizeIntegerCounter(source?.totalRocksMined),
    pickaxesSpawned: sanitizeIntegerCounter(source?.pickaxesSpawned),
    pickaxeHits: sanitizeIntegerCounter(source?.pickaxeHits),
    totalLevelUps: sanitizeIntegerCounter(source?.totalLevelUps),
    doubleXpGained: sanitizeIntegerCounter(source?.doubleXpGained),
    doubleOreGained: sanitizeIntegerCounter(source?.doubleOreGained),
    doublePickaxePowerHits: sanitizeIntegerCounter(source?.doublePickaxePowerHits),
    instaMinePickaxeHits: sanitizeIntegerCounter(source?.instaMinePickaxeHits),
    lightningStrikes: sanitizeIntegerCounter(source?.lightningStrikes),
    dynamiteExplosions: sanitizeIntegerCounter(source?.dynamiteExplosions),
    plasmaBallsSpawned: sanitizeIntegerCounter(source?.plasmaBallsSpawned),
    oresMined: sanitizeNumber(source?.oresMined, 0, 0),
    barsCrafted: sanitizeIntegerCounter(source?.barsCrafted),
    barsMinedTheMine: sanitizeIntegerCounter(source?.barsMinedTheMine),
    experienceGained: sanitizeNumber(source?.experienceGained, 0, 0),
    chunkMined: sanitizeOreRecord(source?.chunkMined as Partial<Record<OreKind, unknown>> | undefined),
    fullMined: sanitizeOreRecord(source?.fullMined as Partial<Record<OreKind, unknown>> | undefined),
  };
}

export function createDefaultSave(): GameSaveData {
  return {
    version: 1,
    bars: createZeroOreRecord(),
    skillLevels: {},
    level: 1,
    currentXp: 0,
    xpNeedForNextLevel: 1,
    totalTalentPoints: 0,
    extraTalentPointCounter: 0,
    extraTalentPointBookCounter: 0,
    talentLevel: 1,
    newTalentsPrice: 1,
    chosenTalents: [],
    pendingTalentOffer: [],
    craftedPickaxes: [1],
    equippedPickaxeId: 1,
    pickaxeSkins: {},
    isAnvilUnlocked: true,
    mine: {
      unlocked: false,
      miningTime: 15,
      mineTimePrice: 300,
      mineMaterialsPrice: 750,
      barsMined: 2,
      elapsed: 0,
    },
    foundArtifacts: [],
    unlockedAchievements: [],
    isEndingCompleted: false,
    stats: {
      potionsDrank: 0,
      chestsOpened: 0,
      goldenChestsOpened: 0,
      theMine2XTriggers: 0,
      theMineDoubleTriggers: 0,
      inflateBurstTriggers: 0,
      hammersSpawned: 0,
      midasTouchSessions: 0,
      zeusTriggers: 0,
      energyDrinksDrank: 0,
      flowersSpawned: 0,
      campfiresSpawned: 0,
      d100Rolls: 0,
      miningSessions: 0,
      timeSpentMining: 0,
      totalRocksSpawned: 0,
      totalRocksMined: 0,
      pickaxesSpawned: 0,
      pickaxeHits: 0,
      totalLevelUps: 0,
      doubleXpGained: 0,
      doubleOreGained: 0,
      doublePickaxePowerHits: 0,
      instaMinePickaxeHits: 0,
      lightningStrikes: 0,
      dynamiteExplosions: 0,
      plasmaBallsSpawned: 0,
      oresMined: 0,
      barsCrafted: 0,
      barsMinedTheMine: 0,
      experienceGained: 0,
      chunkMined: createZeroOreRecord(),
      fullMined: createZeroOreRecord(),
    },
    tutorialsSeen: {
      mining: false,
      crafting: false,
      talents: false,
      anvil: false,
      mine: false,
      artifacts: false,
      endlessPopup: false,
    },
    settings: {
      sfxVolume: 0.65,
      musicVolume: 0.35,
      isMuted: false,
      showDamageNumbers: true,
      screenShakeEnabled: true,
    },
  };
}

export function sanitizeKeepOnMiningSave(candidate: unknown): GameSaveData {
  const fallback = createDefaultSave();
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return fallback;
  }
  const parsed = candidate as Partial<Record<keyof GameSaveData, unknown>>;

  const craftedPickaxes = Array.isArray(parsed.craftedPickaxes)
    ? Array.from(
      new Set(
        parsed.craftedPickaxes.filter(
          (pickaxeId): pickaxeId is number =>
            typeof pickaxeId === 'number' &&
              Number.isInteger(pickaxeId) &&
              Object.prototype.hasOwnProperty.call(PICKAXE_BY_ID, pickaxeId),
        ),
      ),
    )
    : [1];
  if (!craftedPickaxes.includes(1)) {
    craftedPickaxes.unshift(1);
  }

  const candidateEquippedId = Math.floor(sanitizeNumber(parsed.equippedPickaxeId, 1, 1));
  const equippedPickaxeId = craftedPickaxes.includes(candidateEquippedId)
    ? candidateEquippedId
    : craftedPickaxes[0];

  const sanitizedPickaxeSkins: Record<number, number> = {};
  if (
    parsed.pickaxeSkins &&
    typeof parsed.pickaxeSkins === 'object' &&
    !Array.isArray(parsed.pickaxeSkins)
  ) {
    for (const [rawPickaxeId, rawSkinIndex] of Object.entries(parsed.pickaxeSkins)) {
      const pickaxeId = Number(rawPickaxeId);
      const pickaxe = Number.isInteger(pickaxeId) ? PICKAXE_BY_ID[pickaxeId] : undefined;
      if (!pickaxe || pickaxe.skinSprites.length === 0) {
        continue;
      }
      if (typeof rawSkinIndex !== 'number' || !Number.isFinite(rawSkinIndex)) {
        continue;
      }
      const maxSkinIndex = pickaxe.skinSprites.length - 1;
      sanitizedPickaxeSkins[pickaxeId] = Math.max(
        0,
        Math.min(maxSkinIndex, Math.floor(rawSkinIndex)),
      );
    }
  }

  const sanitizedSkillLevels: Record<string, number> = {};
  if (
    parsed.skillLevels &&
    typeof parsed.skillLevels === 'object' &&
    !Array.isArray(parsed.skillLevels)
  ) {
    for (const [skillId, rawLevel] of Object.entries(parsed.skillLevels)) {
      if (!Object.prototype.hasOwnProperty.call(SKILL_NODE_BY_ID, skillId)) {
        continue;
      }
      const skillNode = SKILL_NODE_BY_ID[skillId];
      const clampedLevel = Math.min(
        skillNode.maxLevel,
        Math.floor(sanitizeNumber(rawLevel, 0, 0)),
      );
      if (clampedLevel > 0) {
        sanitizedSkillLevels[skillId] = clampedLevel;
      }
    }
  }

  const chosenTalents: TalentId[] = [];
  const chosenTalentSet = new Set<TalentId>();
  if (Array.isArray(parsed.chosenTalents)) {
    for (const entry of parsed.chosenTalents) {
      if (
        typeof entry === 'string' &&
        Object.prototype.hasOwnProperty.call(TALENT_BY_ID, entry)
      ) {
        const validTalentId = entry as TalentId;
        if (!chosenTalentSet.has(validTalentId)) {
          chosenTalentSet.add(validTalentId);
          chosenTalents.push(validTalentId);
        }
      }
    }
  }

  const pendingTalentOffer: TalentId[] = [];
  const pendingTalentSet = new Set<TalentId>();
  if (Array.isArray(parsed.pendingTalentOffer)) {
    for (const entry of parsed.pendingTalentOffer) {
      if (
        typeof entry === 'string' &&
        Object.prototype.hasOwnProperty.call(TALENT_BY_ID, entry)
      ) {
        const validTalentId = entry as TalentId;
        if (!chosenTalentSet.has(validTalentId) && !pendingTalentSet.has(validTalentId)) {
          pendingTalentSet.add(validTalentId);
          pendingTalentOffer.push(validTalentId);
          if (pendingTalentOffer.length >= 3) {
            break;
          }
        }
      }
    }
  }

  const foundArtifacts: ArtifactId[] = [];
  const foundArtifactSet = new Set<ArtifactId>();
  if (Array.isArray(parsed.foundArtifacts)) {
    for (const entry of parsed.foundArtifacts) {
      if (
        typeof entry === 'string' &&
        Object.prototype.hasOwnProperty.call(ARTIFACT_BY_ID, entry)
      ) {
        const validArtifactId = entry as ArtifactId;
        if (!foundArtifactSet.has(validArtifactId)) {
          foundArtifactSet.add(validArtifactId);
          foundArtifacts.push(validArtifactId);
        }
      }
    }
  }

  const unlockedAchievements: string[] = [];
  const unlockedAchievementSet = new Set<string>();
  if (Array.isArray(parsed.unlockedAchievements)) {
    for (const entry of parsed.unlockedAchievements) {
      if (
        typeof entry === 'string' &&
        Object.prototype.hasOwnProperty.call(ACHIEVEMENT_BY_ID, entry) &&
        !unlockedAchievementSet.has(entry)
      ) {
        unlockedAchievementSet.add(entry);
        unlockedAchievements.push(entry);
      }
    }
  }

  const rawMine =
    parsed.mine && typeof parsed.mine === 'object' && !Array.isArray(parsed.mine)
      ? (parsed.mine as Partial<Record<keyof GameSaveData['mine'], unknown>>)
      : undefined;

  const rawTutorials =
    parsed.tutorialsSeen &&
    typeof parsed.tutorialsSeen === 'object' &&
    !Array.isArray(parsed.tutorialsSeen)
      ? (parsed.tutorialsSeen as Partial<Record<keyof GameSaveData['tutorialsSeen'], unknown>>)
      : undefined;

  const rawSettings =
    parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
      ? (parsed.settings as Partial<Record<keyof GameSaveData['settings'], unknown>>)
      : undefined;

  return {
    version: 1,
    bars: sanitizeOreRecord(parsed.bars as Partial<Record<OreKind, unknown>> | undefined),
    skillLevels: sanitizedSkillLevels,
    level: Math.floor(sanitizeNumber(parsed.level, fallback.level, 1)),
    currentXp: sanitizeNumber(parsed.currentXp, fallback.currentXp, 0),
    xpNeedForNextLevel: sanitizeNumber(parsed.xpNeedForNextLevel, fallback.xpNeedForNextLevel, 1),
    totalTalentPoints: sanitizeIntegerCounter(parsed.totalTalentPoints),
    extraTalentPointCounter: sanitizeIntegerCounter(parsed.extraTalentPointCounter),
    extraTalentPointBookCounter: sanitizeIntegerCounter(parsed.extraTalentPointBookCounter),
    talentLevel: Math.floor(sanitizeNumber(parsed.talentLevel, 1 + chosenTalents.length, 1)),
    newTalentsPrice: Math.floor(sanitizeNumber(parsed.newTalentsPrice, 1, 1)),
    chosenTalents,
    pendingTalentOffer,
    craftedPickaxes,
    equippedPickaxeId,
    pickaxeSkins: sanitizedPickaxeSkins,
    isAnvilUnlocked:
      typeof parsed.isAnvilUnlocked === 'boolean'
        ? parsed.isAnvilUnlocked
        : fallback.isAnvilUnlocked,
    mine: {
      unlocked: Boolean(rawMine?.unlocked),
      miningTime: sanitizeNumber(rawMine?.miningTime, fallback.mine.miningTime, 0.5),
      mineTimePrice: Math.floor(
        sanitizeNumber(rawMine?.mineTimePrice, fallback.mine.mineTimePrice, 1),
      ),
      mineMaterialsPrice: Math.floor(
        sanitizeNumber(rawMine?.mineMaterialsPrice, fallback.mine.mineMaterialsPrice, 1),
      ),
      barsMined: Math.floor(sanitizeNumber(rawMine?.barsMined, fallback.mine.barsMined, 1)),
      elapsed: sanitizeNumber(rawMine?.elapsed, 0, 0),
    },
    foundArtifacts,
    unlockedAchievements,
    isEndingCompleted: Boolean(parsed.isEndingCompleted),
    stats: sanitizeGameStats(parsed.stats as Partial<Record<keyof GameStats, unknown>> | undefined),
    tutorialsSeen: {
      mining: Boolean(rawTutorials?.mining),
      crafting: Boolean(rawTutorials?.crafting),
      talents: Boolean(rawTutorials?.talents),
      anvil: Boolean(rawTutorials?.anvil),
      mine: Boolean(rawTutorials?.mine),
      artifacts: Boolean(rawTutorials?.artifacts),
      endlessPopup: Boolean(rawTutorials?.endlessPopup),
    },
    settings: {
      sfxVolume: sanitizeNumber(rawSettings?.sfxVolume, fallback.settings.sfxVolume, 0, 1),
      musicVolume: sanitizeNumber(rawSettings?.musicVolume, fallback.settings.musicVolume, 0, 1),
      isMuted: Boolean(rawSettings?.isMuted),
      showDamageNumbers:
        typeof rawSettings?.showDamageNumbers === 'boolean'
          ? rawSettings.showDamageNumbers
          : fallback.settings.showDamageNumbers,
      screenShakeEnabled:
        typeof rawSettings?.screenShakeEnabled === 'boolean'
          ? rawSettings.screenShakeEnabled
          : fallback.settings.screenShakeEnabled,
    },
  };
}

function readStoredSaveRecord(storageKey: string): Record<string, unknown> | null {
  try {
    const serialized = window.localStorage.getItem(storageKey);
    if (!serialized) {
      return null;
    }
    const parsed: unknown = JSON.parse(serialized);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function loadKeepOnMiningSave(accountId?: string | number | null): GameSaveData {
  if (typeof window === 'undefined') {
    return createDefaultSave();
  }

  const primaryStorageKey = getKopatelSaveStorageKey(accountId);
  const primaryRecord = readStoredSaveRecord(primaryStorageKey);
  if (primaryRecord) {
    return sanitizeKeepOnMiningSave(primaryRecord);
  }

  const guestStorageKey = `${KOPATEL_STORAGE_PREFIX}:guest`;
  const fallbackStorageKeys =
    primaryStorageKey === guestStorageKey
      ? [KOPATEL_STORAGE_PREFIX]
      : [guestStorageKey, KOPATEL_STORAGE_PREFIX];

  for (const fallbackKey of fallbackStorageKeys) {
    const fallbackRecord = readStoredSaveRecord(fallbackKey);
    if (!fallbackRecord) {
      continue;
    }
    const migratedSave = sanitizeKeepOnMiningSave(fallbackRecord);
    try {
      window.localStorage.setItem(primaryStorageKey, JSON.stringify(migratedSave));
      window.localStorage.removeItem(fallbackKey);
    } catch {
      return migratedSave;
    }
    return migratedSave;
  }

  return createDefaultSave();
}

export function persistKeepOnMiningSave(
  save: GameSaveData,
  accountId?: string | number | null,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(getKopatelSaveStorageKey(accountId), JSON.stringify(save));
  } catch {
    return;
  }
}

export function clearKeepOnMiningSave(accountId?: string | number | null): GameSaveData {
  const defaultSave = createDefaultSave();
  if (typeof window === 'undefined') {
    return defaultSave;
  }
  const primaryStorageKey = getKopatelSaveStorageKey(accountId);
  const guestStorageKey = `${KOPATEL_STORAGE_PREFIX}:guest`;
  try {
    window.localStorage.removeItem(primaryStorageKey);
    if (primaryStorageKey === guestStorageKey) {
      window.localStorage.removeItem(KOPATEL_STORAGE_PREFIX);
    }
  } catch {
    return defaultSave;
  }
  return defaultSave;
}
