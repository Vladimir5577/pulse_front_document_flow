import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PORTAL_GAME_CATEGORIES,
  PORTAL_GAMES,
  findPortalGameById,
  findPortalGameByPath,
  type PortalGameId,
} from '../gamesRegistry';
import {
  RECENT_GAMES_STORAGE_PREFIX,
  openGameInDedicatedWindow,
  readRecentGames,
  readSavedProgressMap,
  recordRecentGame,
} from '../restProgress';

const EXPECTED_GAME_IDS: readonly PortalGameId[] = [
  'kopatel',
  'hate',
  'bastion',
  'singularity',
  'block-blast',
  'tetris',
  'backgammon',
  'frog',
];

describe('gamesRegistry', () => {
  it('registers all 8 portal games with unique routes, concise descriptions, and valid WebP preview paths', () => {
    expect(PORTAL_GAMES).toHaveLength(8);
    expect(PORTAL_GAMES.map((game) => game.id)).toEqual(EXPECTED_GAME_IDS);
    expect(findPortalGameById('bastion')?.title).toBe('Бастион');
    expect(findPortalGameById('hate')?.title).toBe('ГУП ДНР ХЕЙТ');

    const seenHrefs = new Set<string>();
    const categoryLabelById = new Map(
      PORTAL_GAME_CATEGORIES.map((category) => [category.id, category.label]),
    );

    for (const game of PORTAL_GAMES) {
      expect(seenHrefs.has(game.href)).toBe(false);
      seenHrefs.add(game.href);
      expect(game.href).toBe(`/rest/${game.id}`);
      expect(game.previewImage).toBe(`/games/previews/${game.id}.webp`);
      expect(game.description.length).toBeGreaterThan(20);
      expect(game.description.length).toBeLessThanOrEqual(110);
      expect(categoryLabelById.get(game.category)).toBe(game.categoryLabel);

      const previewAbsolutePath = path.resolve(
        process.cwd(),
        'public',
        game.previewImage.replace(/^\//, ''),
      );
      expect(fs.existsSync(previewAbsolutePath)).toBe(true);
      expect(fs.statSync(previewAbsolutePath).size).toBeGreaterThan(0);
    }
  });

  it('assigns every game to the expected category filter', () => {
    expect(PORTAL_GAME_CATEGORIES.map((category) => category.id)).toEqual([
      'all',
      'strategy',
      'clicker',
      'puzzle',
      'arcade',
    ]);

    const idsByCategory = (categoryId: string) =>
      PORTAL_GAMES.filter((game) => game.category === categoryId).map((game) => game.id);

    expect(idsByCategory('strategy')).toEqual(['hate', 'bastion']);
    expect(idsByCategory('clicker')).toEqual(['kopatel', 'singularity']);
    expect(idsByCategory('puzzle')).toEqual(['block-blast', 'tetris']);
    expect(idsByCategory('arcade')).toEqual(['backgammon', 'frog']);
  });

  it('resolves games by path and id while rejecting unmatched routes', () => {
    for (const gameId of EXPECTED_GAME_IDS) {
      const matchedById = findPortalGameById(gameId);
      expect(matchedById?.id).toBe(gameId);
      expect(findPortalGameByPath(`/rest/${gameId}`)?.id).toBe(gameId);
      expect(findPortalGameByPath(`/rest/${gameId}/nested/view`)?.id).toBe(gameId);
    }

    expect(findPortalGameByPath(null)).toBeUndefined();
    expect(findPortalGameByPath('/rest')).toBeUndefined();
    expect(findPortalGameByPath('/rest/kopatel-extra')).toBeUndefined();
    expect(findPortalGameByPath('/dashboard')).toBeUndefined();
  });
});

describe('readSavedProgressMap', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('returns empty summaries for all 8 games when storage is empty or contains settings only', () => {
    window.localStorage.setItem('pulse:tetris:controls', JSON.stringify({ left: 'ArrowLeft' }));

    const progressMap = readSavedProgressMap(42);
    for (const gameId of EXPECTED_GAME_IDS) {
      expect(progressMap[gameId]).toEqual({
        gameId,
        hasSave: false,
        progressLabel: null,
      });
    }
  });

  it('reads kopatel progress from level or mining stats and ignores untouched saves', () => {
    window.localStorage.setItem(
      'pulse:keep-on-mining:save:v1',
      JSON.stringify({ level: 1, stats: { miningSessions: 0, totalRocksMined: 0 } }),
    );
    expect(readSavedProgressMap().kopatel).toEqual({
      gameId: 'kopatel',
      hasSave: false,
      progressLabel: null,
    });

    window.localStorage.setItem(
      'pulse:keep-on-mining:save:v1',
      JSON.stringify({ level: 1, stats: { miningSessions: 2, totalRocksMined: 0 } }),
    );
    expect(readSavedProgressMap().kopatel).toEqual({
      gameId: 'kopatel',
      hasSave: true,
      progressLabel: 'Ур. 1',
    });

    window.localStorage.setItem(
      'pulse:keep-on-mining:save:v1',
      JSON.stringify({ level: 9, stats: { miningSessions: 0, totalRocksMined: 0 } }),
    );
    expect(readSavedProgressMap().kopatel).toEqual({
      gameId: 'kopatel',
      hasSave: true,
      progressLabel: 'Ур. 9',
    });

    window.localStorage.setItem(
      'pulse:keep-on-mining:save:v1',
      JSON.stringify({ level: 1, stats: { miningSessions: 0, totalRocksMined: 18 } }),
    );
    expect(readSavedProgressMap().kopatel).toEqual({
      gameId: 'kopatel',
      hasSave: true,
      progressLabel: 'Ур. 1',
    });
  });

  it('reads bastion progress labels accurately', () => {
    window.localStorage.setItem(
      'pulse:redcon:save:v1',
      JSON.stringify({ totalBattles: 0, completedMissions: [] }),
    );

    const untouchedMap = readSavedProgressMap();
    expect(untouchedMap.bastion.hasSave).toBe(false);

    window.localStorage.setItem(
      'pulse:redcon:save:v1',
      JSON.stringify({ totalBattles: 3, completedMissions: [] }),
    );

    const battlesOnlyMap = readSavedProgressMap();
    expect(battlesOnlyMap.bastion).toEqual({
      gameId: 'bastion',
      hasSave: true,
      progressLabel: 'Боёв: 3',
    });

    window.localStorage.setItem(
      'pulse:redcon:save:v1',
      JSON.stringify({ totalBattles: 7, completedMissions: [1, 2, 3, 4] }),
    );
    expect(readSavedProgressMap().bastion).toEqual({
      gameId: 'bastion',
      hasSave: true,
      progressLabel: 'Миссий: 4',
    });
  });

  it('reads account-scoped singularity and block-blast saves with guest fallback', () => {
    window.localStorage.setItem(
      'pulse:singularity:save:v2:guest',
      JSON.stringify({ totalRuns: 0, stardust: 45, purchasedNodes: {} }),
    );
    window.localStorage.setItem('pulse:block-blast:campaign:guest', '5');

    const fallbackMap = readSavedProgressMap(77);
    expect(fallbackMap.singularity).toEqual({
      gameId: 'singularity',
      hasSave: true,
      progressLabel: 'Есть сохранение',
    });
    expect(fallbackMap['block-blast']).toEqual({
      gameId: 'block-blast',
      hasSave: true,
      progressLabel: 'Ур. 5',
    });

    window.localStorage.setItem(
      'pulse:singularity:save:v2:77',
      JSON.stringify({ totalRuns: 6, stardust: 0, purchasedNodes: { N1: 1 } }),
    );
    window.localStorage.setItem('pulse:block-blast:campaign:77', '12');

    const accountMap = readSavedProgressMap(77);
    expect(accountMap.singularity).toEqual({
      gameId: 'singularity',
      hasSave: true,
      progressLabel: 'Запусков: 6',
    });
    expect(accountMap['block-blast']).toEqual({
      gameId: 'block-blast',
      hasSave: true,
      progressLabel: 'Ур. 12',
    });

    window.localStorage.setItem(
      'pulse:keep-on-mining:save:v1:77',
      JSON.stringify({ level: 15, stats: { miningSessions: 4, totalRocksMined: 120 } }),
    );
    window.localStorage.setItem(
      'pulse:redcon:save:v1:77',
      JSON.stringify({ totalBattles: 5, completedMissions: [1, 2, 3] }),
    );
    window.localStorage.setItem('pulse:tetris:best:v1:77', '24500');
    window.localStorage.setItem(
      'pulse:frog:save:v1:77',
      JSON.stringify({ highestLevel: 4, bestScore: 1850 }),
    );

    const fullScopedMap = readSavedProgressMap(77);
    expect(fullScopedMap.kopatel.progressLabel).toBe('Ур. 15');
    expect(fullScopedMap.bastion.progressLabel).toBe('Миссий: 3');
    expect(fullScopedMap.tetris.progressLabel).toBe(`Рекорд: ${(24500).toLocaleString('ru-RU')}`);
    expect(fullScopedMap.frog.progressLabel).toBe('Ур. 4');
    expect(readSavedProgressMap(88).kopatel.hasSave).toBe(false);
    expect(readSavedProgressMap(88).bastion.hasSave).toBe(false);
  });

  it('detects singularity progress from purchasedNodes alone and handles corrupt values safely', () => {
    window.localStorage.setItem(
      'pulse:singularity:save:v2:guest',
      JSON.stringify({ totalRuns: 0, stardust: 0, purchasedNodes: { CORE_1: 1 } }),
    );
    window.localStorage.setItem('pulse:keep-on-mining:save:v1', '{broken-json');
    window.localStorage.setItem('pulse:redcon:save:v1', '[]');
    window.localStorage.setItem('pulse:block-blast:campaign:guest', 'not-a-number');

    const progressMap = readSavedProgressMap();
    expect(progressMap.singularity).toEqual({
      gameId: 'singularity',
      hasSave: true,
      progressLabel: 'Есть сохранение',
    });
    expect(progressMap.kopatel.hasSave).toBe(false);
    expect(progressMap.bastion.hasSave).toBe(false);
    expect(progressMap['block-blast'].hasSave).toBe(false);
  });

  it('survives storage access errors and SSR without window', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    const blockedMap = readSavedProgressMap(10);
    expect(blockedMap.kopatel.hasSave).toBe(false);
    expect(blockedMap.singularity.hasSave).toBe(false);

    vi.stubGlobal('window', undefined);
    const ssrMap = readSavedProgressMap(10);
    for (const gameId of EXPECTED_GAME_IDS) {
      expect(ssrMap[gameId]).toEqual({
        gameId,
        hasSave: false,
        progressLabel: null,
      });
    }
  });
});

