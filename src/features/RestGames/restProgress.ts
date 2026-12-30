import { PORTAL_GAMES, type PortalGameId } from './gamesRegistry';

export type SavedGameProgressSummary = {
  gameId: PortalGameId;
  hasSave: boolean;
  progressLabel: string | null;
};

export type RecentGameEntry = {
  gameId: PortalGameId;
  lastPlayedAt: number;
};

export const RECENT_GAMES_STORAGE_PREFIX = 'pulse:rest:recent:v1';
export const KOPATEL_STORAGE_PREFIX = 'pulse:keep-on-mining:save:v1';
export const BASTION_STORAGE_PREFIX = 'pulse:redcon:save:v1';
export const SINGULARITY_STORAGE_PREFIX = 'pulse:singularity:save:v2';
export const BLOCK_BLAST_STORAGE_PREFIX = 'pulse:block-blast:campaign';
export const TETRIS_BEST_STORAGE_PREFIX = 'pulse:tetris:best:v1';
export const FROG_STORAGE_PREFIX = 'pulse:frog:save:v1';

const GUEST_ACCOUNT_SUFFIX = 'guest';
const MAX_RECENT_GAMES = 4;
const DEDICATED_WINDOW_FEATURES = 'popup=yes,width=1360,height=840';

const VALID_PORTAL_GAME_IDS: ReadonlySet<PortalGameId> = new Set(
  PORTAL_GAMES.map((game) => game.id),
);

function isPortalGameId(candidate: unknown): candidate is PortalGameId {
  return typeof candidate === 'string' && VALID_PORTAL_GAME_IDS.has(candidate as PortalGameId);
}

export function normalizeAccountSuffix(accountId?: string | number | null): string {
  if (typeof accountId === 'number' && Number.isFinite(accountId)) {
    return String(accountId);
  }
  if (typeof accountId === 'string') {
    const trimmedAccountId = accountId.trim();
    if (trimmedAccountId.length > 0) {
      return trimmedAccountId;
    }
  }
  return GUEST_ACCOUNT_SUFFIX;
}

export function getKopatelSaveStorageKey(accountId?: string | number | null): string {
  return `${KOPATEL_STORAGE_PREFIX}:${normalizeAccountSuffix(accountId)}`;
}

export function getBastionSaveStorageKey(accountId?: string | number | null): string {
  return `${BASTION_STORAGE_PREFIX}:${normalizeAccountSuffix(accountId)}`;
}

export function getTetrisBestStorageKey(accountId?: string | number | null): string {
  return `${TETRIS_BEST_STORAGE_PREFIX}:${normalizeAccountSuffix(accountId)}`;
}

export function getFrogSaveStorageKey(accountId?: string | number | null): string {
  return `${FROG_STORAGE_PREFIX}:${normalizeAccountSuffix(accountId)}`;
}

function getRecentGamesStorageKey(accountId?: string | number | null): string {
  return `${RECENT_GAMES_STORAGE_PREFIX}:${normalizeAccountSuffix(accountId)}`;
}

function readStorageValue(storageKey: string): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function parseJsonRecord(serialized: string | null): Record<string, unknown> | null {
  if (!serialized) {
    return null;
  }
  try {
    const parsedValue: unknown = JSON.parse(serialized);
    if (!parsedValue || typeof parsedValue !== 'object' || Array.isArray(parsedValue)) {
      return null;
    }
    return parsedValue as Record<string, unknown>;
  } catch {
    return null;
  }
}

function readFiniteNonNegativeNumber(candidate: unknown): number {
  if (typeof candidate !== 'number' || !Number.isFinite(candidate) || candidate < 0) {
    return 0;
  }
  return candidate;
}

function createEmptyProgressSummary(gameId: PortalGameId): SavedGameProgressSummary {
  return {
    gameId,
    hasSave: false,
    progressLabel: null,
  };
}

