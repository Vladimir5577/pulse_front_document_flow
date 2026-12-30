import { describe, expect, it } from 'vitest';
import { CONSTELLATION_NODE_BY_ID, EPOCH_CORES } from '../balanceData';
import {
  M9_LAWS,
  computeEpochResonanceMultiplier,
  computeLeaderboardScore,
  getM9LawsStatus,
  resolveStats,
} from '../formulas';
import { RunSimulation } from '../simulation';
import { createDefaultSave, sanitizeSave } from '../storage';
import type { RunSummarySnapshot, ShardEntity, SingularitySaveData } from '../types';

const IDLE_SIMULATION_INPUT = {
  pointerActive: false,
  targetWorldX: 0,
  targetWorldY: 0,
  moveX: 0,
  moveY: 0,
} as const;

function measureSingleBounceShardDamage(purchasedNodes: Record<string, number>): number {
  const baseSave = createDefaultSave();
  const configuredSave: SingularitySaveData = {
    ...baseSave,
    purchasedCores: ['EC0', 'EC1'],
    purchasedNodes,
    bestMilestoneIndex: 1,
    selectedMilestoneIndex: 1,
  };
  const simulation = new RunSimulation(configuredSave, 1);
  simulation.phase = 'playing';
  simulation.bodies = [
    {
      ...simulation.bodies[0],
      id: 9001,
      x: 100,
      y: 100,
      vx: 0,
      vy: 0,
      radius: 40,
      collisionScale: 1,
      hp: 100_000,
      maxHp: 100_000,
      affix: '',
      isOrbitalCenter: false,
      isGoldenSystem: false,
      satelliteOf: null,
    },
  ];
  const testShard: ShardEntity = {
    id: 9501,
    x: 100,
    y: 100,
    vx: 10,
    vy: 0,
    damage: 100,
    rangeLeft: 500,
    bouncesLeft: 1,
    splitsRemaining: 0,
    isSplitChild: false,
    splitRatio: 0.35,
    isFromSystemHit: false,
    isFromKillCascade: false,
    regenPct: 0,
    bouncesDone: 0,
    hitIds: new Set<number>(),
  };
  simulation.shards = [testShard];
  simulation.step(0.001, IDLE_SIMULATION_INPUT);
  return simulation.shards[0]?.damage ?? 0;
}