describe('recent games tracking', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('records, deduplicates, sorts newest first, and caps recent games at 4 per account', () => {
    const nowSpy = vi.spyOn(Date, 'now');
    nowSpy.mockReturnValueOnce(1000);
    recordRecentGame('kopatel', 55);
    nowSpy.mockReturnValueOnce(2000);
    recordRecentGame('bastion', 55);
    nowSpy.mockReturnValueOnce(3000);
    recordRecentGame('hate', 55);
    nowSpy.mockReturnValueOnce(4000);
    recordRecentGame('tetris', 55);
    nowSpy.mockReturnValueOnce(5000);
    recordRecentGame('bastion', 55);
    nowSpy.mockReturnValueOnce(6000);
    recordRecentGame('frog', 55);

    expect(readRecentGames(55)).toEqual([
      { gameId: 'frog', lastPlayedAt: 6000 },
      { gameId: 'bastion', lastPlayedAt: 5000 },
      { gameId: 'tetris', lastPlayedAt: 4000 },
      { gameId: 'hate', lastPlayedAt: 3000 },
    ]);
    expect(readRecentGames(99)).toEqual([]);
    expect(readRecentGames()).toEqual([]);
  });

  it('sanitizes malformed or duplicate recent entries read from storage', () => {
    window.localStorage.setItem(
      `${RECENT_GAMES_STORAGE_PREFIX}:guest`,
      JSON.stringify([
        { gameId: 'unknown-game', lastPlayedAt: 9999 },
        { gameId: 'tetris', lastPlayedAt: 1000 },
        { gameId: 'tetris', lastPlayedAt: 4000 },
        { gameId: 'backgammon', lastPlayedAt: -5 },
        { gameId: 'singularity', lastPlayedAt: 2500 },
        'not-an-entry',
      ]),
    );

    expect(readRecentGames()).toEqual([
      { gameId: 'tetris', lastPlayedAt: 4000 },
      { gameId: 'singularity', lastPlayedAt: 2500 },
    ]);

    window.localStorage.setItem(`${RECENT_GAMES_STORAGE_PREFIX}:guest`, '{invalid');
    expect(readRecentGames()).toEqual([]);
  });

  it('handles storage write failures and SSR gracefully', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    expect(() => recordRecentGame('kopatel', 1)).not.toThrow();

    vi.stubGlobal('window', undefined);
    expect(readRecentGames(1)).toEqual([]);
    expect(() => recordRecentGame('kopatel', 1)).not.toThrow();
  });
});

describe('openGameInDedicatedWindow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens a named popup window, focuses it, and reports blocked or SSR states accurately', () => {
    const focusSpy = vi.fn();
    const openSpy = vi.spyOn(window, 'open').mockReturnValue({ focus: focusSpy } as unknown as Window);
    expect(openGameInDedicatedWindow('/rest/bastion', 'bastion')).toBe(true);
    expect(openSpy).toHaveBeenCalledWith(
      '/rest/bastion',
      'pulse-game-bastion',
      'popup=yes,width=1360,height=840',
    );
    expect(focusSpy).toHaveBeenCalledTimes(1);

    openSpy.mockReturnValue(null);
    expect(openGameInDedicatedWindow('/rest/bastion', 'bastion')).toBe(false);

    openSpy.mockImplementation(() => {
      throw new Error('popup denied');
    });
    expect(openGameInDedicatedWindow('/rest/bastion', 'bastion')).toBe(false);

    vi.stubGlobal('window', undefined);
    expect(openGameInDedicatedWindow('/rest/bastion', 'bastion')).toBe(false);
  });
});
