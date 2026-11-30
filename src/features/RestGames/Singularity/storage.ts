import { CONSTELLATION_NODE_BY_ID, EPOCHS, EPOCH_CORES, MILESTONES } from './balanceData';
import {
  RARE_BODY_CONSTANTS,
  canBuyNode,
  clamp,
  getLitIndex,
  resolveStats,
} from './formulas';
import type {
  RunSummarySnapshot,
  SingularitySaveData,
  SingularitySettings,
} from './types';

export const SINGULARITY_SAVE_VERSION = 2;

export type SingularityAccountKey = string | number | null | undefined;

function normalizeAccountSuffix(accountKey?: SingularityAccountKey): string {
  if (typeof accountKey === 'number' && Number.isFinite(accountKey)) {
    return String(accountKey);
  }
  if (typeof accountKey === 'string') {
    const trimmed = accountKey.trim();
    if (trimmed.length > 0) return trimmed;
  }
  return 'guest';
}

export function getSaveStorageKey(accountKey?: SingularityAccountKey): string {
  return `pulse:singularity:save:v${SINGULARITY_SAVE_VERSION}:${normalizeAccountSuffix(accountKey)}`;
}

export function createDefaultSettings(): SingularitySettings {
  return {
    soundEnabled: true,
    screenShake: true,
    reducedEffects: false,
    showDamageNumbers: true,
    darkArenaBackdrop: false,
    pointerControl: 'follow',
  };
}

export function createDefaultSave(): SingularitySaveData {
  return {
    version: SINGULARITY_SAVE_VERSION,
    stardust: 0,
    gold: 0,
    diamond: 0,
    goldFraction: 0,
    diamondFraction: 0,
    purchasedCores: ['EC0'],
    purchasedNodes: {},
    bestMilestoneIndex: 0,
    selectedMilestoneIndex: 0,
    completedMilestones: [],
    bestScore: 0,
    bestRunMass: 0,
    totalRuns: 0,
    runsAtCurrentMilestone: 0,
    prevFinalMass: 0,
    diamondSpawnState: {
      remaining:
        RARE_BODY_CONSTANTS.diamondGapMin +
        Math.floor(Math.random() * (RARE_BODY_CONSTANTS.diamondGapMax - RARE_BODY_CONSTANTS.diamondGapMin + 1)),
      debt: 0,
    },
    postBreakthroughBonusRuns: 0,
    hasCompletedOnboarding: false,
    settings: createDefaultSettings(),
  };
}

