import {
  BRIDGE_MIN_SIDE_PURCHASES,
  CONSTELLATION_NODES,
  CONSTELLATION_NODE_BY_ID,
  CRIT_DAMAGE_BY_EPOCH,
  EPOCH_CORES,
  EPOCHS,
  EPOCH_TARGET_BY_EPOCH,
  LATE_FIELD_DIAMETERS,
  LATE_FIELD_MIX,
  LATE_PAST1_SIZE_SCALES,
  LATE_PAST2_SIZE_SCALES,
  LATE_SIZE_SCALES,
  MILESTONES,
  RELATIVE_SCALE,
  SIZE_MULT_DEBUT,
  SIZE_MULT_GAP,
  SIZE_VALUE_MULT_DEBUT,
  SIZE_VALUE_MULT_GAP,
  SPAWN_BUDGET,
  TUNING,
} from './balanceData';
import type {
  ConstellationEffect,
  ConstellationNode,
  EpochTargetType,
  M9LawStatus,
  RelativeScaleRule,
  ResolvedStats,
  SingularitySaveData,
  SizeRule,
} from './types';

export const STAT_KEYS = [
  'secondary_damage_add',
  'max_speed_add',
  'accel_add',
  'turn_response_add',
  'speed_retention_add',
  'absorb_radius_add',
  'pull_strength_add',
  'mass_gain_add',
  'stardust_gain_add',
  'base_time_add',
  'chain_stardust_per_count_add',
  'chain_stardust_cap_add',
  'chain_impact_per_count_add',
  'chain_impact_cap_add',
  'target_cap_add',
  'chain_window_add',
  'horizon_radius_add',
  'impact_power_add',
  'impact_power_mult_add',
  'crit_chance_add',
  'size_cap_add',
] as const;

const STAT_KEY_SET = new Set<string>(STAT_KEYS);

export const M9_LAWS: ReadonlyArray<{
  id: string;
  label: string;
  family: string;
  parameter: string;
  impliedBy?: string;
  reasonNodeId: string;
}> = [
  {
    id: 'law_cascade',
    label: 'Закон сохранения импульса (Осколки)',
    family: 'cascade',
    parameter: '',
    reasonNodeId: 'EC9',
  },
  {
    id: 'law_em',
    label: 'Уравнения Максвелла (Электродуги)',
    family: 'em_anomaly',
    parameter: 'm9_disable_em',
    impliedBy: 'm9_disable_capture',
    reasonNodeId: 'E9M1',
  },
  {
    id: 'law_gravity',
    label: 'Гравитационное излучение (Гравиволны)',
    family: 'gravity_anomaly',
    parameter: 'm9_disable_gravity',
    impliedBy: 'm9_disable_em',
    reasonNodeId: 'E9V0',
  },
  {
    id: 'law_capture',
    label: 'Законы Кеплера (Орбитальный захват)',
    family: 'capture',
    parameter: 'm9_disable_capture',
    reasonNodeId: 'X24',
  },
  {
    id: 'law_eruption',
    label: 'Магнитное пересоединение (Звёздные выбросы)',
    family: 'eruption',
    parameter: 'm9_disable_eruption',
    impliedBy: 'm9_disable_capture',
    reasonNodeId: 'E9D2',
  },
  {
    id: 'law_cataclysm',
    label: 'Предел Чандрасекара (Пульсары)',
    family: 'cataclysm',
    parameter: 'm9_disable_pulsar',
    impliedBy: 'm9_disable_gravity',
    reasonNodeId: 'E9A1',
  },
];

export const ERUPTION_CONSTANTS = {
  reach: 560,
  jetLifetime: 0.55,
  jetFrontFraction: 0.5,
  jetFrontSpeed: 560 / (0.55 * 0.5),
  baseChance: 0.2,
  baseAngleDeg: 60,
  secondDelay: 0.4,
  goldDamageBuffSec: 10,
  diamondDamageBuffSec: 20,
  radZoneRadius: 95,
  radZoneSec: 2.4,
  radZoneTick: 0.35,
  radZoneCap: 12,
  baseDamage: 30,
  radiationBaseDamage: 31,
} as const;

