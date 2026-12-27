import { createZeroOreRecord } from './formulas';
import type { GameSaveData } from './types';

const STORAGE_KEY = 'pulse:keep-on-mining:save:v1';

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
    return {
      ...fallback,
      ...parsed,
      bars: { ...fallback.bars, ...(parsed.bars ?? {}) },
      skillLevels: { ...(parsed.skillLevels ?? {}) },
      pickaxeSkins: { ...(parsed.pickaxeSkins ?? {}) },
      mine: { ...fallback.mine, ...(parsed.mine ?? {}) },
      stats: {
        ...fallback.stats,
        ...(parsed.stats ?? {}),
        chunkMined: { ...fallback.stats.chunkMined, ...(parsed.stats?.chunkMined ?? {}) },
        fullMined: { ...fallback.stats.fullMined, ...(parsed.stats?.fullMined ?? {}) },
      },
      tutorialsSeen: { ...fallback.tutorialsSeen, ...(parsed.tutorialsSeen ?? {}) },
      settings: { ...fallback.settings, ...(parsed.settings ?? {}) },
      chosenTalents: Array.isArray(parsed.chosenTalents) ? parsed.chosenTalents : [],
      pendingTalentOffer: Array.isArray(parsed.pendingTalentOffer) ? parsed.pendingTalentOffer : [],
      craftedPickaxes:
        Array.isArray(parsed.craftedPickaxes) && parsed.craftedPickaxes.length > 0
          ? parsed.craftedPickaxes
          : [1],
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