export function sanitizeSave(raw: Partial<SingularitySaveData> | null | undefined): SingularitySaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;

  const purchasedCores = Array.isArray(raw.purchasedCores)
    ? Array.from(new Set(['EC0', ...raw.purchasedCores.filter((id) => typeof id === 'string')]))
    : ['EC0'];

  const completedMilestones = Array.isArray(raw.completedMilestones)
    ? Array.from(
      new Set(
        raw.completedMilestones
          .map((m) => Math.floor(Number(m)))
          .filter((m) => Number.isFinite(m) && m >= 0 && m < MILESTONES.length),
      ),
    )
    : [];

  const maxLit = Math.max(
    getLitIndex(purchasedCores),
    ...completedMilestones.map((m) => Math.min(EPOCHS.length - 1, m + 1)),
    0,
  );
  const syncedCores = EPOCH_CORES.filter((c) => c.epoch <= maxLit).map((c) => c.id);

  const bestMilestoneIndex = clamp(
    Math.max(Math.floor(Number(raw.bestMilestoneIndex ?? maxLit)), maxLit),
    0,
    MILESTONES.length - 1,
  );

  const selectedMilestoneIndex = clamp(
    Math.floor(Number(raw.selectedMilestoneIndex ?? bestMilestoneIndex)),
    0,
    bestMilestoneIndex,
  );

  const purchasedNodes: Record<string, number> = {};
  if (raw.purchasedNodes && typeof raw.purchasedNodes === 'object') {
    for (const [k, v] of Object.entries(raw.purchasedNodes)) {
      const rank = Math.floor(Number(v));
      if (rank > 0) purchasedNodes[k] = rank;
    }
  }

  const totalRuns = Math.max(0, Math.floor(Number(raw.totalRuns ?? 0)));

  return {
    version: SINGULARITY_SAVE_VERSION,
    stardust: Math.max(0, Math.floor(Number(raw.stardust ?? 0))),
    gold: Math.max(0, Math.floor(Number(raw.gold ?? 0))),
    diamond: Math.max(0, Math.floor(Number(raw.diamond ?? 0))),
    goldFraction: clamp(Number(raw.goldFraction ?? 0) || 0, 0, 0.999999),
    diamondFraction: clamp(Number(raw.diamondFraction ?? 0) || 0, 0, 0.999999),
    purchasedCores: Array.from(new Set([...purchasedCores, ...syncedCores])),
    purchasedNodes,
    bestMilestoneIndex,
    selectedMilestoneIndex,
    completedMilestones,
    bestScore: Math.max(0, Math.floor(Number(raw.bestScore ?? 0))),
    bestRunMass: Math.max(0, Number(raw.bestRunMass ?? 0)),
    totalRuns,
    runsAtCurrentMilestone: Math.max(0, Math.floor(Number(raw.runsAtCurrentMilestone ?? 0))),
    prevFinalMass: Math.max(0, Number(raw.prevFinalMass ?? 0)),
    diamondSpawnState: {
      remaining: Math.max(0, Math.floor(Number(raw.diamondSpawnState?.remaining ?? base.diamondSpawnState.remaining))),
      debt: Math.max(0, Math.floor(Number(raw.diamondSpawnState?.debt ?? 0))),
    },
    postBreakthroughBonusRuns: Math.max(0, Math.floor(Number(raw.postBreakthroughBonusRuns ?? 0))),
    hasCompletedOnboarding:
      typeof raw.hasCompletedOnboarding === 'boolean'
        ? raw.hasCompletedOnboarding
        : totalRuns > 0,
    settings: {
      ...base.settings,
      ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    },
  };
}

function hasMeaningfulProgress(save: SingularitySaveData): boolean {
  return (
    save.totalRuns > 0 ||
    save.stardust > 0 ||
    save.gold > 0 ||
    save.diamond > 0 ||
    Object.keys(save.purchasedNodes).length > 0
  );
}

export function loadSingularitySave(accountKey?: SingularityAccountKey): SingularitySaveData {
  if (typeof window === 'undefined') return createDefaultSave();
  const suffix = normalizeAccountSuffix(accountKey);
  const storageKey = getSaveStorageKey(accountKey);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      return sanitizeSave(JSON.parse(raw) as Partial<SingularitySaveData>);
    }

    if (suffix !== 'guest') {
      const legacyGuestKey = getSaveStorageKey('guest');
      const legacyRaw = window.localStorage.getItem(legacyGuestKey);
      if (legacyRaw) {
        const migrated = sanitizeSave(JSON.parse(legacyRaw) as Partial<SingularitySaveData>);
        if (hasMeaningfulProgress(migrated)) {
          window.localStorage.setItem(storageKey, JSON.stringify(migrated));
          window.localStorage.removeItem(legacyGuestKey);
          return migrated;
        }
      }
    }

    return createDefaultSave();
  } catch {
    return createDefaultSave();
  }
}

export function persistSingularitySave(
  save: SingularitySaveData,
  accountKey?: SingularityAccountKey,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getSaveStorageKey(accountKey), JSON.stringify(save));
  } catch {
    return;
  }
}

export function markOnboardingCompleted(
  save: SingularitySaveData,
  accountKey?: SingularityAccountKey,
): SingularitySaveData {
  if (save.hasCompletedOnboarding) return save;
  const nextSave: SingularitySaveData = {
    ...save,
    hasCompletedOnboarding: true,
  };
  persistSingularitySave(nextSave, accountKey);
  return nextSave;
}