export const PULSAR_CONSTANTS = {
  normalHpFraction: 1.0,
  futureHpFraction: 1.0,
  shardDamage: 110,
  duration: 4.5,
  interval: 0.36,
  reach: 1040,
  frontSpeed: 560 / (0.55 * 0.5),
} as const;

export const GAMMA_BURST_CONSTANTS = {
  warningSec: 1.35,
  emissionStart: 0.15,
  emissionSec: 2.0,
  particleLife: 3.5,
  captureLightSec: 0.24,
  speed: 1250,
  halfWidth: 72,
  lossRate: 0.2,
  slowFraction: 0.8,
  recoverySec: 5.0,
} as const;

export const RARE_BODY_CONSTANTS = {
  goldChance: 0.05,
  diamondChance: 0.025,
  diamondGapMin: 28,
  diamondGapMax: 48,
} as const;

export const SHARD_CONSTANTS = {
  baseDamage: 4,
  speed: 480,
  range: 520,
  baseDecay: 0.35,
  maxActive: 48,
} as const;

export const ARC_CONSTANTS = {
  baseDamage: 17,
  baseRange: 520,
  baseTargets: 2,
  baseHops: 2,
  decay: 0.7,
} as const;

export const GRAVITY_WAVE_CONSTANTS = {
  baseDamage: 25,
  baseRadius: 250,
  openingBoostSec: 20,
  secondaryBaseCap: 1,
  secondaryChanceDecay: 0.1,
} as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function formatBigNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs < 1000) {
    if (abs === 0) return '0';
    if (abs < 10) {
      const rounded = Math.round(abs * 10) / 10;
      return `${sign}${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1).replace('.', ',')}`;
    }
    return `${sign}${Math.round(abs).toLocaleString('ru-RU')}`;
  }
  const units: ReadonlyArray<[number, string]> = [
    [1e15, 'квдр'],
    [1e12, 'трлн'],
    [1e9, 'млрд'],
    [1e6, 'млн'],
    [1e3, 'тыс.'],
  ];
  for (const [threshold, suffix] of units) {
    if (abs >= threshold) {
      const scaled = abs / threshold;
      const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      const str = scaled.toFixed(digits).replace(/\.?0+$/, '').replace('.', ',');
      return `${sign}${str} ${suffix}`;
    }
  }
  return `${sign}${Math.round(abs).toLocaleString('ru-RU')}`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, seconds);
  if (safe < 60) {
    return `${safe.toFixed(1).replace('.', ',')} с`;
  }
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getLitIndex(purchasedCores: string[]): number {
  let maxEpoch = 0;
  const set = new Set(purchasedCores);
  for (const core of EPOCH_CORES) {
    if (set.has(core.id) && core.epoch > maxEpoch) {
      maxEpoch = core.epoch;
    }
  }
  return maxEpoch;
}

export function isCoreLit(epoch: number, litIndex: number): boolean {
  return epoch <= litIndex;
}

export function purchasedCountInEpoch(
  purchasedNodes: Record<string, number>,
  epoch: number,
): number {
  let count = 0;
  for (const node of CONSTELLATION_NODES) {
    if ((purchasedNodes[node.id] ?? 0) <= 0) continue;
    if (node.bridgeEpochs) {
      if (node.bridgeEpochs[0] === epoch || node.bridgeEpochs[1] === epoch) {
        count += 1;
      }
    } else if (node.epoch === epoch) {
      count += 1;
    }
  }
  return count;
}

export interface CanBuyResult {
  ok: boolean;
  reason?:
    | 'max_rank'
    | 'preview'
    | 'bridge_side'
    | 'prereq_mechanic'
    | 'prereq'
    | 'cost'
    | 'gold_cost'
    | 'diamond_cost';
  reasonText?: string;
  cost: number;
  goldCost: number;
  diamondCost: number;
}

