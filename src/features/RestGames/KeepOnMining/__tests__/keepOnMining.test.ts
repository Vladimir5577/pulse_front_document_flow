import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getKopatelSaveStorageKey,
  KOPATEL_STORAGE_PREFIX,
} from '../../restProgress';
import { ORE_ORDER, PICKAXE_BY_ID, TALENTS } from '../catalogData';
import {
  advancePassiveMineCycles,
  computeDerivedStats,
  computeMineChances,
  computeNextMineBarsMined,
  getEligibleTalents,
  pickRandomTalentOffer,
  rollRockOreSpawn,
} from '../formulas';
import { MiningSessionSimulation } from '../simulation';
import { SKILL_NODE_BY_ID } from '../skillTreeData';
import { KeepOnMiningAudio } from '../sound';
import {
  clearKeepOnMiningSave,
  createDefaultSave,
  loadKeepOnMiningSave,
  persistKeepOnMiningSave,
  sanitizeKeepOnMiningSave,
} from '../storage';

describe('KeepOnMining account-scoped storage and sanitization', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('isolates saves per accountId and clears only the targeted account', () => {
    const firstAccountSave = createDefaultSave();
    firstAccountSave.level = 7;
    firstAccountSave.bars.gold = 420;

    const secondAccountSave = createDefaultSave();
    secondAccountSave.level = 15;
    secondAccountSave.bars.gold = 9800;
    secondAccountSave.bars.cobalt = 350;

    persistKeepOnMiningSave(firstAccountSave, 101);
    persistKeepOnMiningSave(secondAccountSave, 202);

    expect(loadKeepOnMiningSave(101).level).toBe(7);
    expect(loadKeepOnMiningSave(101).bars.gold).toBe(420);
    expect(loadKeepOnMiningSave(202).level).toBe(15);
    expect(loadKeepOnMiningSave(202).bars.cobalt).toBe(350);

    clearKeepOnMiningSave(101);

    expect(loadKeepOnMiningSave(101).level).toBe(1);
    expect(loadKeepOnMiningSave(101).bars.gold).toBe(0);
    expect(loadKeepOnMiningSave(202).level).toBe(15);
    expect(loadKeepOnMiningSave(202).bars.gold).toBe(9800);
  });

  it('migrates guest save into an uninitialized authenticated account key once', () => {
    const guestSave = createDefaultSave();
    guestSave.level = 9;
    guestSave.bars.gold = 1250;
    persistKeepOnMiningSave(guestSave, null);

    expect(window.localStorage.getItem(getKopatelSaveStorageKey(null))).not.toBeNull();

    const migratedAccountSave = loadKeepOnMiningSave('user-77');
    expect(migratedAccountSave.level).toBe(9);
    expect(migratedAccountSave.bars.gold).toBe(1250);
    expect(window.localStorage.getItem(getKopatelSaveStorageKey('user-77'))).not.toBeNull();
    expect(window.localStorage.getItem(`${KOPATEL_STORAGE_PREFIX}:guest`)).toBeNull();
  });

  it('sanitizes malformed numbers, skill bounds, skin indices, talents, and mine speed floor', () => {
    const sampleSkill = SKILL_NODE_BY_ID.spawnMoreRocks_1;
    const multiSkinPickaxe =
      Object.values(PICKAXE_BY_ID).find((pickaxe) => pickaxe.skinSprites.length > 1) ??
      PICKAXE_BY_ID[1];
    const invalidSkinPickaxeId = multiSkinPickaxe.id === 1 ? 2 : 1;

    const corruptedPayload = {
      bars: {
        gold: -50,
        copper: Number.NaN,
        iron: Number.POSITIVE_INFINITY,
        cobalt: 140,
      },
      skillLevels: {
        [sampleSkill.id]: sampleSkill.maxLevel + 99,
        nonExistentSkillNode: 5,
      },
      craftedPickaxes: [999, multiSkinPickaxe.id, multiSkinPickaxe.id],
      equippedPickaxeId: 999,
      pickaxeSkins: {
        [multiSkinPickaxe.id]: 999,
        [invalidSkinPickaxeId]: Number.NaN,
      },
      chosenTalents: ['chests', 'chests', 'invalidTalent'],
      pendingTalentOffer: ['chests', 'goldenChests', 'zeus', 'explorer', 'camper'],
      mine: {
        unlocked: true,
        miningTime: 0.05,
        mineTimePrice: -10,
        mineMaterialsPrice: Number.NaN,
        barsMined: 0,
        elapsed: -4,
      },
    };

    const sanitized = sanitizeKeepOnMiningSave(corruptedPayload);

    expect(sanitized.bars.gold).toBe(0);
    expect(sanitized.bars.copper).toBe(0);
    expect(sanitized.bars.iron).toBe(0);
    expect(sanitized.bars.cobalt).toBe(140);
    expect(sanitized.skillLevels[sampleSkill.id]).toBe(sampleSkill.maxLevel);
    expect(sanitized.skillLevels.nonExistentSkillNode).toBeUndefined();
    expect(sanitized.craftedPickaxes).toContain(1);
    expect(sanitized.craftedPickaxes).toContain(multiSkinPickaxe.id);
    expect(sanitized.equippedPickaxeId).toBe(1);
    expect(sanitized.pickaxeSkins[multiSkinPickaxe.id]).toBe(
      multiSkinPickaxe.skinSprites.length - 1,
    );
    expect(sanitized.pickaxeSkins[invalidSkinPickaxeId]).toBeUndefined();
    expect(sanitized.chosenTalents).toEqual(['chests']);
    expect(sanitized.pendingTalentOffer).toEqual(['goldenChests', 'zeus', 'explorer']);
    expect(sanitized.mine.miningTime).toBeGreaterThanOrEqual(0.5);
    expect(sanitized.mine.barsMined).toBeGreaterThanOrEqual(1);
    expect(sanitized.mine.elapsed).toBe(0);
    expect(sanitizeKeepOnMiningSave(null)).toEqual(createDefaultSave());
  });
});

