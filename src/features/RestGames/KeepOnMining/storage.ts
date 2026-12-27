import { ORE_ORDER, PICKAXE_BY_ID } from './catalogData';
import { createZeroOreRecord } from './formulas';
import type { GameSaveData, OreKind } from './types';

const STORAGE_KEY = 'pulse:keep-on-mining:save:v1';

function sanitizeNumber(value: unknown, fallbackValue: number, minValue: number, maxValue?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallbackValue;
  }
  const clampedMin = Math.max(minValue, value);
  return maxValue !== undefined ? Math.min(maxValue, clampedMin) : clampedMin;
}

function sanitizeOreRecord(raw: Partial<Record<OreKind, unknown>> | undefined): Record<OreKind, number> {
  const clean = createZeroOreRecord();
  if (!raw) {
    return clean;
  }
  for (const ore of ORE_ORDER) {
    clean[ore] = sanitizeNumber(raw[ore], 0, 0);
  }
  return clean;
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

export function loadKeepOnMiningSave(): GameSaveData {
  const fallback = createDefaultSave();
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    const craftedPickaxes =
      Array.isArray(parsed.craftedPickaxes) && parsed.craftedPickaxes.length > 0
        ? Array.from(
          new Set(
            parsed.craftedPickaxes.filter(
              (id): id is number => typeof id === 'number' && Boolean(PICKAXE_BY_ID[id]),
            ),
          ),
        )
        : [1];
    if (!craftedPickaxes.includes(1)) {
      craftedPickaxes.unshift(1);
    }
    const rawEquipped = sanitizeNumber(parsed.equippedPickaxeId, 1, 1);
    const equippedPickaxeId = craftedPickaxes.includes(rawEquipped) ? rawEquipped : craftedPickaxes[0];
    const cleanSkills: Record<string, number> = {};
    if (parsed.skillLevels && typeof parsed.skillLevels === 'object') {
      for (const [key, val] of Object.entries(parsed.skillLevels)) {
        const cleanLevel = Math.floor(sanitizeNumber(val, 0, 0));
        if (cleanLevel > 0) {
          cleanSkills[key] = cleanLevel;
        }
      }
    }

    return {
      ...fallback,
      ...parsed,
      level: Math.floor(sanitizeNumber(parsed.level, fallback.level, 1)),
      currentXp: sanitizeNumber(parsed.currentXp, fallback.currentXp, 0),
      xpNeedForNextLevel: sanitizeNumber(parsed.xpNeedForNextLevel, fallback.xpNeedForNextLevel, 1),
      totalTalentPoints: Math.floor(sanitizeNumber(parsed.totalTalentPoints, 0, 0)),
      extraTalentPointCounter: Math.floor(sanitizeNumber(parsed.extraTalentPointCounter, 0, 0)),
      extraTalentPointBookCounter: Math.floor(sanitizeNumber(parsed.extraTalentPointBookCounter, 0, 0)),
      talentLevel: Math.floor(sanitizeNumber(parsed.talentLevel, 1, 1)),
      newTalentsPrice: Math.floor(sanitizeNumber(parsed.newTalentsPrice, 1, 1)),
      bars: sanitizeOreRecord(parsed.bars),
      skillLevels: cleanSkills,
      pickaxeSkins: { ...(parsed.pickaxeSkins ?? {}) },
      mine: {
        unlocked: Boolean(parsed.mine?.unlocked),
        miningTime: sanitizeNumber(parsed.mine?.miningTime, fallback.mine.miningTime, 0.5),
        mineTimePrice: Math.floor(sanitizeNumber(parsed.mine?.mineTimePrice, fallback.mine.mineTimePrice, 1)),
        mineMaterialsPrice: Math.floor(
          sanitizeNumber(parsed.mine?.mineMaterialsPrice, fallback.mine.mineMaterialsPrice, 1),
        ),
        barsMined: Math.floor(sanitizeNumber(parsed.mine?.barsMined, fallback.mine.barsMined, 1)),
        elapsed: sanitizeNumber(parsed.mine?.elapsed, 0, 0),
      },
      stats: {
        ...fallback.stats,
        ...(parsed.stats ?? {}),
        chunkMined: sanitizeOreRecord(parsed.stats?.chunkMined),
        fullMined: sanitizeOreRecord(parsed.stats?.fullMined),
      },
      tutorialsSeen: { ...fallback.tutorialsSeen, ...(parsed.tutorialsSeen ?? {}) },
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        sfxVolume: sanitizeNumber(parsed.settings?.sfxVolume, fallback.settings.sfxVolume, 0, 1),
        musicVolume: sanitizeNumber(parsed.settings?.musicVolume, fallback.settings.musicVolume, 0, 1),
        isMuted: Boolean(parsed.settings?.isMuted),
        showDamageNumbers: parsed.settings?.showDamageNumbers ?? fallback.settings.showDamageNumbers,
        screenShakeEnabled: parsed.settings?.screenShakeEnabled ?? fallback.settings.screenShakeEnabled,
      },
      chosenTalents: Array.isArray(parsed.chosenTalents) ? parsed.chosenTalents : [],
      pendingTalentOffer: Array.isArray(parsed.pendingTalentOffer) ? parsed.pendingTalentOffer : [],
      craftedPickaxes,
      equippedPickaxeId,
      foundArtifacts: Array.isArray(parsed.foundArtifacts) ? parsed.foundArtifacts : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
    };
  } catch {
    return fallback;
  }
}

export function persistKeepOnMiningSave(save: GameSaveData): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    return;
  }
}

export function clearKeepOnMiningSave(): GameSaveData {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      return createDefaultSave();
    }
  }
  return createDefaultSave();
}