export function canBuyNode(
  node: ConstellationNode,
  save: Pick<SingularitySaveData, 'purchasedNodes' | 'purchasedCores' | 'stardust' | 'gold' | 'diamond'>,
): CanBuyResult {
  const rank = save.purchasedNodes[node.id] ?? 0;
  const litIndex = getLitIndex(save.purchasedCores);

  if (rank >= node.maxRank) {
    return {
      ok: false,
      reason: 'max_rank',
      reasonText: 'Максимальный ранг достигнут',
      cost: node.cost,
      goldCost: node.goldCost,
      diamondCost: node.diamondCost,
    };
  }

  if (node.epoch > litIndex) {
    return {
      ok: false,
      reason: 'preview',
      reasonText: `Откроется в эпохе E${node.epoch}`,
      cost: node.cost,
      goldCost: node.goldCost,
      diamondCost: node.diamondCost,
    };
  }

  if (node.bridgeEpochs) {
    const [a, b] = node.bridgeEpochs;
    if (!isCoreLit(a, litIndex) || !isCoreLit(b, litIndex)) {
      return {
        ok: false,
        reason: 'preview',
        reasonText: `Нужны открытые эпохи E${a} и E${b}`,
        cost: node.cost,
        goldCost: node.goldCost,
        diamondCost: node.diamondCost,
      };
    }

    const sideA = purchasedCountInEpoch(save.purchasedNodes, a);
    const sideB = purchasedCountInEpoch(save.purchasedNodes, b);

    if (node.requiresPurchasedPerEpoch !== null) {
      if (Math.min(sideA, sideB) < node.requiresPurchasedPerEpoch) {
        return {
          ok: false,
          reason: 'bridge_side',
          reasonText: `Нужно по ${node.requiresPurchasedPerEpoch} узла в E${a} (${sideA}) и E${b} (${sideB})`,
          cost: node.cost,
          goldCost: node.goldCost,
          diamondCost: node.diamondCost,
        };
      }
    } else {
      const needEither = node.requiresPurchasedInEitherEpoch ?? BRIDGE_MIN_SIDE_PURCHASES;
      if (Math.max(sideA, sideB) < needEither) {
        return {
          ok: false,
          reason: 'bridge_side',
          reasonText: `Нужно хотя бы ${needEither} узла в E${a} или E${b}`,
          cost: node.cost,
          goldCost: node.goldCost,
          diamondCost: node.diamondCost,
        };
      }
    }
  }

  for (const rid of node.requiresPurchased) {
    if ((save.purchasedNodes[rid] ?? 0) <= 0) {
      const reqNode = CONSTELLATION_NODE_BY_ID[rid];
      return {
        ok: false,
        reason: 'prereq_mechanic',
        reasonText: `Требуется узел «${reqNode?.displayName ?? rid}»`,
        cost: node.cost,
        goldCost: node.goldCost,
        diamondCost: node.diamondCost,
      };
    }
  }

  let satisfied = 0;
  for (const req of node.requiresAny) {
    if (req.startsWith('EC')) {
      const coreEpoch = Number.parseInt(req.slice(2), 10);
      if (isCoreLit(coreEpoch, litIndex)) satisfied += 1;
    } else if ((save.purchasedNodes[req] ?? 0) > 0) {
      satisfied += 1;
    }
  }

  if (satisfied < node.requiresAnyCount) {
    return {
      ok: false,
      reason: 'prereq',
      reasonText: `Требуется изучить соседний узел (${satisfied}/${node.requiresAnyCount})`,
      cost: node.cost,
      goldCost: node.goldCost,
      diamondCost: node.diamondCost,
    };
  }

  if (save.stardust < node.cost) {
    return {
      ok: false,
      reason: 'cost',
      reasonText: `Не хватает ${formatBigNumber(node.cost - save.stardust)} звёздной пыли`,
      cost: node.cost,
      goldCost: node.goldCost,
      diamondCost: node.diamondCost,
    };
  }

  if (save.gold < node.goldCost) {
    return {
      ok: false,
      reason: 'gold_cost',
      reasonText: `Не хватает ${node.goldCost - save.gold} золота`,
      cost: node.cost,
      goldCost: node.goldCost,
      diamondCost: node.diamondCost,
    };
  }

  if (save.diamond < node.diamondCost) {
    return {
      ok: false,
      reason: 'diamond_cost',
      reasonText: `Не хватает ${node.diamondCost - save.diamond} алмазов`,
      cost: node.cost,
      goldCost: node.goldCost,
      diamondCost: node.diamondCost,
    };
  }

  return {
    ok: true,
    cost: node.cost,
    goldCost: node.goldCost,
    diamondCost: node.diamondCost,
  };
}