describe('KeepOnMining ore probability normalization and Golden Chest simulation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('falls back to normal gold rocks when total unlocked ore chance is below 100%', () => {
    const baseSave = createDefaultSave();
    const baseStats = computeDerivedStats(baseSave);
    baseStats.unlockedOres = ['gold', 'copper'];
    for (const ore of ORE_ORDER) {
      baseStats.chunkChance[ore] = 0;
      baseStats.fullChance[ore] = 0;
    }
    baseStats.chunkChance.copper = 25;
    baseStats.chunkChance.gold = 15;

    expect(rollRockOreSpawn(baseStats, 0.1)).toEqual({ oreKind: 'copper', tier: 'chunk' });
    expect(rollRockOreSpawn(baseStats, 0.3)).toEqual({ oreKind: 'gold', tier: 'chunk' });
    expect(rollRockOreSpawn(baseStats, 0.75)).toEqual({ oreKind: 'gold', tier: 'normal' });
  });

  it('normalizes unlocked ore weights above 100% without falling back to normal tier', () => {
    const lateSave = createDefaultSave();
    const lateStats = computeDerivedStats(lateSave);
    lateStats.unlockedOres = ['gold', 'copper', 'iron'];
    for (const ore of ORE_ORDER) {
      lateStats.chunkChance[ore] = 0;
      lateStats.fullChance[ore] = 0;
    }
    lateStats.chunkChance.iron = 100;
    lateStats.fullChance.copper = 100;
    lateStats.chunkChance.gold = 50;

    expect(rollRockOreSpawn(lateStats, 0.2)).toEqual({ oreKind: 'iron', tier: 'chunk' });
    expect(rollRockOreSpawn(lateStats, 0.6)).toEqual({ oreKind: 'copper', tier: 'full' });
    expect(rollRockOreSpawn(lateStats, 0.9999)).toEqual({ oreKind: 'gold', tier: 'chunk' });

    const passiveChances = computeMineChances(lateStats);
    const chanceSum = ORE_ORDER.reduce((sum, ore) => sum + passiveChances[ore], 0);
    expect(chanceSum).toBeCloseTo(100, 5);
  });

  it('spawns at most one Golden Chest when talent is owned and awards 35-bundle payout on break', () => {
    const audioWithoutTalent = new KeepOnMiningAudio();
    const audioWithTalent = new KeepOnMiningAudio();
    audioWithoutTalent.configure(0, 0, true);
    audioWithTalent.configure(0, 0, true);

    try {
      vi.spyOn(Math, 'random').mockReturnValue(0.2);

      const saveWithoutTalent = createDefaultSave();
      saveWithoutTalent.settings.isMuted = true;
      const simulationWithoutTalent = new MiningSessionSimulation(
        saveWithoutTalent,
        audioWithoutTalent,
        false,
      );
      for (let introStep = 0; introStep < 30; introStep += 1) {
        simulationWithoutTalent.step(0.05);
      }
      expect(simulationWithoutTalent.goldenChestShouldSpawn).toBe(false);
      expect(simulationWithoutTalent.rocks.some((rock) => rock.tier === 'goldenChest')).toBe(
        false,
      );

      const saveWithGoldenChest = createDefaultSave();
      saveWithGoldenChest.settings.isMuted = true;
      saveWithGoldenChest.chosenTalents = ['chests', 'goldenChests'];
      saveWithGoldenChest.craftedPickaxes = [1, 14];
      saveWithGoldenChest.equippedPickaxeId = 14;

      const simulationWithGoldenChest = new MiningSessionSimulation(
        saveWithGoldenChest,
        audioWithTalent,
        false,
      );
      for (let introStep = 0; introStep < 30; introStep += 1) {
        simulationWithGoldenChest.step(0.05);
      }
      const goldenChestRocks = simulationWithGoldenChest.rocks.filter(
        (rock) => rock.tier === 'goldenChest',
      );
      expect(simulationWithGoldenChest.goldenChestShouldSpawn).toBe(true);
      expect(goldenChestRocks).toHaveLength(1);

      const targetGoldenChest = goldenChestRocks[0];
      simulationWithGoldenChest.setPointer(targetGoldenChest.x, targetGoldenChest.y, true);
      for (
        let activeStep = 0;
        activeStep < 25 && targetGoldenChest.hp > 0;
        activeStep += 1
      ) {
        simulationWithGoldenChest.step(0.05);
      }

      expect(targetGoldenChest.hp).toBeLessThanOrEqual(0);
      expect(simulationWithGoldenChest.save.stats.goldenChestsOpened).toBe(1);
      expect(simulationWithGoldenChest.oresGathered.gold).toBeGreaterThanOrEqual(35);
    } finally {
      audioWithoutTalent.dispose();
      audioWithTalent.dispose();
    }
  });
});