export function applyRunSettlement(
  save: SingularitySaveData,
  summary: RunSummarySnapshot,
  nextDiamondState: { remaining: number; debt: number },
  nextGoldFraction: number,
  nextDiamondFraction: number,
  accountKey?: SingularityAccountKey,
): { nextSave: SingularitySaveData; unlockedCores: string[] } {
  const completed = new Set(save.completedMilestones);
  const purchasedCores = new Set(save.purchasedCores);
  const unlockedCores: string[] = [];

  if (summary.won) {
    completed.add(summary.milestoneIndex);
    const nextEpoch = Math.min(EPOCHS.length - 1, summary.milestoneIndex + 1);
    const nextCore = EPOCH_CORES.find((c) => c.epoch === nextEpoch);
    if (nextCore && !purchasedCores.has(nextCore.id)) {
      purchasedCores.add(nextCore.id);
      unlockedCores.push(nextCore.id);
    }
  }

  const maxCompletedNext = completed.size > 0
    ? Math.min(MILESTONES.length - 1, Math.max(...completed) + 1)
    : 0;
  const bestMilestoneIndex = Math.max(save.bestMilestoneIndex, maxCompletedNext);
  const selectedMilestoneIndex =
    unlockedCores.length > 0 && bestMilestoneIndex > save.selectedMilestoneIndex
      ? bestMilestoneIndex
      : save.selectedMilestoneIndex;

  const resolvedBefore = resolveStats(
    save.purchasedNodes,
    save.purchasedCores,
    save.selectedMilestoneIndex,
    save.prevFinalMass,
  );
  const breakthroughBonus = Math.round(
    resolvedBefore.families.misc?.post_breakthrough_first_run_add ?? 0,
  );

  const postBreakthroughBonusRuns =
    unlockedCores.length > 0
      ? Math.max(save.postBreakthroughBonusRuns, breakthroughBonus)
      : Math.max(0, save.postBreakthroughBonusRuns - 1);

  const runsAtCurrentMilestone =
    unlockedCores.length > 0
      ? 0
      : summary.milestoneIndex === save.bestMilestoneIndex
        ? save.runsAtCurrentMilestone + 1
        : save.runsAtCurrentMilestone;

  const nextSave = sanitizeSave({
    ...save,
    stardust: save.stardust + summary.stardustEarned,
    gold: save.gold + summary.goldEarned,
    diamond: save.diamond + summary.diamondEarned,
    goldFraction: nextGoldFraction,
    diamondFraction: nextDiamondFraction,
    purchasedCores: Array.from(purchasedCores),
    completedMilestones: Array.from(completed).sort((a, b) => a - b),
    bestMilestoneIndex,
    selectedMilestoneIndex,
    bestScore: Math.max(save.bestScore, summary.totalScore),
    bestRunMass: Math.max(save.bestRunMass, summary.peakMass),
    totalRuns: save.totalRuns + 1,
    runsAtCurrentMilestone,
    prevFinalMass: Math.max(save.prevFinalMass, summary.finalMass),
    diamondSpawnState: nextDiamondState,
    postBreakthroughBonusRuns,
    hasCompletedOnboarding: true,
  });

  persistSingularitySave(nextSave, accountKey);
  return { nextSave, unlockedCores };
}

export function buyConstellationNode(
  save: SingularitySaveData,
  nodeId: string,
  accountKey?: SingularityAccountKey,
): { ok: boolean; nextSave: SingularitySaveData; reasonText?: string } {
  const node = CONSTELLATION_NODE_BY_ID[nodeId];
  if (!node) {
    return { ok: false, nextSave: save, reasonText: 'Узел не найден' };
  }
  const check = canBuyNode(node, save);
  if (!check.ok) {
    return { ok: false, nextSave: save, reasonText: check.reasonText ?? 'Невозможно изучить узел' };
  }
  const nextSave: SingularitySaveData = {
    ...save,
    stardust: save.stardust - node.cost,
    gold: save.gold - node.goldCost,
    diamond: save.diamond - node.diamondCost,
    purchasedNodes: {
      ...save.purchasedNodes,
      [node.id]: (save.purchasedNodes[node.id] ?? 0) + 1,
    },
  };
  persistSingularitySave(nextSave, accountKey);
  return { ok: true, nextSave };
}