export function recommendNodes(
  save: Pick<SingularitySaveData, 'purchasedNodes' | 'purchasedCores' | 'stardust' | 'gold' | 'diamond'>,
  count = 3,
): ConstellationNode[] {
  const affordable = CONSTELLATION_NODES.filter(
    (n) => canBuyNode(n, save).ok,
  );
  affordable.sort((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    return a.epoch - b.epoch;
  });
  return affordable.slice(0, count);
}

const cachedSizeRules = buildSizeRules();

function buildSizeRules(): Record<number, SizeRule> {
  const budgets: Record<number, number> = {};
  for (const node of CONSTELLATION_NODES) {
    const maxRank = Math.max(1, node.maxRank);
    for (const effect of node.effects) {
      if (effect.type === 'stat' && effect.key === 'size_cap_add') {
        const val = (effect.value ?? 0) * (effect.perRank === false ? 1 : maxRank);
        budgets[node.epoch] = (budgets[node.epoch] ?? 0) + val;
      }
    }
  }
  const epochs = Object.keys(budgets)
    .map((k) => Number.parseInt(k, 10))
    .sort((a, b) => a - b);

  const rules: Record<number, SizeRule> = {};
  let offset = 0;
  for (const epoch of epochs) {
    const budget = budgets[epoch];
    rules[epoch] = {
      offset,
      maxAdd: Math.min(Math.floor(budget), 2),
    };
    offset += budget;
  }
  return rules;
}