describe('KeepOnMining talent gating, rock HP curve, and passive Mine progression', () => {
  it('gates dependent, anvil-locked, and mine-locked talents and returns empty offer when none are eligible', () => {
    const initialSave = createDefaultSave();
    initialSave.isAnvilUnlocked = false;
    const initialEligibleIds = getEligibleTalents(initialSave).map((talent) => talent.id);

    expect(initialEligibleIds).toContain('potionDrinker');
    expect(initialEligibleIds).not.toContain('potionChugger');
    expect(initialEligibleIds).not.toContain('efficientBlacksmith');
    expect(initialEligibleIds).not.toContain('skilledMiners');
    expect(initialEligibleIds).not.toContain('itsASign');

    initialSave.chosenTalents.push('potionDrinker');
    initialSave.isAnvilUnlocked = true;
    const unlockedParentEligibleIds = getEligibleTalents(initialSave).map((talent) => talent.id);
    expect(unlockedParentEligibleIds).toContain('potionChugger');
    expect(unlockedParentEligibleIds).toContain('efficientBlacksmith');
    expect(unlockedParentEligibleIds).not.toContain('potionDrinker');

    const mineLockedOnlySave = createDefaultSave();
    mineLockedOnlySave.mine.unlocked = false;
    mineLockedOnlySave.chosenTalents = TALENTS.filter(
      (talent) => !talent.requires?.mineUnlocked,
    ).map((talent) => talent.id);

    expect(getEligibleTalents(mineLockedOnlySave)).toHaveLength(0);
    expect(pickRandomTalentOffer(mineLockedOnlySave)).toEqual([]);

    mineLockedOnlySave.mine.unlocked = true;
    const unlockedMineEligibleIds = getEligibleTalents(mineLockedOnlySave).map(
      (talent) => talent.id,
    );
    expect(unlockedMineEligibleIds).toContain('skilledMiners');
    expect(unlockedMineEligibleIds).toContain('itsASign');
  });

  it('applies zero rock HP penalty through talentLevel 3 and +1.25 HP per level thereafter', () => {
    const save = createDefaultSave();

    save.talentLevel = 1;
    expect(computeDerivedStats(save).rockHp).toBe(10);

    save.talentLevel = 2;
    expect(computeDerivedStats(save).rockHp).toBe(10);

    save.talentLevel = 3;
    expect(computeDerivedStats(save).rockHp).toBe(10);

    save.talentLevel = 4;
    expect(computeDerivedStats(save).rockHp).toBeCloseTo(11.25, 5);

    save.talentLevel = 7;
    expect(computeDerivedStats(save).rockHp).toBeCloseTo(15, 5);

    save.foundArtifacts = ['horn'];
    expect(computeDerivedStats(save).rockHp).toBeCloseTo(15 * 0.97, 5);
  });

  it('advances multiple passive Mine cycles in one delta and scales yield smoothly', () => {
    const save = createDefaultSave();
    save.mine.unlocked = true;
    save.mine.miningTime = 0.5;
    save.mine.barsMined = 4;

    const stats = computeDerivedStats(save);
    const result = advancePassiveMineCycles(save, stats, 1.35, 1, null, () => 0.5);

    expect(result.completedCycles).toBe(2);
    expect(result.remainingElapsed).toBeCloseTo(0.35, 5);
    expect(result.totalBarsAwarded).toBe(8);
    expect(result.barsByOre.gold).toBe(8);

    expect(computeNextMineBarsMined(2)).toBe(4);
    expect(computeNextMineBarsMined(20)).toBe(26);
  });
});