function parseKopatelProgressFromKey(storageKey: string): SavedGameProgressSummary {
  const saveRecord = parseJsonRecord(readStorageValue(storageKey));
  if (!saveRecord) {
    return createEmptyProgressSummary('kopatel');
  }
  const savedLevel = Math.floor(readFiniteNonNegativeNumber(saveRecord.level));
  const statsRecord =
    saveRecord.stats && typeof saveRecord.stats === 'object' && !Array.isArray(saveRecord.stats)
      ? (saveRecord.stats as Record<string, unknown>)
      : null;
  const miningSessions = readFiniteNonNegativeNumber(statsRecord?.miningSessions);
  const totalRocksMined = readFiniteNonNegativeNumber(statsRecord?.totalRocksMined);
  const hasProgress = savedLevel > 1 || miningSessions > 0 || totalRocksMined > 0;
  if (!hasProgress) {
    return createEmptyProgressSummary('kopatel');
  }
  const displayLevel = Math.max(1, savedLevel);
  return {
    gameId: 'kopatel',
    hasSave: true,
    progressLabel: `Ур. ${displayLevel}`,
  };
}

function readKopatelProgress(accountSuffix: string): SavedGameProgressSummary {
  const scopedSummary = parseKopatelProgressFromKey(`${KOPATEL_STORAGE_PREFIX}:${accountSuffix}`);
  if (scopedSummary.hasSave) {
    return scopedSummary;
  }
  if (accountSuffix !== GUEST_ACCOUNT_SUFFIX) {
    const guestSummary = parseKopatelProgressFromKey(
      `${KOPATEL_STORAGE_PREFIX}:${GUEST_ACCOUNT_SUFFIX}`,
    );
    if (guestSummary.hasSave) {
      return guestSummary;
    }
  }
  return parseKopatelProgressFromKey(KOPATEL_STORAGE_PREFIX);
}

function parseBastionProgressFromKey(storageKey: string): SavedGameProgressSummary {
  const profileRecord = parseJsonRecord(readStorageValue(storageKey));
  if (!profileRecord) {
    return createEmptyProgressSummary('bastion');
  }
  const completedMissionsCount = Array.isArray(profileRecord.completedMissions)
    ? profileRecord.completedMissions.filter(
      (missionNumber) => typeof missionNumber === 'number' && Number.isFinite(missionNumber),
    ).length
    : 0;
  const totalBattles = Math.floor(readFiniteNonNegativeNumber(profileRecord.totalBattles));
  if (completedMissionsCount > 0) {
    return {
      gameId: 'bastion',
      hasSave: true,
      progressLabel: `Миссий: ${completedMissionsCount}`,
    };
  }
  if (totalBattles > 0) {
    return {
      gameId: 'bastion',
      hasSave: true,
      progressLabel: `Боёв: ${totalBattles}`,
    };
  }
  return createEmptyProgressSummary('bastion');
}

function readBastionProgress(accountSuffix: string): SavedGameProgressSummary {
  const scopedSummary = parseBastionProgressFromKey(`${BASTION_STORAGE_PREFIX}:${accountSuffix}`);
  if (scopedSummary.hasSave) {
    return scopedSummary;
  }
  if (accountSuffix !== GUEST_ACCOUNT_SUFFIX) {
    const guestSummary = parseBastionProgressFromKey(
      `${BASTION_STORAGE_PREFIX}:${GUEST_ACCOUNT_SUFFIX}`,
    );
    if (guestSummary.hasSave) {
      return guestSummary;
    }
  }
  return parseBastionProgressFromKey(BASTION_STORAGE_PREFIX);
}

function parseSingularityProgressFromKey(storageKey: string): SavedGameProgressSummary {
  const saveRecord = parseJsonRecord(readStorageValue(storageKey));
  if (!saveRecord) {
    return createEmptyProgressSummary('singularity');
  }
  const totalRuns = Math.floor(readFiniteNonNegativeNumber(saveRecord.totalRuns));
  const stardust = readFiniteNonNegativeNumber(saveRecord.stardust);
  const gold = readFiniteNonNegativeNumber(saveRecord.gold);
  const diamond = readFiniteNonNegativeNumber(saveRecord.diamond);
  const purchasedNodesCount =
    saveRecord.purchasedNodes &&
    typeof saveRecord.purchasedNodes === 'object' &&
    !Array.isArray(saveRecord.purchasedNodes)
      ? Object.keys(saveRecord.purchasedNodes as Record<string, unknown>).length
      : 0;
  const purchasedCoresCount =
    saveRecord.purchasedCores &&
    typeof saveRecord.purchasedCores === 'object' &&
    !Array.isArray(saveRecord.purchasedCores)
      ? Object.keys(saveRecord.purchasedCores as Record<string, unknown>).length
      : 0;
  const hasProgress =
    totalRuns > 0 ||
    stardust > 0 ||
    gold > 0 ||
    diamond > 0 ||
    purchasedNodesCount > 0 ||
    purchasedCoresCount > 0;
  if (!hasProgress) {
    return createEmptyProgressSummary('singularity');
  }
  return {
    gameId: 'singularity',
    hasSave: true,
    progressLabel: totalRuns > 0 ? `Запусков: ${totalRuns}` : 'Есть сохранение',
  };
}