export function resolveStats(
  purchasedNodes: Record<string, number>,
  purchasedCores: string[],
  milestoneIndex: number,
  prevFinalMass: number,
): ResolvedStats {
  const litIndex = getLitIndex(purchasedCores);
  const adds: Record<string, number> = {};
  const families: Record<string, Record<string, number>> = {};
  const coreGrants: Record<string, number> = {};
  const unlockedEvents: string[] = [];
  const unlockedAffixes: string[] = [];
  let coreTimeAdd = 0;

  const pushUnique = (arr: string[], val?: string) => {
    if (val && !arr.includes(val)) arr.push(val);
  };

  const applyEffects = (effects: ConstellationEffect[], rank: number) => {
    for (const e of effects) {
      const mult = e.perRank === false ? 1 : rank;
      const val = (e.value ?? 0) * mult;
      if (e.type === 'stat' && e.key) {
        adds[e.key] = (adds[e.key] ?? 0) + val;
      } else if (e.type === 'param' && e.family && e.key) {
        if (!families[e.family]) families[e.family] = {};
        families[e.family][e.key] = (families[e.family][e.key] ?? 0) + val;
      } else if (e.type === 'unlock_event') {
        pushUnique(unlockedEvents, e.id ?? e.key);
      } else if (e.type === 'unlock_affix') {
        pushUnique(unlockedAffixes, e.id ?? e.key);
      } else if (e.type === 'grant') {
        const gk = e.key ?? e.id ?? '';
        if (gk) coreGrants[gk] = e.value ?? 1;
      }
    }
  };

  for (const core of EPOCH_CORES) {
    if (core.epoch > litIndex) continue;
    applyEffects(core.effects, 1);
    for (const [gk, gv] of Object.entries(core.grants)) {
      if (gk === 'unlock_event') {
        pushUnique(unlockedEvents, String(gv));
      } else if (gk === 'unlock_affix' || gk === 'unlock_affix2') {
        pushUnique(unlockedAffixes, String(gv));
      } else if (gk === 'base_time_add') {
        coreTimeAdd += gv;
      } else if (STAT_KEY_SET.has(gk)) {
        adds[gk] = (adds[gk] ?? 0) + gv;
      } else {
        coreGrants[gk] = gv;
      }
    }
  }

  if (litIndex >= 2 && !unlockedEvents.includes('comet')) {
    unlockedEvents.push('comet');
  }

  for (const [id, rawRank] of Object.entries(purchasedNodes)) {
    const rank = Math.floor(rawRank);
    if (rank <= 0) continue;
    const node = CONSTELLATION_NODE_BY_ID[id];
    if (!node) continue;
    const clampedRank = Math.min(rank, Math.max(1, node.maxRank));
    applyEffects(node.effects, clampedRank);
  }

  const mIdx = clamp(milestoneIndex, 0, MILESTONES.length - 1);
  const milestone = MILESTONES[mIdx];
  const prevThreshold = mIdx > 0 ? MILESTONES[mIdx - 1].growthThresholds[MILESTONES[mIdx - 1].growthThresholds.length - 1] : 0;

  const goldRewardAdd = families.gold_diamond?.gold_reward_add ?? 0;
  const diamondRewardAdd = families.gold_diamond?.diamond_reward_add ?? 0;

  const startMass = Math.max(
    TUNING.player.startMassBase,
    Math.max(prevFinalMass, prevThreshold * 0.25) * TUNING.player.startMassRatioOfPrevFinal,
  );

  return {
    litIndex,
    coreTimeAdd,
    adds,
    families,
    coreGrants,
    unlockedEvents,
    unlockedAffixes,
    startMass,
    impactPower:
      (TUNING.impact.baseImpactPower + (adds.impact_power_add ?? 0)) *
      (1 + (adds.impact_power_mult_add ?? 0)),
    secondaryDamageMult: 1 + (adds.secondary_damage_add ?? 0),
    maxSpeed: TUNING.player.baseMaxSpeed * (1 + (adds.max_speed_add ?? 0)),
    acceleration: TUNING.player.baseAcceleration * (1 + (adds.accel_add ?? 0)),
    turnAssist: TUNING.player.baseTurnAssist * (1 + (adds.turn_response_add ?? 0)),
    collisionSpeedRetention: clamp(
      TUNING.impact.baseCollisionSlowdown + (adds.speed_retention_add ?? 0),
      0.1,
      0.96,
    ),
    criticalChance: clamp(adds.crit_chance_add ?? 0, 0, 0.25),
    criticalDamageMult: CRIT_DAMAGE_BY_EPOCH[mIdx] ?? 2,
    fragmentGravityRadius: TUNING.fragment.baseGravityRadius * (1 + (adds.absorb_radius_add ?? 0)),
    fragmentGravityStrength: TUNING.fragment.baseGravityStrength * (1 + (adds.pull_strength_add ?? 0)),
    absorbRadiusMult: 1 + (adds.absorb_radius_add ?? 0),
    horizonRadiusMult: 1 + (adds.horizon_radius_add ?? 0),
    massGainMultiplier: TUNING.player.massGainMultiplier * (1 + (adds.mass_gain_add ?? 0)),
    stardustGainMult: 1 + (adds.stardust_gain_add ?? 0),
    chainStardustPerCount: adds.chain_stardust_per_count_add ?? 0,
    chainStardustCap: adds.chain_stardust_cap_add ?? 0,
    chainImpactPerCount: adds.chain_impact_per_count_add ?? 0,
    chainImpactCap: adds.chain_impact_cap_add ?? 0,
    chainWindow: 3.0 + (adds.chain_window_add ?? 0),
    comboCap: TUNING.economy.comboCap,
    baseTimeTotal:
      milestone.baseDurationSec +
      coreTimeAdd +
      Math.min(TUNING.limits.maxBaseTimeTotal, adds.base_time_add ?? 0),
    targetCapMult: 1 + (adds.target_cap_add ?? 0),
    goldRewardMult: 1 + goldRewardAdd,
    diamondRewardMult: 4 * (1 + diamondRewardAdd),
    sizeRules: cachedSizeRules,
  };
}

export function getFamParam(
  stats: ResolvedStats,
  family: string,
  key: string,
  fallback = 0,
): number {
  return stats.families[family]?.[key] ?? fallback;
}

export function sizeCapForEpoch(stats: ResolvedStats, epoch: number): number {
  const rule = stats.sizeRules[epoch];
  if (!rule) return 1;
  const available = Math.floor((stats.adds.size_cap_add ?? 0) - rule.offset + 1e-6);
  return 1 + clamp(available, 0, rule.maxAdd);
}