describe('Singularity mechanics, laws, save hardening, and leaderboard score mapping', () => {
  it('retains 70% shard damage per bounce when E1B2 is studied instead of inverting decay', () => {
    const baselineRetainedDamage = measureSingleBounceShardDamage({});
    const upgradedRetainedDamage = measureSingleBounceShardDamage({ E1B2: 1 });

    expect(baselineRetainedDamage).toBeCloseTo(35, 5);
    expect(upgradedRetainedDamage).toBeCloseTo(70, 5);
    expect(upgradedRetainedDamage).toBeGreaterThan(baselineRetainedDamage);
  });

  it('aligns M9_LAWS with Epoch 9 nodes and restricts X24 to its own law chain', () => {
    const lawByFamily = Object.fromEntries(M9_LAWS.map((law) => [law.family, law]));

    expect(lawByFamily.cascade.reasonNodeId).toBe('EC9');
    expect(lawByFamily.cataclysm.reasonNodeId).toBe('E9A1');
    expect(lawByFamily.cataclysm.parameter).toBe('m9_disable_pulsar');
    expect(lawByFamily.gravity_anomaly.reasonNodeId).toBe('E9V0');
    expect(lawByFamily.gravity_anomaly.parameter).toBe('m9_disable_gravity');
    expect(lawByFamily.em_anomaly.reasonNodeId).toBe('E9M1');
    expect(lawByFamily.em_anomaly.parameter).toBe('m9_disable_em');
    expect(lawByFamily.eruption.reasonNodeId).toBe('E9D2');
    expect(lawByFamily.eruption.parameter).toBe('m9_disable_eruption');
    expect(lawByFamily.capture.reasonNodeId).toBe('X24');
    expect(lawByFamily.capture.parameter).toBe('m9_disable_capture');

    const allCoreIds = EPOCH_CORES.map((core) => core.id);
    const statsWithIsolatedX24 = resolveStats({ X24: 1 }, allCoreIds, 9, 0);
    const lawsWithIsolatedX24 = Object.fromEntries(
      getM9LawsStatus(statsWithIsolatedX24, 9).map((status) => [status.family, status]),
    );

    expect(lawsWithIsolatedX24.capture.disabled).toBe(true);
    expect(lawsWithIsolatedX24.capture.reasonNodeId).toBe('X24');
    expect(lawsWithIsolatedX24.gravity_anomaly.disabled).toBe(false);
    expect(lawsWithIsolatedX24.cataclysm.disabled).toBe(false);

    const statsWithIsolatedE9D2 = resolveStats({ E9D2: 1 }, allCoreIds, 9, 0);
    const lawsWithIsolatedE9D2 = Object.fromEntries(
      getM9LawsStatus(statsWithIsolatedE9D2, 9).map((status) => [status.family, status]),
    );

    expect(lawsWithIsolatedE9D2.eruption.disabled).toBe(true);
    expect(lawsWithIsolatedE9D2.capture.disabled).toBe(false);
    expect(lawsWithIsolatedE9D2.em_anomaly.disabled).toBe(false);
  });

  it('resolves U16 multiplicative impact power, stardust, and mass bonuses and raises resonance floor', () => {
    const baselineStats = resolveStats({}, ['EC0'], 0, 0);
    const upgradedStats = resolveStats({ U16: 1 }, ['EC0'], 0, 0);

    expect(upgradedStats.impactPower).toBeCloseTo(baselineStats.impactPower * 1.15, 5);
    expect(upgradedStats.stardustGainMult).toBeCloseTo(baselineStats.stardustGainMult + 0.15, 5);
    expect(upgradedStats.massGainMultiplier).toBeCloseTo(baselineStats.massGainMultiplier * 1.15, 5);
    expect(computeEpochResonanceMultiplier({}, 5)).toBeCloseTo(0.64, 5);
  });

  it('hardens sanitizeSave against NaN, Infinity, unknown IDs, and over-max node ranks', () => {
    const sanitized = sanitizeSave({
      stardust: Number.NaN,
      gold: Number.POSITIVE_INFINITY,
      diamond: -42,
      goldFraction: Number.NaN,
      diamondFraction: Number.POSITIVE_INFINITY,
      bestScore: Number.POSITIVE_INFINITY,
      bestRunMass: Number.NaN,
      totalRuns: Number.NEGATIVE_INFINITY,
      prevFinalMass: Number.POSITIVE_INFINITY,
      purchasedCores: ['EC0', 'EC2', 'CORRUPTED_CORE', '' as string],
      purchasedNodes: {
        E1B2: 99,
        E3K3: 50,
        E2B2: Number.NaN,
        U16: Number.POSITIVE_INFINITY,
        X12: 0,
        NON_EXISTENT_NODE: 3,
      },
    });

    expect(sanitized.stardust).toBe(0);
    expect(sanitized.gold).toBe(0);
    expect(sanitized.diamond).toBe(0);
    expect(sanitized.goldFraction).toBe(0);
    expect(sanitized.diamondFraction).toBe(0);
    expect(sanitized.bestScore).toBe(0);
    expect(sanitized.bestRunMass).toBe(0);
    expect(sanitized.totalRuns).toBe(0);
    expect(sanitized.prevFinalMass).toBe(0);

    expect(sanitized.purchasedCores).toEqual(['EC0', 'EC2', 'EC1']);
    expect(sanitized.purchasedNodes).toEqual({
      E1B2: CONSTELLATION_NODE_BY_ID.E1B2.maxRank,
      E3K3: CONSTELLATION_NODE_BY_ID.E3K3.maxRank,
    });
  });

  it('maps >1B peak mass monotonically within signed INT32 bounds for leaderboard submission', () => {
    const massCheckpoints = [
      0,
      500_000,
      999_999_999,
      1_000_000_000,
      1_000_000_080,
      2_500_000_000,
      18_000_000_000,
      85_000_000_000,
    ];
    const mappedScores = massCheckpoints.map((massValue) => computeLeaderboardScore(massValue));

    for (let index = 1; index < mappedScores.length; index++) {
      expect(mappedScores[index]).toBeGreaterThan(mappedScores[index - 1]);
      expect(mappedScores[index]).toBeLessThanOrEqual(2_147_483_647);
    }

    expect(computeLeaderboardScore(Number.NaN)).toBe(0);
    expect(computeLeaderboardScore(-500)).toBe(0);
    expect(computeLeaderboardScore(500_000_000_000)).toBe(2_147_483_647);

    let capturedSummary: RunSummarySnapshot | null = null;
    const simulation = new RunSimulation(createDefaultSave(), 0, {
      onFinish: (summary) => {
        capturedSummary = summary;
      },
    });
    simulation.phase = 'playing';
    simulation.peakMass = 1_000_008_000;
    simulation.mass = 1_000_008_000;
    simulation.fragments = [];
    simulation.timeLeft = 0.001;
    simulation.step(0.01, IDLE_SIMULATION_INPUT);

    expect(capturedSummary).not.toBeNull();
    expect(capturedSummary!.totalScore).toBe(1_000_000_100);
  });
});