function readSingularityProgress(accountSuffix: string): SavedGameProgressSummary {
  const accountSummary = parseSingularityProgressFromKey(
    `${SINGULARITY_STORAGE_PREFIX}:${accountSuffix}`,
  );
  if (accountSummary.hasSave || accountSuffix === GUEST_ACCOUNT_SUFFIX) {
    return accountSummary;
  }
  return parseSingularityProgressFromKey(
    `${SINGULARITY_STORAGE_PREFIX}:${GUEST_ACCOUNT_SUFFIX}`,
  );
}

function parseBlockBlastProgressFromKey(storageKey: string): SavedGameProgressSummary {
  const serializedLevel = readStorageValue(storageKey);
  if (serializedLevel === null || serializedLevel.trim().length === 0) {
    return createEmptyProgressSummary('block-blast');
  }
  const parsedLevel = Number(serializedLevel);
  if (!Number.isFinite(parsedLevel) || parsedLevel <= 0) {
    return createEmptyProgressSummary('block-blast');
  }
  const completedLevel = Math.floor(parsedLevel);
  if (completedLevel <= 0) {
    return createEmptyProgressSummary('block-blast');
  }
  return {
    gameId: 'block-blast',
    hasSave: true,
    progressLabel: `Ур. ${completedLevel}`,
  };
}

function readBlockBlastProgress(accountSuffix: string): SavedGameProgressSummary {
  const accountSummary = parseBlockBlastProgressFromKey(
    `${BLOCK_BLAST_STORAGE_PREFIX}:${accountSuffix}`,
  );
  if (accountSummary.hasSave || accountSuffix === GUEST_ACCOUNT_SUFFIX) {
    return accountSummary;
  }
  return parseBlockBlastProgressFromKey(
    `${BLOCK_BLAST_STORAGE_PREFIX}:${GUEST_ACCOUNT_SUFFIX}`,
  );
}

function parseTetrisProgressFromKey(storageKey: string): SavedGameProgressSummary {
  const serializedBestScore = readStorageValue(storageKey);
  if (serializedBestScore === null || serializedBestScore.trim().length === 0) {
    return createEmptyProgressSummary('tetris');
  }
  const parsedScore = Math.floor(Number(serializedBestScore));
  if (!Number.isFinite(parsedScore) || parsedScore <= 0) {
    return createEmptyProgressSummary('tetris');
  }
  return {
    gameId: 'tetris',
    hasSave: true,
    progressLabel: `Рекорд: ${parsedScore.toLocaleString('ru-RU')}`,
  };
}

function readTetrisProgress(accountSuffix: string): SavedGameProgressSummary {
  const accountSummary = parseTetrisProgressFromKey(
    `${TETRIS_BEST_STORAGE_PREFIX}:${accountSuffix}`,
  );
  if (accountSummary.hasSave || accountSuffix === GUEST_ACCOUNT_SUFFIX) {
    return accountSummary;
  }
  return parseTetrisProgressFromKey(
    `${TETRIS_BEST_STORAGE_PREFIX}:${GUEST_ACCOUNT_SUFFIX}`,
  );
}