export function getM9LawsStatus(
  stats: ResolvedStats,
  epochIndex: number,
): M9LawStatus[] {
  const isE9 = epochIndex >= 9;
  const misc = stats.families.misc ?? {};
  return M9_LAWS.map((law) => {
    let disabled = false;
    if (isE9) {
      if (!law.parameter) {
        disabled = true;
      } else if ((misc[law.parameter] ?? 0) > 0) {
        disabled = true;
      } else if (law.impliedBy) {
        if ((misc[law.impliedBy] ?? 0) > 0) {
          disabled = true;
        }
        if (law.family === 'cataclysm' && ((misc.m9_disable_em ?? 0) > 0 || (misc.m9_disable_gravity ?? 0) > 0)) {
          disabled = true;
        }
      }
    }
    return {
      id: law.id,
      label: law.label,
      family: law.family,
      disabled,
      reasonNodeId: law.reasonNodeId,
    };
  });
}

export function isM9FamilyDisabled(
  stats: ResolvedStats,
  epochIndex: number,
  family: string,
): boolean {
  if (epochIndex < 9) return false;
  const laws = getM9LawsStatus(stats, epochIndex);
  const match = laws.find((l) => l.family === family);
  return match ? match.disabled : false;
}

export function countsAsLowerTier(
  nativeEpoch: number,
  stageIndex: number,
  isStreamMember: boolean,
): boolean {
  return isStreamMember || nativeEpoch < stageIndex;
}

export function speedTier(speedFrac: number, lower: boolean): number {
  if (speedFrac >= 0.5) return 1.0;
  return lower ? 0.5 : 0.0;
}

export function impactDamage(
  impactPower: number,
  damageMult: number,
  speedFrac: number,
  lower: boolean,
): number {
  return impactPower * damageMult * speedTier(speedFrac, lower);
}

export function computeRecoilRatio(targetPhysMass: number, playerPhysMass: number): number {
  const denom = Math.max(0.0001, playerPhysMass + targetPhysMass);
  return clamp(
    targetPhysMass / denom,
    TUNING.impact.recoilRatioMin,
    TUNING.impact.recoilRatioMax,
  );
}

export function computePostImpactSpeed(
  preSpeed: number,
  rRatio: number,
  retention: number,
  stabilityMult = 1,
): number {
  const slow = clamp(lerp(0.95, retention, rRatio) * stabilityMult, 0.08, 0.98);
  return preSpeed * slow;
}

export function playerVisualRadius(
  epochIndex: number,
  peakMass: number,
  prevThreshold: number,
  nextThreshold: number,
): number {
  const denom = Math.max(1, nextThreshold - prevThreshold);
  const localProgress = clamp((peakMass - prevThreshold) / denom, 0, 1);
  const globalT = clamp((epochIndex + localProgress) / 10, 0, 1);
  return lerp(30, 86, globalT);
}

export function relativeScaleFor(nativeEpoch: number, currentEpoch: number): RelativeScaleRule {
  const delta = nativeEpoch - currentEpoch;
  if (delta >= 2) return RELATIVE_SCALE.future2;
  if (delta === 1) return RELATIVE_SCALE.future1;
  if (delta === 0) return RELATIVE_SCALE.current;
  if (delta === -1) return RELATIVE_SCALE.past1;
  if (delta === -2) return RELATIVE_SCALE.past2;
  if (delta === -3) return RELATIVE_SCALE.past3;
  return RELATIVE_SCALE.past4Plus;
}

export const STAGE_MASS_SCALE = [
  1.55, 1.22, 0.86, 0.78, 0.62, 1.15, 1.55, 1.48, 2.45, 2.95,
] as const;

export const STAGE_STARDUST_SCALE = [
  1.1, 0.78, 0.78, 0.48, 0.44, 0.48, 0.85, 0.9, 1.25, 1.35,
] as const;

export function computeStageMassScale(milestoneIndex: number): number {
  return STAGE_MASS_SCALE[clamp(Math.floor(milestoneIndex), 0, STAGE_MASS_SCALE.length - 1)] ?? 1;
}

