'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { AnvilView } from './AnvilView';
import { ArtifactsView } from './ArtifactsView';
import {
  ACHIEVEMENTS,
  ARTIFACTS,
  CORE_PRELOAD_SPRITES,
  ORE_BY_KIND,
  ORE_ORDER,
  PICKAXE_BY_ID,
  PICKAXES,
  POTION_BY_KIND,
  TALENTS,
} from './catalogData';
import { EndingOverlay } from './EndingOverlay';
import {
  computeDerivedStats,
  computeMineChances,
  computePickaxeCost,
  computeSkillNodePrice,
  evaluateAchievements,
  formatGameNumber,
  formatTimerClock,
  getSkillLevel,
  hasArtifact,
  hasTalent,
  isSkillNodeUnlocked,
  pickRandomTalentOffer,
  rollSignBuff,
} from './formulas';
import { GameSprite } from './GameSprite';
import { renderMenuBackgroundPreview, renderMiningWorld } from './renderer';
import { SessionSummaryModal } from './SessionSummaryModal';
import { SettingsModal } from './SettingsModal';
import {
  MiningSessionSimulation,
  type SessionHudSnapshot,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './simulation';
import {
  SKILL_TREE_NODES,
  TOTAL_FINITE_SKILL_PURCHASES,
} from './skillTreeData';
import { SkillTreeView } from './SkillTreeView';
import { KeepOnMiningAudio } from './sound';
import { sharedSpriteCache } from './spriteLoader';
import { StatsModal } from './StatsModal';
import {
  clearKeepOnMiningSave,
  createDefaultSave,
  loadKeepOnMiningSave,
  persistKeepOnMiningSave,
} from './storage';
import { TalentsView } from './TalentsView';
import { TheMineView } from './TheMineView';
import type {
  ActiveSignBuff,
  GameSaveData,
  GameScreenMode,
  GameSettings,
  HubTabId,
  OreKind,
  SessionSummary,
  SkillNodeDefinition,
  TalentId,
} from './types';
import styles from './KeepOnMiningGame.module.css';

const SKILL_NODE_BY_ID: Record<string, SkillNodeDefinition> = Object.fromEntries(
  SKILL_TREE_NODES.map((node) => [node.id, node]),
);

const ACHIEVEMENT_BY_ID = Object.fromEntries(
  ACHIEVEMENTS.map((item) => [item.id, item]),
);

function cloneSave(save: GameSaveData): GameSaveData {
  return {
    ...save,
    bars: { ...save.bars },
    skillLevels: { ...save.skillLevels },
    chosenTalents: [...save.chosenTalents],
    pendingTalentOffer: [...save.pendingTalentOffer],
    craftedPickaxes: [...save.craftedPickaxes],
    pickaxeSkins: { ...save.pickaxeSkins },
    mine: { ...save.mine },
    foundArtifacts: [...save.foundArtifacts],
    unlockedAchievements: [...save.unlockedAchievements],
    stats: {
      ...save.stats,
      chunkMined: { ...save.stats.chunkMined },
      fullMined: { ...save.stats.fullMined },
    },
    tutorialsSeen: { ...save.tutorialsSeen },
    settings: { ...save.settings },
  };
}

function rollWeightedMineOre(chances: Record<OreKind, number>): OreKind {
  let total = 0;
  for (const ore of ORE_ORDER) {
    total += Math.max(0, chances[ore]);
  }
  if (total <= 0) {
    return 'gold';
  }
  let roll = Math.random() * total;
  for (const ore of ORE_ORDER) {
    roll -= Math.max(0, chances[ore]);
    if (roll <= 0) {
      return ore;
    }
  }
  return 'gold';
}

export function KeepOnMiningGame() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));

  const [save, setSave] = useState<GameSaveData>(() => createDefaultSave());
  const [isHydrated, setIsHydrated] = useState(false);
  const [screen, setScreen] = useState<GameScreenMode>('menu');
  const [sessionRunId, setSessionRunId] = useState(0);
  const [hubTab, setHubTab] = useState<HubTabId>('skillTree');
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);
  const [hudSnapshot, setHudSnapshot] = useState<SessionHudSnapshot | null>(null);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [activeSignBuff, setActiveSignBuff] = useState<ActiveSignBuff | null>(null);
  const [signRemainingSec, setSignRemainingSec] = useState(0);
  const [mineSpeedMult, setMineSpeedMult] = useState(1);
  const [mineElapsedDisplay, setMineElapsedDisplay] = useState(0);
  const [lastMineDrop, setLastMineDrop] = useState<{
    ore: OreKind;
    amount: number;
    isDouble: boolean;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const orePanelRef = useRef<HTMLDivElement | null>(null);
  const oreChipIconRefs = useRef<Partial<Record<OreKind, HTMLSpanElement | null>>>({});
  const audioRef = useRef<KeepOnMiningAudio | null>(null);
  const simRef = useRef<MiningSessionSimulation | null>(null);
  const saveRef = useRef<GameSaveData>(save);
  const isHydratedRef = useRef(false);
  const forgeTimeoutRef = useRef<number | null>(null);
  const mineElapsedRef = useRef(0);
  const mineSpeedMultRef = useRef(1);
  const activeSignBuffRef = useRef<ActiveSignBuff | null>(null);
  const hubTabRef = useRef<HubTabId>(hubTab);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    hubTabRef.current = hubTab;
  }, [hubTab]);

  useEffect(() => {
    const loaded = loadKeepOnMiningSave();
    setSave(loaded);
    saveRef.current = loaded;
    mineElapsedRef.current = loaded.mine.elapsed;
    setMineElapsedDisplay(loaded.mine.elapsed);
    isHydratedRef.current = true;
    setIsHydrated(true);

    const audio = new KeepOnMiningAudio();
    audio.configure(loaded.settings.sfxVolume, loaded.settings.musicVolume, loaded.settings.isMuted);
    audio.preloadCoreSfx();
    audioRef.current = audio;

    void sharedSpriteCache.preload(CORE_PRELOAD_SPRITES);

    return () => {
      if (forgeTimeoutRef.current !== null) {
        window.clearTimeout(forgeTimeoutRef.current);
        forgeTimeoutRef.current = null;
      }
      if (isHydratedRef.current && saveRef.current.mine.unlocked) {
        const snapshot = cloneSave(saveRef.current);
        snapshot.mine.elapsed = mineElapsedRef.current;
        persistKeepOnMiningSave(snapshot);
      }
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const stats = useMemo(() => computeDerivedStats(save), [save]);

  const commitSave = useCallback((nextSave: GameSaveData) => {
    if (nextSave.mine.unlocked) {
      nextSave.mine.elapsed = mineElapsedRef.current;
    }
    const nextStats = computeDerivedStats(nextSave);
    const prevUnlocked = new Set(nextSave.unlockedAchievements);
    const evaluated = evaluateAchievements(nextSave, nextStats);
    const newlyUnlocked = evaluated.filter((id) => !prevUnlocked.has(id));
    if (newlyUnlocked.length > 0) {
      nextSave.unlockedAchievements = evaluated;
      for (const achId of newlyUnlocked) {
        const def = ACHIEVEMENT_BY_ID[achId];
        if (def) {
          toast.success(`Достижение: ${def.ruTitle}`, {
            description: def.ruDesc,
          });
        }
      }
    }
    if (nextStats.allFiniteSkillsPurchased && !nextSave.tutorialsSeen.endlessPopup) {
      nextSave.tutorialsSeen.endlessPopup = true;
      toast.success('Все 399 улучшений открыты!', {
        description: 'В верхней части Древа навыков теперь доступны бесконечные улучшения.',
      });
    }
    saveRef.current = nextSave;
    setSave(nextSave);
    persistKeepOnMiningSave(nextSave);
  }, []);

  const unlockAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    const hasSign = hasTalent(save, 'itsASign');
    if (hasSign && !activeSignBuffRef.current) {
      const initial = rollSignBuff();
      activeSignBuffRef.current = initial;
      setActiveSignBuff(initial);
      setSignRemainingSec(Math.ceil((initial.expiresAt - Date.now()) / 1000));
    }
    if (!hasSign && activeSignBuffRef.current) {
      activeSignBuffRef.current = null;
      setActiveSignBuff(null);
      setSignRemainingSec(0);
    }
  }, [isHydrated, save]);

  const effectiveMineCycleTime = useMemo(() => {
    let time = save.mine.miningTime;
    if (hasArtifact(save, 'ancientDevice')) {
      time *= Math.max(0.4, 1 - 0.05 * stats.artifactMultiplier);
    }
    if (hasTalent(save, 'itsASign') && activeSignBuff?.kind === 'fasterMine') {
      time *= Math.max(0.4, 1 - activeSignBuff.amount);
    }
    return Math.max(0.25, time / mineSpeedMult);
  }, [activeSignBuff, mineSpeedMult, save, stats.artifactMultiplier]);

  const effectiveMineBarsPerCycle = useMemo(() => {
    const signExtra =
      hasTalent(save, 'itsASign') && activeSignBuff?.kind === 'moreMaterials'
        ? Math.round(activeSignBuff.amount)
        : 0;
    return Math.max(
      1,
      Math.round((save.mine.barsMined + signExtra) * Math.max(1, Math.floor(stats.materialsTotalWorth))),
    );
  }, [activeSignBuff, save, stats.materialsTotalWorth]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    let lastTickAt = performance.now();
    let timerId: number | null = null;

    const tickMineCycle = () => {
      if (document.hidden) {
        lastTickAt = performance.now();
        return;
      }
      const now = performance.now();
      const elapsedSec = Math.min(1.5, Math.max(0.01, (now - lastTickAt) / 1000));
      lastTickAt = now;

      const current = saveRef.current;
      if (hasTalent(current, 'itsASign')) {
        const buff = activeSignBuffRef.current;
        if (!buff || Date.now() >= buff.expiresAt) {
          const nextBuff = rollSignBuff(buff?.kind);
          activeSignBuffRef.current = nextBuff;
          setActiveSignBuff(nextBuff);
          setSignRemainingSec(Math.ceil((nextBuff.expiresAt - Date.now()) / 1000));
        } else {
          setSignRemainingSec(Math.max(0, Math.ceil((buff.expiresAt - Date.now()) / 1000)));
        }
      }

      if (!current.mine.unlocked || screen === 'mining' || screen === 'bigRock') {
        return;
      }

      const curStats = computeDerivedStats(current);
      const buff = activeSignBuffRef.current;
      let cycleTime = current.mine.miningTime;
      if (hasArtifact(current, 'ancientDevice')) {
        cycleTime *= Math.max(0.4, 1 - 0.05 * curStats.artifactMultiplier);
      }
      if (hasTalent(current, 'itsASign') && buff?.kind === 'fasterMine') {
        cycleTime *= Math.max(0.4, 1 - buff.amount);
      }
      cycleTime = Math.max(0.25, cycleTime / mineSpeedMultRef.current);

      mineElapsedRef.current += elapsedSec;
      if (mineElapsedRef.current >= cycleTime) {
        mineElapsedRef.current = Math.max(0, mineElapsedRef.current % cycleTime);
        const chances = computeMineChances(curStats);
        const ore = rollWeightedMineOre(chances);
        const signExtra =
          hasTalent(current, 'itsASign') && buff?.kind === 'moreMaterials'
            ? Math.round(buff.amount)
            : 0;
        const doubleChance =
          (hasTalent(current, 'skilledMiners') ? 8 : 0) +
          (hasTalent(current, 'itsASign') && buff?.kind === 'doubleMaterialsChance'
            ? buff.amount
            : 0);
        const isDouble = doubleChance > 0 && Math.random() * 100 < doubleChance;
        const yieldCount = Math.max(
          1,
          Math.round(
            (current.mine.barsMined + signExtra) *
              Math.max(1, Math.floor(curStats.materialsTotalWorth)) *
              (isDouble ? 2 : 1),
          ),
        );

        const nextSave = cloneSave(current);
        nextSave.bars[ore] += yieldCount;
        nextSave.stats.barsMinedTheMine += yieldCount;
        nextSave.mine.elapsed = mineElapsedRef.current;
        if (isDouble && hasTalent(current, 'skilledMiners')) {
          nextSave.stats.theMineDoubleTriggers += 1;
        }

        let nextSpeed = 1;
        if (
          hasTalent(current, 'itsASign') &&
          buff?.kind === 'tripleSpeedChance' &&
          Math.random() * 100 < buff.amount
        ) {
          nextSpeed = 3;
        } else if (hasTalent(current, 'skilledMiners') && Math.random() * 100 < 10) {
          nextSpeed = 2;
          nextSave.stats.theMine2XTriggers += 1;
        }
        mineSpeedMultRef.current = nextSpeed;
        setMineSpeedMult(nextSpeed);
        setLastMineDrop({ ore, amount: yieldCount, isDouble });
        if (hubTabRef.current === 'mine') {
          audioRef.current?.play('coins', { minGapMs: 180, volume: 0.45 });
        }
        commitSave(nextSave);
      }
      if (hubTabRef.current === 'mine') {
        setMineElapsedDisplay(mineElapsedRef.current);
      }
    };

    const startInterval = () => {
      if (timerId !== null || document.hidden) {
        return;
      }
      lastTickAt = performance.now();
      timerId = window.setInterval(tickMineCycle, 100);
    };

    const stopInterval = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopInterval();
      } else {
        startInterval();
      }
    };

    startInterval();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopInterval();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [commitSave, isHydrated, screen]);

  const startSession = useCallback(
    (isBigRockMode: boolean) => {
      unlockAudio();
      const audio = audioRef.current ?? new KeepOnMiningAudio();
      audioRef.current = audio;
      const workingSave = cloneSave(saveRef.current);
      workingSave.mine.elapsed = mineElapsedRef.current;
      const sim = new MiningSessionSimulation(workingSave, audio, isBigRockMode);
      simRef.current = sim;
      setSessionSummary(null);
      setHudSnapshot(sim.getHudSnapshot());
      setSessionRunId((prev) => prev + 1);
      setScreen(isBigRockMode ? 'bigRock' : 'mining');
    },
    [unlockAudio],
  );

  const syncOreHudTargets = useCallback(() => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim || sim.isBigRockMode) {
      return;
    }
    const canvasRect = canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) {
      return;
    }
    const dpr = canvas.width / Math.max(1, canvasRect.width);
    const scale = Math.min(canvas.width / WORLD_WIDTH, canvas.height / WORLD_HEIGHT);
    if (scale <= 0) {
      return;
    }
    const offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;
    const offsetY = (canvas.height - WORLD_HEIGHT * scale) / 2;
    const nextTargets: Partial<Record<OreKind, { tx: number; ty: number }>> = {};

    for (const ore of sim.stats.unlockedOres) {
      const iconEl = oreChipIconRefs.current[ore];
      if (!iconEl) {
        continue;
      }
      const iconRect = iconEl.getBoundingClientRect();
      if (iconRect.width <= 0 || iconRect.height <= 0) {
        continue;
      }
      const px = (iconRect.left + iconRect.width * 0.5 - canvasRect.left) * dpr;
      const py = (iconRect.top + iconRect.height * 0.5 - canvasRect.top) * dpr;
      nextTargets[ore] = {
        tx: (px - offsetX) / scale,
        ty: (py - offsetY) / scale,
      };
    }

    sim.setOreHudTargets(nextTargets);
  }, []);

  const unlockedOresKey = stats.unlockedOres.join(',');
  const hasMiningHud = Boolean(hudSnapshot);

  useEffect(() => {
    if ((screen !== 'mining' && screen !== 'bigRock') || !hasMiningHud) {
      return;
    }
    const frameId = window.requestAnimationFrame(syncOreHudTargets);
    const panelElement = orePanelRef.current;
    if (!panelElement || typeof ResizeObserver === 'undefined') {
      return () => {
        window.cancelAnimationFrame(frameId);
      };
    }
    const panelObserver = new ResizeObserver(syncOreHudTargets);
    panelObserver.observe(panelElement);
    return () => {
      window.cancelAnimationFrame(frameId);
      panelObserver.disconnect();
    };
  }, [hasMiningHud, screen, sessionRunId, unlockedOresKey, syncOreHudTargets]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (sessionRunId < 0 || !canvas || (screen !== 'menu' && screen !== 'mining' && screen !== 'bigRock')) {
      return;
    }

    let currentDpr = 1;

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (!parent) {
        return;
      }
      const rect = parent.getBoundingClientRect();
      currentDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * currentDpr));
      const nextH = Math.max(1, Math.round(rect.height * currentDpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      syncOreHudTargets();
      if (screen !== 'menu' && simRef.current && simRef.current.phase === 'finished') {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderMiningWorld(ctx, canvas.width, canvas.height, simRef.current);
        }
      }
    };

    resizeCanvas();
    const initialTargetsRaf = requestAnimationFrame(syncOreHudTargets);
    const observer = new ResizeObserver(resizeCanvas);
    if (canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncClock = 0;
    let handledSim: MiningSessionSimulation | null = null;

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const frame = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        if (screen === 'menu' || (simRef.current && simRef.current.phase !== 'finished')) {
          rafId = requestAnimationFrame(frame);
        }
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        if (screen === 'menu') {
          renderMenuBackgroundPreview(ctx, canvas.width, canvas.height, now / 1000, currentDpr);
        } else if (simRef.current) {
          const sim = simRef.current;
          if (sim.phase !== 'finished') {
            sim.step(dt);
            renderMiningWorld(ctx, canvas.width, canvas.height, sim);

            hudSyncClock += dt;
            if (hudSyncClock >= 0.06) {
              hudSyncClock = 0;
              setHudSnapshot(sim.getHudSnapshot());
            }
          }

          if (sim.phase === 'finished' && handledSim !== sim) {
            handledSim = sim;
            renderMiningWorld(ctx, canvas.width, canvas.height, sim);
            setHudSnapshot(sim.getHudSnapshot());
            const finalizedSave = cloneSave(sim.save);
            commitSave(finalizedSave);
            if (isAuthenticated && finalizedSave.stats.totalRocksMined > 0) {
              void dispatch(
                requestLeaderboard({
                  game: 'kopatel',
                  score: finalizedSave.stats.totalRocksMined,
                }),
              );
            }
            if (sim.isBigRockBroken()) {
              audioRef.current?.play('artifactFound', { minGapMs: 100 });
              setScreen('ending');
            } else {
              const summary = sim.getSummary();
              if (summary) {
                setSessionSummary(summary);
              }
            }
          }
        }
      }

      if (screen === 'menu' || (simRef.current && simRef.current.phase !== 'finished')) {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(initialTargetsRaf);
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      observer.disconnect();
    };
  }, [commitSave, dispatch, isAuthenticated, screen, sessionRunId, syncOreHudTargets]);

  const updateCanvasPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, rect.width);
    const px = (event.clientX - rect.left) * dpr;
    const py = (event.clientY - rect.top) * dpr;
    const scale = Math.min(canvas.width / WORLD_WIDTH, canvas.height / WORLD_HEIGHT);
    const offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;
    const offsetY = (canvas.height - WORLD_HEIGHT * scale) / 2;
    const wx = (px - offsetX) / scale;
    const wy = (py - offsetY) / scale;
    sim.setPointer(wx, wy, true);
  };

  const handleBuySkill = useCallback(
    (nodeId: string, buyMax: boolean) => {
      unlockAudio();
      const node = SKILL_NODE_BY_ID[nodeId];
      if (!node) {
        return;
      }
      const nextSave = cloneSave(saveRef.current);
      if (!isSkillNodeUnlocked(node, nextSave)) {
        audioRef.current?.play('cantAfford', { minGapMs: 80 });
        return;
      }

      let purchases = 0;
      const limit = buyMax ? (node.isEndless ? 50 : node.maxLevel) : 1;
      while (purchases < limit) {
        const level = getSkillLevel(nextSave, node.id);
        if (!node.isEndless && level >= node.maxLevel) {
          break;
        }
        const price = computeSkillNodePrice(node, nextSave);
        if (nextSave.bars[node.currency] < price) {
          break;
        }
        nextSave.bars[node.currency] -= price;
        nextSave.skillLevels[node.id] = level + 1;
        purchases += 1;
      }

      if (purchases > 0) {
        audioRef.current?.play('upgradeAppear', { minGapMs: 55 });
        commitSave(nextSave);
      } else {
        audioRef.current?.play('cantAfford', { minGapMs: 80 });
      }
    },
    [commitSave, unlockAudio],
  );

  const handleUnlockTalentOffer = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (
      current.pendingTalentOffer.length > 0 ||
      current.chosenTalents.length >= TALENTS.length ||
      current.totalTalentPoints < current.newTalentsPrice
    ) {
      audioRef.current?.play('cantAfford', { minGapMs: 80 });
      return;
    }
    const nextSave = cloneSave(current);
    nextSave.totalTalentPoints -= nextSave.newTalentsPrice;
    nextSave.newTalentsPrice += 1;
    nextSave.pendingTalentOffer = pickRandomTalentOffer(nextSave);
    audioRef.current?.play('talentPop', { minGapMs: 80 });
    commitSave(nextSave);
  }, [commitSave, unlockAudio]);

  const handleChooseTalent = useCallback(
    (talentId: TalentId) => {
      unlockAudio();
      const current = saveRef.current;
      if (!current.pendingTalentOffer.includes(talentId)) {
        return;
      }
      const nextSave = cloneSave(current);
      if (!nextSave.chosenTalents.includes(talentId)) {
        nextSave.chosenTalents.push(talentId);
      }
      nextSave.pendingTalentOffer = [];
      nextSave.talentLevel += 1;
      audioRef.current?.play('equip', { minGapMs: 80 });
      commitSave(nextSave);
    },
    [commitSave, unlockAudio],
  );

  const handleCraftPickaxe = useCallback(
    (pickaxeId: number) => {
      unlockAudio();
      const pickaxe = PICKAXE_BY_ID[pickaxeId];
      const current = saveRef.current;
      if (!pickaxe || pickaxe.isDiamondReward || current.craftedPickaxes.includes(pickaxeId)) {
        return;
      }
      const costs = computePickaxeCost(pickaxe, current);
      if (!costs.every((entry) => current.bars[entry.ore] >= entry.amount)) {
        audioRef.current?.play('cantAfford', { minGapMs: 80 });
        return;
      }
      const nextSave = cloneSave(current);
      for (const entry of costs) {
        nextSave.bars[entry.ore] -= entry.amount;
      }
      nextSave.craftedPickaxes.push(pickaxeId);
      nextSave.equippedPickaxeId = pickaxeId;
      audioRef.current?.play('craftingDone', { minGapMs: 120 });
      commitSave(nextSave);
      toast.success(`Выкована кирка: ${pickaxe.ruName}!`);
    },
    [commitSave, unlockAudio],
  );

  const handleEquipPickaxe = useCallback(
    (pickaxeId: number) => {
      unlockAudio();
      const current = saveRef.current;
      if (!current.craftedPickaxes.includes(pickaxeId)) {
        return;
      }
      const nextSave = cloneSave(current);
      nextSave.equippedPickaxeId = pickaxeId;
      audioRef.current?.play('equip', { minGapMs: 60 });
      commitSave(nextSave);
    },
    [commitSave, unlockAudio],
  );

  const handleCyclePickaxeSkin = useCallback(
    (pickaxeId: number, direction: -1 | 1) => {
      unlockAudio();
      const pickaxe = PICKAXE_BY_ID[pickaxeId];
      if (!pickaxe || pickaxe.skinSprites.length <= 1) {
        return;
      }
      const nextSave = cloneSave(saveRef.current);
      const currentIdx = nextSave.pickaxeSkins[pickaxeId] ?? 0;
      const total = pickaxe.skinSprites.length;
      nextSave.pickaxeSkins[pickaxeId] = (currentIdx + direction + total) % total;
      audioRef.current?.play('uiClick', { minGapMs: 40 });
      commitSave(nextSave);
    },
    [commitSave, unlockAudio],
  );

  const handleUnlockMine = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (current.mine.unlocked || current.bars.gold < 500) {
      audioRef.current?.play('cantAfford', { minGapMs: 80 });
      return;
    }
    const nextSave = cloneSave(current);
    nextSave.bars.gold -= 500;
    nextSave.mine.unlocked = true;
    nextSave.mine.elapsed = 0;
    mineElapsedRef.current = 0;
    setMineElapsedDisplay(0);
    audioRef.current?.play('craftingDone', { minGapMs: 120 });
    commitSave(nextSave);
  }, [commitSave, unlockAudio]);

  const handleUpgradeMineTime = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (!current.mine.unlocked || current.bars.gold < current.mine.mineTimePrice) {
      audioRef.current?.play('cantAfford', { minGapMs: 80 });
      return;
    }
    const nextSave = cloneSave(current);
    nextSave.bars.gold -= nextSave.mine.mineTimePrice;
    nextSave.mine.miningTime = Math.max(0.5, nextSave.mine.miningTime - nextSave.mine.miningTime / 18);
    nextSave.mine.mineTimePrice = Math.round(nextSave.mine.mineTimePrice * 1.42);
    audioRef.current?.play('upgradeAppear', { minGapMs: 60 });
    commitSave(nextSave);
  }, [commitSave, unlockAudio]);

  const handleUpgradeMineBars = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (!current.mine.unlocked || current.bars.gold < current.mine.mineMaterialsPrice) {
      audioRef.current?.play('cantAfford', { minGapMs: 80 });
      return;
    }
    const nextSave = cloneSave(current);
    nextSave.bars.gold -= nextSave.mine.mineMaterialsPrice;
    nextSave.mine.barsMined += 2;
    nextSave.mine.mineMaterialsPrice = Math.round(nextSave.mine.mineMaterialsPrice * 1.9);
    audioRef.current?.play('upgradeAppear', { minGapMs: 60 });
    commitSave(nextSave);
  }, [commitSave, unlockAudio]);

  const handleForgeDiamondPickaxe = useCallback(() => {
    unlockAudio();
    const nextSave = cloneSave(saveRef.current);
    if (!nextSave.craftedPickaxes.includes(14)) {
      nextSave.craftedPickaxes.push(14);
    }
    nextSave.equippedPickaxeId = 14;
    nextSave.isEndingCompleted = true;
    audioRef.current?.play('merge', { minGapMs: 80 });
    if (forgeTimeoutRef.current !== null) {
      window.clearTimeout(forgeTimeoutRef.current);
    }
    forgeTimeoutRef.current = window.setTimeout(() => {
      forgeTimeoutRef.current = null;
      audioRef.current?.play('craftingDone', { minGapMs: 80 });
    }, 260);
    commitSave(nextSave);
  }, [commitSave, unlockAudio]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      const nextSave = cloneSave(saveRef.current);
      nextSave.settings = { ...nextSave.settings, ...patch };
      if (simRef.current) {
        simRef.current.save.settings = { ...nextSave.settings };
      }
      audioRef.current?.configure(
        nextSave.settings.sfxVolume,
        nextSave.settings.musicVolume,
        nextSave.settings.isMuted,
      );
      commitSave(nextSave);
    },
    [commitSave],
  );

  const handleResetSave = useCallback(() => {
    const fresh = clearKeepOnMiningSave();
    mineElapsedRef.current = 0;
    mineSpeedMultRef.current = 1;
    activeSignBuffRef.current = null;
    setMineElapsedDisplay(0);
    setMineSpeedMult(1);
    setActiveSignBuff(null);
    setLastMineDrop(null);
    setSessionSummary(null);
    simRef.current = null;
    saveRef.current = fresh;
    setSave(fresh);
    setScreen('menu');
    toast.success('Сохранение «ГУП ДНР КОПАТЕЛЬ» сброшено');
  }, []);

  const dismissMiningTutorial = useCallback(() => {
    const nextSave = cloneSave(saveRef.current);
    nextSave.tutorialsSeen.mining = true;
    commitSave(nextSave);
  }, [commitSave]);

  const hasAffordableSkill = useMemo(() => {
    return SKILL_TREE_NODES.some((node) => {
      if (!isSkillNodeUnlocked(node, save)) {
        return false;
      }
      const level = getSkillLevel(save, node.id);
      if (!node.isEndless && level >= node.maxLevel) {
        return false;
      }
      return save.bars[node.currency] >= computeSkillNodePrice(node, save);
    });
  }, [save]);

  const hasTalentReady =
    save.pendingTalentOffer.length > 0 ||
    (save.chosenTalents.length < TALENTS.length && save.totalTalentPoints >= save.newTalentsPrice);

  const hasCraftablePickaxe = useMemo(() => {
    return PICKAXES.some((pickaxe) => {
      if (pickaxe.isDiamondReward || save.craftedPickaxes.includes(pickaxe.id)) {
        return false;
      }
      const costs = computePickaxeCost(pickaxe, save);
      return costs.every((entry) => save.bars[entry.ore] >= entry.amount);
    });
  }, [save]);

  const hasProgress =
    save.stats.miningSessions > 0 ||
    stats.totalFiniteSkillPurchases > 0 ||
    save.bars.gold > 0;

  const saveForMineView = useMemo(
    () => ({
      ...save,
      mine: { ...save.mine, elapsed: mineElapsedDisplay },
    }),
    [mineElapsedDisplay, save],
  );

  return (
    <div className={styles.root}>
      {(screen === 'menu' || screen === 'mining' || screen === 'bigRock') && (
        <canvas
          ref={canvasRef}
          className={styles.fullCanvas}
          onPointerMove={screen === 'mining' || screen === 'bigRock' ? updateCanvasPointer : undefined}
          onPointerDown={(event) => {
            unlockAudio();
            if (screen === 'mining' || screen === 'bigRock') {
              updateCanvasPointer(event);
            }
          }}
        />
      )}

      {screen === 'menu' && (
        <div className={styles.menuOverlay}>
          <div className={styles.menuCard}>
            <div className={styles.menuEmblemRow}>
              <GameSprite spriteKey="pickaxe_14" size={58} alt="Кирка" />
              <GameSprite spriteKey="rock_gold" size={68} alt="Золотая порода" />
              <GameSprite spriteKey="diamond" size={54} alt="Алмаз" />
            </div>

            <h1 className={styles.menuTitle}>ГУП ДНР КОПАТЕЛЬ</h1>
            <p className={styles.menuSubtitle}>
              Добывайте руду на время, плавьте слитки, развивайте древо из 154 узлов,
              куйте кирки на Наковальне, ищите артефакты и разбейте Большой Камень.
            </p>

            {hasProgress && (
              <div className={styles.menuStatsStrip}>
                <span className={styles.menuStatPill}>Уровень {save.level}</span>
                <span className={styles.menuStatPill}>
                  Древо: {stats.totalFiniteSkillPurchases} / {TOTAL_FINITE_SKILL_PURCHASES}
                </span>
                <span className={styles.menuStatPill}>
                  Кирки: {save.craftedPickaxes.length} / {PICKAXES.length}
                </span>
                <span className={styles.menuStatPill}>
                  Артефакты: {save.foundArtifacts.length} / {ARTIFACTS.length}
                </span>
              </div>
            )}

            <div className={styles.menuActions}>
              <button
                type="button"
                className={styles.primaryActionBtn}
                onClick={() => {
                  unlockAudio();
                  if (hasProgress) {
                    setScreen('hub');
                  } else {
                    startSession(false);
                  }
                }}
              >
                {hasProgress ? 'Продолжить добычу' : 'Начать игру'}
              </button>

              {hasProgress && (
                <button
                  type="button"
                  className={styles.goldActionBtn}
                  onClick={() => startSession(false)}
                >
                  Сразу в забой!
                </button>
              )}

              <div className={styles.menuSecondaryRow}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    unlockAudio();
                    setShowStatsModal(true);
                  }}
                >
                  Статистика и рейтинг
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    unlockAudio();
                    setShowSettingsModal(true);
                  }}
                >
                  Настройки
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {(screen === 'mining' || screen === 'bigRock') && hudSnapshot && (
        <div className={styles.miningHud}>
          <div className={styles.miningTopRow}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {!hudSnapshot.isBigRockMode && (
                <div ref={orePanelRef} className={styles.miningOrePanel}>
                  {stats.unlockedOres.map((ore) => {
                    const def = ORE_BY_KIND[ore];
                    const isPulsing = (hudSnapshot.orePulseTimers[ore] ?? 0) > 0;
                    return (
                      <div
                        key={ore}
                        className={`${styles.oreChip} ${isPulsing ? styles.oreChipPulsing : ''}`}
                        style={{ color: def.color }}
                      >
                        <span
                          ref={(el) => {
                            oreChipIconRefs.current[ore] = el;
                          }}
                          style={{ display: 'inline-flex', alignItems: 'center' }}
                        >
                          <GameSprite spriteKey={def.oreSprite} size={20} alt={def.ruName} />
                        </span>
                        <span>{formatGameNumber(hudSnapshot.oresGathered[ore])}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className={styles.activeBuffsRow}>
                {hudSnapshot.potions.activeKinds.map((kind) => {
                  const p = POTION_BY_KIND[kind];
                  return (
                    <span key={kind} className={styles.buffPill} style={{ borderColor: p.color }}>
                      <GameSprite spriteKey={p.sprite} size={18} alt={p.ruName} />
                      <span>{p.ruName}</span>
                    </span>
                  );
                })}
                {hudSnapshot.isGoldenCursor && (
                  <span className={styles.buffPill} style={{ borderColor: '#facc15', color: '#fef08a' }}>
                    Мидас
                  </span>
                )}
                {hudSnapshot.flowersCount > 0 && (
                  <span className={styles.buffPill} style={{ borderColor: '#4ade80', color: '#86efac' }}>
                    Цветы +{(hudSnapshot.flowersCount * 1.5).toFixed(1)}% XP
                  </span>
                )}
                {hudSnapshot.isEnergyActive && (
                  <span className={styles.buffPill} style={{ borderColor: '#22c55e', color: '#86efac' }}>
                    Энергетик 2X
                  </span>
                )}
                {hudSnapshot.isInflateActive && (
                  <span className={styles.buffPill} style={{ borderColor: '#38bdf8', color: '#bae6fd' }}>
                    Зона +40%
                  </span>
                )}
              </div>
            </div>

            <div className={styles.miningCenterPanel}>
              {hudSnapshot.isBigRockMode ? (
                <div className={styles.bigRockBarWrap}>
                  <div className={styles.bigRockBarHeader}>
                    <span>Большой Камень</span>
                    <span>
                      {hudSnapshot.bigRockHp.toLocaleString('ru-RU')} / {hudSnapshot.bigRockMaxHp.toLocaleString('ru-RU')} HP
                    </span>
                  </div>
                  <div className={styles.bigRockTrack}>
                    <div
                      className={styles.bigRockFill}
                      style={{
                        width: `${Math.max(0, Math.min(100, (hudSnapshot.bigRockHp / hudSnapshot.bigRockMaxHp) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={`${styles.timerPill} ${hudSnapshot.timeLeft <= 3 ? styles.timerPillUrgent : ''}`}
                  >
                    {formatTimerClock(hudSnapshot.timeLeft)}
                  </div>
                  <div className={styles.rocksLeftBadge}>Камней на поле: {hudSnapshot.rocksLeft}</div>
                </>
              )}
            </div>

            <div className={styles.miningRightPanel}>
              <div className={styles.xpCard}>
                <div className={styles.xpHeader}>
                  <span>Уровень {hudSnapshot.level}</span>
                  <span style={{ color: '#9aa5b6' }}>Таланты: <strong style={{ color: '#f3f5f8' }}>{hudSnapshot.totalTalentPoints}</strong></span>
                </div>
                <div className={styles.xpTrack}>
                  <div
                    className={styles.xpFill}
                    style={{
                      width: `${Math.min(100, (hudSnapshot.currentXp / Math.max(0.001, hudSnapshot.xpNeedForNextLevel)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className={styles.miningQuickButtons}>
                <button
                  type="button"
                  className={styles.hudMiniBtn}
                  onClick={() => handleUpdateSettings({ isMuted: !save.settings.isMuted })}
                >
                  {save.settings.isMuted ? 'Звук: выкл' : 'Звук: вкл'}
                </button>
                {hudSnapshot.isBigRockMode ? (
                  <button
                    type="button"
                    className={styles.hudMiniBtn}
                    onClick={() => {
                      simRef.current = null;
                      setScreen('hub');
                    }}
                  >
                    В базу
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.hudMiniBtn}
                    onClick={() => simRef.current?.requestEarlyEnd()}
                  >
                    Завершить
                  </button>
                )}
              </div>
            </div>
          </div>

          {hudSnapshot.bannerText && (
            <div className={styles.centerBanner}>{hudSnapshot.bannerText}</div>
          )}

          {hudSnapshot.levelUpToast && (
            <div className={styles.levelToast}>{hudSnapshot.levelUpToast}</div>
          )}

          {!hudSnapshot.isBigRockMode && !save.tutorialsSeen.mining && (
            <div className={styles.tutorialBanner}>
              <span>
                Водите курсором или пальцем по камням — кирки автоматически бьют внутри вашей области.
              </span>
              <button
                type="button"
                className={styles.hudMiniBtn}
                onClick={dismissMiningTutorial}
              >
                Понятно
              </button>
            </div>
          )}
        </div>
      )}

      {screen === 'hub' && (
        <div className={styles.hubShell}>
          <header className={styles.hubHeader}>
            <div className={styles.hubBarsRow}>
              {stats.unlockedOres.map((ore) => {
                const def = ORE_BY_KIND[ore];
                return (
                  <div key={ore} className={styles.barBadge} title={def.ruName}>
                    <GameSprite spriteKey={def.barSprite} size={22} alt={def.ruName} />
                    <span style={{ color: def.color }}>{formatGameNumber(save.bars[ore])}</span>
                  </div>
                );
              })}
            </div>

            <div className={styles.hubRightCluster}>
              <span className={styles.hubLevelMini}>
                Ур. {save.level} • Таланты: {save.totalTalentPoints}
              </span>
              <button
                type="button"
                className={styles.secondaryBtn}
                style={{ padding: '0.42rem 0.7rem' }}
                onClick={() => setShowStatsModal(true)}
              >
                Статистика
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                style={{ padding: '0.42rem 0.7rem' }}
                onClick={() => setShowSettingsModal(true)}
              >
                Настройки
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                style={{ padding: '0.42rem 0.7rem' }}
                onClick={() => setScreen('menu')}
              >
                Меню
              </button>
              {stats.finalUpgradeUnlocked && (
                <button
                  type="button"
                  className={styles.diamondActionBtn}
                  onClick={() => startSession(true)}
                >
                  <GameSprite spriteKey="diamond" size={18} alt="Большой Камень" />
                  Большой Камень
                </button>
              )}
              <button
                type="button"
                className={styles.primaryActionBtn}
                style={{ padding: '0.52rem 1.15rem', fontSize: '0.9rem' }}
                onClick={() => startSession(false)}
              >
                ДОБЫВАТЬ!
              </button>
            </div>
          </header>

          <nav className={styles.hubTabsBar} aria-label="Разделы базы">
            <button
              type="button"
              className={`${styles.hubTabBtn} ${hubTab === 'skillTree' ? styles.hubTabBtnActive : ''}`}
              onClick={() => {
                audioRef.current?.play('uiClick', { minGapMs: 40 });
                setHubTab('skillTree');
              }}
            >
              <span>Древо навыков</span>
              <span className={styles.tabBadge}>
                {stats.totalFiniteSkillPurchases}/{TOTAL_FINITE_SKILL_PURCHASES}
              </span>
              {hasAffordableSkill && <span className={styles.tabNotifyDot} />}
            </button>

            <button
              type="button"
              className={`${styles.hubTabBtn} ${hubTab === 'talents' ? styles.hubTabBtnActive : ''}`}
              onClick={() => {
                audioRef.current?.play('uiClick', { minGapMs: 40 });
                setHubTab('talents');
              }}
            >
              <span>Таланты</span>
              <span className={styles.tabBadge}>
                {save.chosenTalents.length}/{TALENTS.length}
              </span>
              {hasTalentReady && <span className={styles.tabNotifyDot} />}
            </button>

            <button
              type="button"
              className={`${styles.hubTabBtn} ${hubTab === 'anvil' ? styles.hubTabBtnActive : ''}`}
              onClick={() => {
                audioRef.current?.play('uiClick', { minGapMs: 40 });
                setHubTab('anvil');
              }}
            >
              <GameSprite spriteKey="anvil" size={18} />
              <span>Наковальня</span>
              <span className={styles.tabBadge}>
                {save.craftedPickaxes.length}/{PICKAXES.length}
              </span>
              {hasCraftablePickaxe && <span className={styles.tabNotifyDot} />}
            </button>

            <button
              type="button"
              className={`${styles.hubTabBtn} ${hubTab === 'mine' ? styles.hubTabBtnActive : ''}`}
              onClick={() => {
                audioRef.current?.play('uiClick', { minGapMs: 40 });
                setMineElapsedDisplay(mineElapsedRef.current);
                setHubTab('mine');
              }}
            >
              <GameSprite spriteKey="mine" size={18} />
              <span>Шахта</span>
              <span className={styles.tabBadge}>
                {save.mine.unlocked ? 'Активна' : '500 з.'}
              </span>
            </button>

            <button
              type="button"
              className={`${styles.hubTabBtn} ${hubTab === 'artifacts' ? styles.hubTabBtnActive : ''}`}
              onClick={() => {
                audioRef.current?.play('uiClick', { minGapMs: 40 });
                setHubTab('artifacts');
              }}
            >
              <span>Артефакты</span>
              <span className={styles.tabBadge}>
                {save.foundArtifacts.length}/{ARTIFACTS.length}
              </span>
            </button>
          </nav>

          <div className={styles.hubViewport}>
            {hubTab === 'skillTree' && (
              <SkillTreeView save={save} stats={stats} onBuySkill={handleBuySkill} />
            )}
            {hubTab === 'talents' && (
              <TalentsView
                save={save}
                stats={stats}
                onUnlockTalentOffer={handleUnlockTalentOffer}
                onChooseTalent={handleChooseTalent}
              />
            )}
            {hubTab === 'anvil' && (
              <AnvilView
                save={save}
                onCraftPickaxe={handleCraftPickaxe}
                onEquipPickaxe={handleEquipPickaxe}
                onCyclePickaxeSkin={handleCyclePickaxeSkin}
                onStartCraftSound={() => audioRef.current?.play('crafting', { minGapMs: 320 })}
              />
            )}
            {hubTab === 'mine' && (
              <TheMineView
                save={saveForMineView}
                stats={stats}
                effectiveCycleTime={effectiveMineCycleTime}
                effectiveBarsPerCycle={effectiveMineBarsPerCycle}
                activeSignBuff={activeSignBuff}
                signRemainingSec={signRemainingSec}
                isSpeedBoostActive={mineSpeedMult > 1}
                lastMineDrop={lastMineDrop}
                onUnlockMine={handleUnlockMine}
                onUpgradeMineTime={handleUpgradeMineTime}
                onUpgradeMineBars={handleUpgradeMineBars}
              />
            )}
            {hubTab === 'artifacts' && <ArtifactsView save={save} stats={stats} />}
          </div>
        </div>
      )}

      {sessionSummary && screen === 'mining' && (
        <SessionSummaryModal
          summary={sessionSummary}
          save={save}
          stats={stats}
          onOpenHub={() => {
            setSessionSummary(null);
            simRef.current = null;
            setScreen('hub');
          }}
          onMineAgain={() => {
            setSessionSummary(null);
            startSession(false);
          }}
        />
      )}

      {screen === 'ending' && (
        <EndingOverlay
          save={save}
          onForgeDiamondPickaxe={handleForgeDiamondPickaxe}
          onContinueEndless={() => {
            simRef.current = null;
            setScreen('hub');
            setHubTab('skillTree');
          }}
        />
      )}

      {showStatsModal && (
        <StatsModal
          save={save}
          stats={stats}
          onClose={() => setShowStatsModal(false)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}