function parseFrogProgressFromKey(storageKey: string): SavedGameProgressSummary {
  const saveRecord = parseJsonRecord(readStorageValue(storageKey));
  if (!saveRecord) {
    return createEmptyProgressSummary('frog');
  }
  const highestLevel = Math.floor(readFiniteNonNegativeNumber(saveRecord.highestLevel));
  const bestScore = Math.floor(readFiniteNonNegativeNumber(saveRecord.bestScore));
  if (highestLevel > 1) {
    return {
      gameId: 'frog',
      hasSave: true,
      progressLabel: `Ур. ${highestLevel}`,
    };
  }
  if (bestScore > 0) {
    return {
      gameId: 'frog',
      hasSave: true,
      progressLabel: `Рекорд: ${bestScore.toLocaleString('ru-RU')}`,
    };
  }
  return createEmptyProgressSummary('frog');
}

function readFrogProgress(accountSuffix: string): SavedGameProgressSummary {
  const accountSummary = parseFrogProgressFromKey(`${FROG_STORAGE_PREFIX}:${accountSuffix}`);
  if (accountSummary.hasSave || accountSuffix === GUEST_ACCOUNT_SUFFIX) {
    return accountSummary;
  }
  return parseFrogProgressFromKey(`${FROG_STORAGE_PREFIX}:${GUEST_ACCOUNT_SUFFIX}`);
}

export function readSavedProgressMap(
  accountId?: string | number | null,
): Record<PortalGameId, SavedGameProgressSummary> {
  const accountSuffix = normalizeAccountSuffix(accountId);
  return {
    hate: createEmptyProgressSummary('hate'),
    kopatel: readKopatelProgress(accountSuffix),
    bastion: readBastionProgress(accountSuffix),
    singularity: readSingularityProgress(accountSuffix),
    'block-blast': readBlockBlastProgress(accountSuffix),
    tetris: readTetrisProgress(accountSuffix),
    backgammon: createEmptyProgressSummary('backgammon'),
    frog: readFrogProgress(accountSuffix),
  };
}

export function readRecentGames(accountId?: string | number | null): RecentGameEntry[] {
  const serialized = readStorageValue(getRecentGamesStorageKey(accountId));
  if (!serialized) {
    return [];
  }
  try {
    const parsedValue: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsedValue)) {
      return [];
    }
    const validEntries: RecentGameEntry[] = [];
    for (const candidate of parsedValue) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        continue;
      }
      const record = candidate as Record<string, unknown>;
      if (!isPortalGameId(record.gameId)) {
        continue;
      }
      if (
        typeof record.lastPlayedAt !== 'number' ||
        !Number.isFinite(record.lastPlayedAt) ||
        record.lastPlayedAt <= 0
      ) {
        continue;
      }
      validEntries.push({
        gameId: record.gameId,
        lastPlayedAt: record.lastPlayedAt,
      });
    }
    validEntries.sort((left, right) => right.lastPlayedAt - left.lastPlayedAt);
    const seenGameIds = new Set<PortalGameId>();
    const deduplicatedEntries: RecentGameEntry[] = [];
    for (const recentEntry of validEntries) {
      if (seenGameIds.has(recentEntry.gameId)) {
        continue;
      }
      seenGameIds.add(recentEntry.gameId);
      deduplicatedEntries.push(recentEntry);
      if (deduplicatedEntries.length >= MAX_RECENT_GAMES) {
        break;
      }
    }
    return deduplicatedEntries;
  } catch {
    return [];
  }
}

export function recordRecentGame(
  gameId: PortalGameId,
  accountId?: string | number | null,
): void {
  if (typeof window === 'undefined' || !isPortalGameId(gameId)) {
    return;
  }
  try {
    const existingEntries = readRecentGames(accountId).filter(
      (recentEntry) => recentEntry.gameId !== gameId,
    );
    const updatedEntries: RecentGameEntry[] = [
      { gameId, lastPlayedAt: Date.now() },
      ...existingEntries,
    ].slice(0, MAX_RECENT_GAMES);
    window.localStorage.setItem(
      getRecentGamesStorageKey(accountId),
      JSON.stringify(updatedEntries),
    );
  } catch {
    return;
  }
}

export function openGameInDedicatedWindow(href: string, gameId: PortalGameId): boolean {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return false;
  }
  try {
    const openedWindow = window.open(
      href,
      `pulse-game-${gameId}`,
      DEDICATED_WINDOW_FEATURES,
    );
    if (openedWindow && typeof openedWindow.focus === 'function') {
      openedWindow.focus();
    }
    return Boolean(openedWindow);
  } catch {
    return false;
  }
}