export function computeStageStardustScale(milestoneIndex: number): number {
  return (
    STAGE_STARDUST_SCALE[clamp(Math.floor(milestoneIndex), 0, STAGE_STARDUST_SCALE.length - 1)] ?? 1
  );
}

export function computeGrowthMomentumMultiplier(growthIndex: number): number {
  return 1 + Math.max(0, growthIndex) * 0.14;
}

export function computeEpochNodeMasteryRatio(
  purchasedNodes: Record<string, number>,
  epoch: number,
): number {
  let purchasedRanks = 0;
  let totalRanks = 0;
  for (const node of CONSTELLATION_NODES) {
    if (node.epoch !== epoch) continue;
    const maxRank = Math.max(1, node.maxRank);
    totalRanks += maxRank;
    purchasedRanks += Math.min(maxRank, Math.max(0, Math.floor(purchasedNodes[node.id] ?? 0)));
  }
  if (totalRanks <= 0) return 0;
  return clamp(purchasedRanks / totalRanks, 0, 1);
}

export function computeEpochResonanceMultiplier(
  purchasedNodes: Record<string, number>,
  epoch: number,
): number {
  const mastery = computeEpochNodeMasteryRatio(purchasedNodes, epoch);
  if (epoch === 0) {
    return 0.85 + 0.35 * mastery;
  }
  return 0.64 + 1.44 * Math.pow(mastery, 1.35);
}

export function computeTargetValues(
  targetType: EpochTargetType,
  sizeTier: number,
  isFutureProjection: boolean,
): { hp: number; massValue: number; stardustValue: number; physMass: number } {
  const s = clamp(sizeTier, 1, 3);
  const epoch = clamp(targetType.epoch, 0, 9);
  const kind = EPOCHS[epoch]?.kind ?? 'D';
  const hpSizeRatio = kind === 'D' ? SIZE_MULT_DEBUT[s - 1] : SIZE_MULT_GAP[s - 1];
  const valueSizeRatio = kind === 'D' ? SIZE_VALUE_MULT_DEBUT[s - 1] : SIZE_VALUE_MULT_GAP[s - 1];
  const hp = targetType.hp * hpSizeRatio * (isFutureProjection ? TUNING.world.futurePreviewHpMult : 1);
  const massValue = targetType.massValue * valueSizeRatio;
  const stardustValue = targetType.stardustValue * valueSizeRatio;
  const physMass = Math.pow(3, epoch) * hpSizeRatio;
  return { hp, massValue, stardustValue, physMass };
}

export function sizeScaleForTarget(
  fieldEpoch: number,
  targetEpoch: number,
  sizeTier: number,
  visualScale: number,
): number {
  const s = clamp(sizeTier, 1, 3);
  const diams = LATE_FIELD_DIAMETERS[fieldEpoch]?.[targetEpoch];
  if (diams) {
    const baseRadius = EPOCH_TARGET_BY_EPOCH[targetEpoch]?.baseRadius ?? 30;
    const desiredRadius = diams[s - 1] * 0.5;
    return desiredRadius / Math.max(1, baseRadius * visualScale);
  }
  if (fieldEpoch >= 6) {
    const delta = targetEpoch - fieldEpoch;
    if (delta === 0) return LATE_SIZE_SCALES[s - 1] ?? 1;
    if (delta === -1) return LATE_PAST1_SIZE_SCALES[s - 1] ?? 0.72;
    return LATE_PAST2_SIZE_SCALES[s - 1] ?? 0.46;
  }
  return 1 + (s - 1) * 0.25;
}

