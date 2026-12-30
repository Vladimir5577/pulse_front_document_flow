import { PERK_CATALOG } from './catalog';
import { createDefaultLoadout, FORTRESS_LAYOUTS } from './fortresses';
import type { BattleOutcome, FortressId, PerkId, PlayerProfile } from './types';

export const REDCON_STORAGE_KEY = 'pulse:redcon:save:v1';
const PROFILE_SCHEMA_VERSION = 1;
const XP_PER_LEVEL = 350;

export function createInitialPlayerProfile(): PlayerProfile {
  return {
    version: PROFILE_SCHEMA_VERSION,
    credits: 300,
    xp: 0,
    level: 1,
    highestUnlockedMission: 1,
    completedMissions: [],
    unlockedFortresses: ['fort_raptor'],
    activeFortressId: 'fort_raptor',
    loadoutsByFortress: {
      fort_raptor: createDefaultLoadout('fort_raptor'),
    },
    unlockedPerks: [],
    activePerks: [],
    medalsByMission: {},
    totalVictories: 0,
    totalBattles: 0,
  };
}

function isValidFortressId(candidate: unknown): candidate is FortressId {
  return typeof candidate === 'string' && candidate in FORTRESS_LAYOUTS;
}

function isValidPerkId(candidate: unknown): candidate is PerkId {
  return typeof candidate === 'string' && candidate in PERK_CATALOG;
}

function sanitizePlayerProfile(raw: unknown): PlayerProfile {
  const fallback = createInitialPlayerProfile();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const candidate = raw as Partial<PlayerProfile>;
  const unlockedFortresses = Array.isArray(candidate.unlockedFortresses)
    ? candidate.unlockedFortresses.filter(isValidFortressId)
    : fallback.unlockedFortresses;
  if (!unlockedFortresses.includes('fort_raptor')) {
    unlockedFortresses.unshift('fort_raptor');
  }

  const activeFortressId = isValidFortressId(candidate.activeFortressId) &&
    unlockedFortresses.includes(candidate.activeFortressId)
    ? candidate.activeFortressId
    : 'fort_raptor';

  const unlockedPerks = Array.isArray(candidate.unlockedPerks)
    ? candidate.unlockedPerks.filter(isValidPerkId)
    : [];
  const activePerks = Array.isArray(candidate.activePerks)
    ? candidate.activePerks.filter((perkId): perkId is PerkId => isValidPerkId(perkId) && unlockedPerks.includes(perkId))
    : [];

  const completedMissions = Array.isArray(candidate.completedMissions)
    ? candidate.completedMissions.filter((num): num is number => typeof num === 'number' && num >= 1 && num <= 12)
    : [];

  const loadoutsByFortress =
    candidate.loadoutsByFortress && typeof candidate.loadoutsByFortress === 'object'
      ? { ...candidate.loadoutsByFortress }
      : {};
  if (!loadoutsByFortress[activeFortressId]) {
    loadoutsByFortress[activeFortressId] = createDefaultLoadout(activeFortressId);
  }

  const medalsByMission: Record<number, string[]> = {};
  if (candidate.medalsByMission && typeof candidate.medalsByMission === 'object') {
    for (const [key, value] of Object.entries(candidate.medalsByMission)) {
      const missionNum = Number(key);
      if (Number.isInteger(missionNum) && Array.isArray(value)) {
        medalsByMission[missionNum] = value.filter((entry): entry is string => typeof entry === 'string');
      }
    }
  }

  const xp = typeof candidate.xp === 'number' && Number.isFinite(candidate.xp) && candidate.xp >= 0
    ? Math.floor(candidate.xp)
    : 0;

  return {
    version: PROFILE_SCHEMA_VERSION,
    credits: typeof candidate.credits === 'number' && Number.isFinite(candidate.credits) && candidate.credits >= 0
      ? Math.floor(candidate.credits)
      : fallback.credits,
    xp,
    level: Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1),
    highestUnlockedMission:
      typeof candidate.highestUnlockedMission === 'number' &&
      candidate.highestUnlockedMission >= 1 &&
      candidate.highestUnlockedMission <= 12
        ? Math.floor(candidate.highestUnlockedMission)
        : Math.min(12, Math.max(1, completedMissions.length + 1)),
    completedMissions: Array.from(new Set(completedMissions)).sort((a, b) => a - b),
    unlockedFortresses: Array.from(new Set(unlockedFortresses)),
    activeFortressId,
    loadoutsByFortress,
    unlockedPerks: Array.from(new Set(unlockedPerks)),
    activePerks: Array.from(new Set(activePerks)),
    medalsByMission,
    totalVictories:
      typeof candidate.totalVictories === 'number' && candidate.totalVictories >= 0
        ? Math.floor(candidate.totalVictories)
        : 0,
    totalBattles:
      typeof candidate.totalBattles === 'number' && candidate.totalBattles >= 0
        ? Math.floor(candidate.totalBattles)
        : 0,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialPlayerProfile();
  }
  try {
    const serialized = window.localStorage.getItem(REDCON_STORAGE_KEY);
    if (!serialized) {
      return createInitialPlayerProfile();
    }
    const parsed: unknown = JSON.parse(serialized);
    return sanitizePlayerProfile(parsed);
  } catch {
    return createInitialPlayerProfile();
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const sanitized = sanitizePlayerProfile(profile);
    window.localStorage.setItem(REDCON_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    return;
  }
}

export function resetPlayerProfile(): PlayerProfile {
  const freshProfile = createInitialPlayerProfile();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(REDCON_STORAGE_KEY);
    } catch {
      return freshProfile;
    }
  }
  return freshProfile;
}

export function applyMissionVictoryReward(
  profile: PlayerProfile,
  missionNumber: number,
  outcome: BattleOutcome
): PlayerProfile {
  const nextTotalBattles = profile.totalBattles + 1;

  if (outcome.winner !== 'player') {
    const updatedLoss: PlayerProfile = {
      ...profile,
      credits: profile.credits + Math.floor(outcome.creditsEarned * 0.2),
      xp: profile.xp + Math.floor(outcome.xpEarned * 0.25),
      totalBattles: nextTotalBattles,
    };
    updatedLoss.level = Math.max(1, Math.floor(updatedLoss.xp / XP_PER_LEVEL) + 1);
    return updatedLoss;
  }

  const completedSet = new Set(profile.completedMissions);
  completedSet.add(missionNumber);

  const existingMedals = profile.medalsByMission[missionNumber] ?? [];
  const mergedMedals = Array.from(new Set([...existingMedals, ...outcome.medals]));

  const nextXp = profile.xp + outcome.xpEarned;
  const nextHighestUnlocked = Math.min(12, Math.max(profile.highestUnlockedMission, missionNumber + 1));

  return {
    ...profile,
    credits: profile.credits + outcome.creditsEarned,
    xp: nextXp,
    level: Math.max(1, Math.floor(nextXp / XP_PER_LEVEL) + 1),
    highestUnlockedMission: nextHighestUnlocked,
    completedMissions: Array.from(completedSet).sort((a, b) => a - b),
    medalsByMission: {
      ...profile.medalsByMission,
      [missionNumber]: mergedMedals,
    },
    totalVictories: profile.totalVictories + 1,
    totalBattles: nextTotalBattles,
  };
}
