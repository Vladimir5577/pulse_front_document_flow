import { BASTION_STORAGE_PREFIX, getBastionSaveStorageKey } from '../restProgress';
import {
  DEFENSE_TURRET_CATALOG,
  PERK_CATALOG,
  UTILITY_CATALOG,
  WEAPON_CATALOG,
} from './catalog';
import { createDefaultLoadout, FORTRESS_LAYOUTS } from './fortresses';
import type {
  BattleOutcome,
  DefenseTurretId,
  EquipmentTier,
  FortressId,
  FortressLoadout,
  PerkId,
  PlayerProfile,
  UtilityId,
  WeaponId,
} from './types';

export const REDCON_STORAGE_KEY = BASTION_STORAGE_PREFIX;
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

function isValidWeaponId(candidate: unknown): candidate is WeaponId {
  return typeof candidate === 'string' && candidate in WEAPON_CATALOG;
}

function isValidUtilityId(candidate: unknown): candidate is UtilityId {
  return typeof candidate === 'string' && candidate in UTILITY_CATALOG;
}

function isValidDefenseTurretId(candidate: unknown): candidate is DefenseTurretId {
  return typeof candidate === 'string' && candidate in DEFENSE_TURRET_CATALOG;
}

function isValidEquipmentTier(candidate: unknown): candidate is EquipmentTier {
  return candidate === 1 || candidate === 2 || candidate === 3;
}

function sanitizeFortressLoadout(
  fortressId: FortressId,
  rawLoadout: unknown
): FortressLoadout {
  if (!rawLoadout || typeof rawLoadout !== 'object' || Array.isArray(rawLoadout)) {
    return createDefaultLoadout(fortressId);
  }

  const candidateLoadout = rawLoadout as Partial<FortressLoadout>;
  const layout = FORTRESS_LAYOUTS[fortressId];
  const slotKindById = new Map(layout.slots.map((slot) => [slot.slotId, slot.kind]));

  const usedWeaponSlots = new Set<string>();
  const weapons: FortressLoadout['weapons'] = [];
  if (Array.isArray(candidateLoadout.weapons)) {
    for (const weaponEntry of candidateLoadout.weapons) {
      if (!weaponEntry || typeof weaponEntry !== 'object') {
        continue;
      }
      const { slotId, weaponId, tier } = weaponEntry as {
        slotId?: unknown;
        weaponId?: unknown;
        tier?: unknown;
      };
      if (
        typeof slotId === 'string' &&
        slotKindById.get(slotId) === 'weapon' &&
        !usedWeaponSlots.has(slotId) &&
        isValidWeaponId(weaponId) &&
        isValidEquipmentTier(tier)
      ) {
        usedWeaponSlots.add(slotId);
        weapons.push({ slotId, weaponId, tier });
      }
    }
  }

  const usedUtilitySlots = new Set<string>();
  const utilities: FortressLoadout['utilities'] = [];
  if (Array.isArray(candidateLoadout.utilities)) {
    for (const utilityEntry of candidateLoadout.utilities) {
      if (!utilityEntry || typeof utilityEntry !== 'object') {
        continue;
      }
      const { slotId, utilityId, tier } = utilityEntry as {
        slotId?: unknown;
        utilityId?: unknown;
        tier?: unknown;
      };
      if (
        typeof slotId === 'string' &&
        slotKindById.get(slotId) === 'utility' &&
        !usedUtilitySlots.has(slotId) &&
        isValidUtilityId(utilityId) &&
        isValidEquipmentTier(tier)
      ) {
        usedUtilitySlots.add(slotId);
        utilities.push({ slotId, utilityId, tier });
      }
    }
  }

  const usedDefenseSlots = new Set<string>();
  const defenses: FortressLoadout['defenses'] = [];
  if (Array.isArray(candidateLoadout.defenses)) {
    for (const defenseEntry of candidateLoadout.defenses) {
      if (!defenseEntry || typeof defenseEntry !== 'object') {
        continue;
      }
      const { slotId, turretId } = defenseEntry as {
        slotId?: unknown;
        turretId?: unknown;
      };
      if (
        typeof slotId === 'string' &&
        slotKindById.get(slotId) === 'defense' &&
        !usedDefenseSlots.has(slotId) &&
        isValidDefenseTurretId(turretId)
      ) {
        usedDefenseSlots.add(slotId);
        defenses.push({ slotId, turretId });
      }
    }
  }

  if (weapons.length === 0) {
    return createDefaultLoadout(fortressId);
  }

  return {
    fortressId,
    weapons,
    utilities,
    defenses,
  };
}

export function sanitizePlayerProfile(rawProfile: unknown): PlayerProfile {
  const fallback = createInitialPlayerProfile();
  if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) {
    return fallback;
  }

  const candidate = rawProfile as Partial<PlayerProfile>;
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

  const loadoutsByFortress: Partial<Record<FortressId, FortressLoadout>> = {};
  if (
    candidate.loadoutsByFortress &&
    typeof candidate.loadoutsByFortress === 'object' &&
    !Array.isArray(candidate.loadoutsByFortress)
  ) {
    for (const [fortressKey, rawLoadout] of Object.entries(candidate.loadoutsByFortress)) {
      if (isValidFortressId(fortressKey)) {
        loadoutsByFortress[fortressKey] = sanitizeFortressLoadout(fortressKey, rawLoadout);
      }
    }
  }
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

export function loadPlayerProfile(accountId?: string | number | null): PlayerProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialPlayerProfile();
  }
  const primaryStorageKey = getBastionSaveStorageKey(accountId);
  const guestStorageKey = getBastionSaveStorageKey(null);
  try {
    const primarySerialized = window.localStorage.getItem(primaryStorageKey);
    if (primarySerialized) {
      return sanitizePlayerProfile(JSON.parse(primarySerialized));
    }

    const fallbackKeys =
      primaryStorageKey !== guestStorageKey
        ? [guestStorageKey, BASTION_STORAGE_PREFIX]
        : [BASTION_STORAGE_PREFIX];

    for (const fallbackKey of fallbackKeys) {
      const fallbackSerialized = window.localStorage.getItem(fallbackKey);
      if (fallbackSerialized) {
        const migratedProfile = sanitizePlayerProfile(JSON.parse(fallbackSerialized));
        window.localStorage.setItem(primaryStorageKey, JSON.stringify(migratedProfile));
        return migratedProfile;
      }
    }

    return createInitialPlayerProfile();
  } catch {
    return createInitialPlayerProfile();
  }
}

export function savePlayerProfile(
  profile: PlayerProfile,
  accountId?: string | number | null
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const sanitized = sanitizePlayerProfile(profile);
    const storageKey = getBastionSaveStorageKey(accountId);
    window.localStorage.setItem(storageKey, JSON.stringify(sanitized));
  } catch {
    return;
  }
}

export function resetPlayerProfile(accountId?: string | number | null): PlayerProfile {
  const freshProfile = createInitialPlayerProfile();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const storageKey = getBastionSaveStorageKey(accountId);
      window.localStorage.removeItem(storageKey);
      if (storageKey === getBastionSaveStorageKey(null)) {
        window.localStorage.removeItem(BASTION_STORAGE_PREFIX);
      }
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