export function buildFieldEpochPool(fieldEpoch: number, count: number): number[] {
  const mix = LATE_FIELD_MIX[fieldEpoch];
  if (mix) {
    const weights = Object.entries(mix).map(([k, w]) => ({
      epoch: Number.parseInt(k, 10),
      weight: w,
    }));
    const raw = weights.map((w) => ({
      epoch: w.epoch,
      exact: w.weight * count,
      base: Math.floor(w.weight * count),
    }));
    let assigned = raw.reduce((acc, r) => acc + r.base, 0);
    const remainders = [...raw].sort((a, b) => (b.exact - b.base) - (a.exact - a.base));
    let idx = 0;
    while (assigned < count && remainders.length > 0) {
      remainders[idx % remainders.length].base += 1;
      assigned += 1;
      idx += 1;
    }
    const list: number[] = [];
    for (const r of raw) {
      for (let i = 0; i < r.base; i++) list.push(r.epoch);
    }
    return list;
  }

  const past1Count = fieldEpoch >= 1 ? Math.round(count * SPAWN_BUDGET.past1) : 0;
  const past2Count = fieldEpoch >= 2 ? Math.round(count * SPAWN_BUDGET.past2) : 0;
  const curCount = Math.max(1, count - past1Count - past2Count);
  const list: number[] = [];
  for (let i = 0; i < curCount; i++) list.push(fieldEpoch);
  for (let i = 0; i < past1Count; i++) list.push(fieldEpoch - 1);
  for (let i = 0; i < past2Count; i++) list.push(fieldEpoch - 2);
  return list.slice(0, count);
}

export function computeChainMultiplier(chainCount: number, capBonus = 0): number {
  const { perKill, maxCount, baseCap, extPerDouble, extCap } = TUNING.chain;
  if (chainCount <= 0) return 1;
  const effectiveLinear = Math.min(chainCount, maxCount);
  const linear = 1 + effectiveLinear * perKill;
  let mult = Math.min(linear, baseCap + capBonus);
  if (chainCount > maxCount) {
    const doubles = Math.floor((chainCount - maxCount) / maxCount) + 1;
    mult = Math.min(baseCap + capBonus + doubles * extPerDouble, extCap + capBonus);
  }
  return mult;
}

export function computeEarnedStardust(
  raw: number,
  treeMult: number,
  comboMult: number,
  baseRaw: number,
): number {
  const val = (Math.max(raw, 0) + Math.max(baseRaw, 0) * Math.max(0, treeMult - 1)) * comboMult;
  return Math.floor(val + 1e-6);
}

export function creditCurrency(
  raw: number,
  carriedFraction: number,
  epochMult: number,
): { earned: number; nextFraction: number } {
  const total = Math.max(0, raw) * epochMult + carriedFraction;
  const nearest = Math.round(total);
  const cleaned = Math.abs(total - nearest) <= Math.max(1, Math.abs(total)) * 1e-12 ? nearest : total;
  const earned = Math.floor(cleaned);
  return {
    earned,
    nextFraction: Math.max(0, cleaned - earned),
  };
}

export function dropParticleCount(
  nativeEpoch: number,
  sizeTier: number,
  isFutureProjection: boolean,
): number {
  if (isFutureProjection) return 12;
  return 3 + Math.floor(nativeEpoch / 3) + Math.max(sizeTier - 1, 0);
}

export function computeLeaderboardScore(peakMass: number): number {
  if (!Number.isFinite(peakMass) || peakMass <= 0) return 0;
  if (peakMass <= 1_000_000_000) {
    return Math.max(0, Math.floor(peakMass));
  }
  return Math.min(
    2_147_483_647,
    1_000_000_000 + Math.floor((peakMass - 1_000_000_000) / 80),
  );
}

export function computePulsarParams(stats: ResolvedStats) {
  const durationAdd = getFamParam(stats, 'cataclysm', 'duration_add', 0);
  const reachAdd = getFamParam(stats, 'cataclysm', 'jet_reach_add', 0);
  const fireRateAdd = getFamParam(stats, 'cataclysm', 'fire_rate_add', 0);
  const jetCountAdd = getFamParam(stats, 'cataclysm', 'jet_count_add', 0);
  return {
    duration: clamp(PULSAR_CONSTANTS.duration + durationAdd, 2.0, 8.0),
    reach: PULSAR_CONSTANTS.reach * (1 + reachAdd),
    interval: Math.max(0.16, PULSAR_CONSTANTS.interval / Math.max(1 + fireRateAdd, 0.01)),
    beams: clamp(Math.round(2 + jetCountAdd), 2, 5),
    frontSpeed: PULSAR_CONSTANTS.frontSpeed,
    shardDamage: PULSAR_CONSTANTS.shardDamage,
  };
}
