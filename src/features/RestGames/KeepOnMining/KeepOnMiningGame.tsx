'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { AnvilView } from './AnvilView';
import { ArtifactsView } from './ArtifactsView';
import {
  ACHIEVEMENT_BY_ID,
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
  advancePassiveMineCycles,
  computeDerivedStats,
  computeEffectiveMineCycleTime,
  computeNextMineBarsMined,
  computeNextMineMaterialsPrice,
  computePickaxeCost,
  computeSkillNodePrice,
  createZeroOreRecord,
  evaluateAchievements,
  formatGameNumber,
  formatTimerClock,
  getEligibleTalents,
  getSkillLevel,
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
  computeWorldViewportTransform,
  MiningSessionSimulation,
  type SessionHudSnapshot,
} from './simulation';
import {
  SKILL_NODE_BY_ID,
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
  TalentId,
} from './types';
import styles from './KeepOnMiningGame.module.css';

type SessionPassiveMineLedger = {
  bars: Record<OreKind, number>;
  barsMinedTheMine: number;
  theMineDoubleTriggers: number;
  theMine2XTriggers: number;
};

function createEmptyPassiveMineLedger(): SessionPassiveMineLedger {
  return {
    bars: createZeroOreRecord(),
    barsMinedTheMine: 0,
    theMineDoubleTriggers: 0,
    theMine2XTriggers: 0,
  };
}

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

export function KeepOnMiningGame() {
  const dispatch = useAppDispatch();
  const accountId = useAppSelector((state) => state.auth.user?.id ?? null);
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));

  const [save, setSave] = useState<GameSaveData>(() => createDefaultSave());
  const [isHydrated, setIsHydrated] = useState(false);
  const [screen, setScreen] = useState<GameScreenMode>('menu');
  const [sessionRunId, setSessionRunId] = useState(0);
  const [hubTab, setHubTab] = useState<HubTabId>('skillTree');
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);
  const [hudSnapshot, setHudSnapshot] = useState<SessionHudSnapshot | null>(null);
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isEndingCeremonyPending, setIsEndingCeremonyPending] = useState(false);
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
  const activeAccountIdRef = useRef<string | number | null>(accountId);
  const hasLoadedInitialAccountRef = useRef(false);
  const isHydratedRef = useRef(false);
  const forgeTimeoutRef = useRef<number | null>(null);
  const mineElapsedRef = useRef(0);
  const mineSpeedMultRef = useRef(1);
  const activeSignBuffRef = useRef<ActiveSignBuff | null>(null);
  const hubTabRef = useRef<HubTabId>(hubTab);
  const screenRef = useRef<GameScreenMode>(screen);
  const sessionPassiveMineRef = useRef<SessionPassiveMineLedger>(createEmptyPassiveMineLedger());

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    hubTabRef.current = hubTab;
  }, [hubTab]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    const audio = new KeepOnMiningAudio();
    const initialSettings = saveRef.current.settings;
    audio.configure(initialSettings.sfxVolume, initialSettings.musicVolume, initialSettings.isMuted);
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
        persistKeepOnMiningSave(snapshot, activeAccountIdRef.current);
      }
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hasLoadedInitialAccountRef.current && isHydratedRef.current && saveRef.current.mine.unlocked) {
      const previousSnapshot = cloneSave(saveRef.current);
      previousSnapshot.mine.elapsed = mineElapsedRef.current;
      persistKeepOnMiningSave(previousSnapshot, activeAccountIdRef.current);
    }

    const isAccountSwitch =
      hasLoadedInitialAccountRef.current && activeAccountIdRef.current !== accountId;
    activeAccountIdRef.current = accountId;
    hasLoadedInitialAccountRef.current = true;

    const loadedSave = loadKeepOnMiningSave(accountId);
    simRef.current = null;
    sessionPassiveMineRef.current = createEmptyPassiveMineLedger();
    saveRef.current = loadedSave;
    setSave(loadedSave);
    mineElapsedRef.current = loadedSave.mine.elapsed;
    setMineElapsedDisplay(loadedSave.mine.elapsed);
    mineSpeedMultRef.current = 1;
    setMineSpeedMult(1);
    activeSignBuffRef.current = null;
    setActiveSignBuff(null);
    setSignRemainingSec(0);
    setLastMineDrop(null);
    setSessionSummary(null);
    setHudSnapshot(null);
    setIsEndingCeremonyPending(false);
    if (isAccountSwitch) {
      setScreen('menu');
    }
    audioRef.current?.configure(
      loadedSave.settings.sfxVolume,
      loadedSave.settings.musicVolume,
      loadedSave.settings.isMuted,
    );
    isHydratedRef.current = true;
    setIsHydrated(true);
  }, [accountId]);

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
      for (const achievementId of newlyUnlocked) {
        const achievementDefinition = ACHIEVEMENT_BY_ID[achievementId];
        if (achievementDefinition) {
          toast.success(`Достижение: ${achievementDefinition.ruTitle}`, {
            description: achievementDefinition.ruDesc,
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
    persistKeepOnMiningSave(nextSave, activeAccountIdRef.current);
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

  const effectiveMineCycleTime = useMemo(
    () => computeEffectiveMineCycleTime(save, stats, mineSpeedMult, activeSignBuff),
    [activeSignBuff, mineSpeedMult, save, stats],
  );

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

      if (!current.mine.unlocked) {
        return;
      }

      const currentStats = computeDerivedStats(current);
      const currentBuff = activeSignBuffRef.current;
      const cycleTime = computeEffectiveMineCycleTime(
        current,
        currentStats,
        mineSpeedMultRef.current,
        currentBuff,
      );

      mineElapsedRef.current += elapsedSec;
      const completedCycles = Math.floor(mineElapsedRef.current / cycleTime);
      if (completedCycles > 0) {
        const advanceResult = advancePassiveMineCycles(
          current,
          currentStats,
          mineElapsedRef.current,
          mineSpeedMultRef.current,
          currentBuff,
        );
        mineElapsedRef.current = advanceResult.remainingElapsed;

        const nextSave = cloneSave(current);
        for (const ore of ORE_ORDER) {
          nextSave.bars[ore] += advanceResult.barsByOre[ore];
        }
        nextSave.stats.barsMinedTheMine += advanceResult.totalBarsAwarded;
        nextSave.stats.theMineDoubleTriggers += advanceResult.doubleTriggers;
        nextSave.stats.theMine2XTriggers += advanceResult.speed2XTriggers;
        nextSave.mine.elapsed = mineElapsedRef.current;

        const isSessionActive =
          simRef.current !== null && simRef.current.phase !== 'finished';
        if (isSessionActive) {
          for (const ore of ORE_ORDER) {
            sessionPassiveMineRef.current.bars[ore] += advanceResult.barsByOre[ore];
          }
          sessionPassiveMineRef.current.barsMinedTheMine += advanceResult.totalBarsAwarded;
          sessionPassiveMineRef.current.theMineDoubleTriggers += advanceResult.doubleTriggers;
          sessionPassiveMineRef.current.theMine2XTriggers += advanceResult.speed2XTriggers;
        }

        mineSpeedMultRef.current = advanceResult.nextSpeedMultiplier;
        setMineSpeedMult(advanceResult.nextSpeedMultiplier);
        if (advanceResult.lastDrop) {
          setLastMineDrop(advanceResult.lastDrop);
        }
        if (screenRef.current === 'hub' && hubTabRef.current === 'mine') {
          audioRef.current?.play('coins', { minGapMs: 180, volume: 0.45 });
        }
        commitSave(nextSave);
      }
      if (screenRef.current === 'hub' && hubTabRef.current === 'mine') {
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

    const syncIntervalWithVisibility = () => {
      if (document.hidden) {
        stopInterval();
      } else {
        startInterval();
      }
    };

    startInterval();
    document.addEventListener('visibilitychange', syncIntervalWithVisibility);

    return () => {
      stopInterval();
      document.removeEventListener('visibilitychange', syncIntervalWithVisibility);
    };
  }, [commitSave, isHydrated]);

  const startMiningSession = useCallback(
    (isBigRockMode: boolean) => {
      unlockAudio();
      const audio = audioRef.current ?? new KeepOnMiningAudio();
      audioRef.current = audio;
      sessionPassiveMineRef.current = createEmptyPassiveMineLedger();
      const workingSave = cloneSave(saveRef.current);
      workingSave.mine.elapsed = mineElapsedRef.current;
      const simulation = new MiningSessionSimulation(workingSave, audio, isBigRockMode);
      simRef.current = simulation;
      setSessionSummary(null);
      setHudSnapshot(simulation.getHudSnapshot());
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
    const { scale, offsetX, offsetY } = computeWorldViewportTransform(canvas.width, canvas.height);
    if (scale <= 0) {
      return;
    }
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

  const isMenuCoveredByModal = screen === 'menu' && (isStatsModalOpen || isSettingsModalOpen);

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
      if (screen === 'menu' && isMenuCoveredByModal) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderMenuBackgroundPreview(ctx, canvas.width, canvas.height, performance.now() / 1000, currentDpr);
        }
      } else if (screen !== 'menu' && simRef.current && simRef.current.phase === 'finished') {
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
    let completedSimulation: MiningSessionSimulation | null = null;

    const shouldRunAnimationLoop = () => {
      if (document.hidden || isMenuCoveredByModal) {
        return false;
      }
      return screen === 'menu' || (simRef.current !== null && simRef.current.phase !== 'finished');
    };

    const stopAnimationLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const renderAnimationFrame = (now: number) => {
      rafId = 0;
      if (!shouldRunAnimationLoop()) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        if (screen === 'menu') {
          renderMenuBackgroundPreview(ctx, canvas.width, canvas.height, now / 1000, currentDpr);
        } else if (simRef.current) {
          const activeSimulation = simRef.current;
          if (activeSimulation.phase !== 'finished') {
            activeSimulation.step(dt);
            renderMiningWorld(ctx, canvas.width, canvas.height, activeSimulation);

            hudSyncClock += dt;
            if (hudSyncClock >= 0.06) {
              hudSyncClock = 0;
              setHudSnapshot(activeSimulation.getHudSnapshot());
            }
          }

          if (activeSimulation.phase === 'finished' && completedSimulation !== activeSimulation) {
            completedSimulation = activeSimulation;
            renderMiningWorld(ctx, canvas.width, canvas.height, activeSimulation);
            setHudSnapshot(activeSimulation.getHudSnapshot());
            const finalizedSave = cloneSave(activeSimulation.save);
            const passiveLedger = sessionPassiveMineRef.current;
            for (const ore of ORE_ORDER) {
              finalizedSave.bars[ore] += passiveLedger.bars[ore];
            }
            finalizedSave.stats.barsMinedTheMine += passiveLedger.barsMinedTheMine;
            finalizedSave.stats.theMineDoubleTriggers += passiveLedger.theMineDoubleTriggers;
            finalizedSave.stats.theMine2XTriggers += passiveLedger.theMine2XTriggers;
            finalizedSave.mine.elapsed = mineElapsedRef.current;
            finalizedSave.settings = { ...saveRef.current.settings };
            sessionPassiveMineRef.current = createEmptyPassiveMineLedger();

            const didBreakBigRock = activeSimulation.isBigRockBroken();
            if (didBreakBigRock) {
              if (!finalizedSave.craftedPickaxes.includes(14)) {
                finalizedSave.craftedPickaxes.push(14);
              }
              finalizedSave.equippedPickaxeId = 14;
              finalizedSave.isEndingCompleted = true;
              setIsEndingCeremonyPending(true);
            }

            commitSave(finalizedSave);
            const score = finalizedSave.stats.totalRocksMined;
            if (isAuthenticated && score > 0) {
              void dispatch(
                requestLeaderboard({
                  game: 'kopatel',
                  score,
                }),
              );
            }
            if (didBreakBigRock) {
              audioRef.current?.play('artifactFound', { minGapMs: 100 });
              setScreen('ending');
            } else {
              const summary = activeSimulation.getSummary();
              if (summary) {
                setSessionSummary(summary);
              }
            }
          }
        }
      }

      if (shouldRunAnimationLoop()) {
        rafId = requestAnimationFrame(renderAnimationFrame);
      }
    };

    const startAnimationLoop = () => {
      if (rafId !== 0 || !shouldRunAnimationLoop()) {
        return;
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderAnimationFrame);
    };

    const syncAnimationWithVisibility = () => {
      if (document.hidden) {
        stopAnimationLoop();
      } else {
        startAnimationLoop();
      }
    };
    document.addEventListener('visibilitychange', syncAnimationWithVisibility);

    startAnimationLoop();

    return () => {
      cancelAnimationFrame(initialTargetsRaf);
      stopAnimationLoop();
      document.removeEventListener('visibilitychange', syncAnimationWithVisibility);
      observer.disconnect();
    };
  }, [commitSave, dispatch, isAuthenticated, isMenuCoveredByModal, screen, sessionRunId, syncOreHudTargets]);

  const updateCanvasPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const activeSimulation = simRef.current;
    if (!canvas || !activeSimulation) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, rect.width);
    const px = (event.clientX - rect.left) * dpr;
    const py = (event.clientY - rect.top) * dpr;
    const { scale, offsetX, offsetY } = computeWorldViewportTransform(canvas.width, canvas.height);
    if (scale <= 0) {
      return;
    }
    const wx = (px - offsetX) / scale;
    const wy = (py - offsetY) / scale;
    activeSimulation.setPointer(wx, wy, true);
  };

  const purchaseSkillNode = useCallback(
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

  const unlockTalentOffer = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (
      current.pendingTalentOffer.length > 0 ||
      current.chosenTalents.length >= TALENTS.length ||
      current.totalTalentPoints < current.newTalentsPrice ||
      getEligibleTalents(current).length === 0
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

  const selectTalentCard = useCallback(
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

  const craftPickaxe = useCallback(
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

  const equipPickaxe = useCallback(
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

  const cyclePickaxeSkin = useCallback(
    (pickaxeId: number, direction: -1 | 1) => {
      unlockAudio();
      const pickaxe = PICKAXE_BY_ID[pickaxeId];
      if (!pickaxe || pickaxe.skinSprites.length <= 1) {
        return;
      }
      const nextSave = cloneSave(saveRef.current);
      const rawIndex = nextSave.pickaxeSkins[pickaxeId];
      const total = pickaxe.skinSprites.length;
      const currentIdx =
        typeof rawIndex === 'number' && Number.isFinite(rawIndex)
          ? Math.max(0, Math.min(total - 1, Math.trunc(rawIndex)))
          : 0;
      nextSave.pickaxeSkins[pickaxeId] = (currentIdx + direction + total) % total;
      audioRef.current?.play('uiClick', { minGapMs: 40 });
      commitSave(nextSave);
    },
    [commitSave, unlockAudio],
  );

  const unlockPassiveMine = useCallback(() => {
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

  const upgradePassiveMineSpeed = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (
      !current.mine.unlocked ||
      current.mine.miningTime <= 0.5 ||
      current.bars.gold < current.mine.mineTimePrice
    ) {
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

  const upgradePassiveMineYield = useCallback(() => {
    unlockAudio();
    const current = saveRef.current;
    if (!current.mine.unlocked || current.bars.gold < current.mine.mineMaterialsPrice) {
      audioRef.current?.play('cantAfford', { minGapMs: 80 });
      return;
    }
    const nextSave = cloneSave(current);
    nextSave.bars.gold -= nextSave.mine.mineMaterialsPrice;
    nextSave.mine.barsMined = computeNextMineBarsMined(nextSave.mine.barsMined);
    nextSave.mine.mineMaterialsPrice = computeNextMineMaterialsPrice(
      nextSave.mine.mineMaterialsPrice,
    );
    audioRef.current?.play('upgradeAppear', { minGapMs: 60 });
    commitSave(nextSave);
  }, [commitSave, unlockAudio]);

  const forgeDiamondPickaxe = useCallback(() => {
    unlockAudio();
    setIsEndingCeremonyPending(false);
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

  const updateGameSettings = useCallback(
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

  const resetGameSave = useCallback(() => {
    const freshSave = clearKeepOnMiningSave(activeAccountIdRef.current);
    mineElapsedRef.current = 0;
    mineSpeedMultRef.current = 1;
    activeSignBuffRef.current = null;
    sessionPassiveMineRef.current = createEmptyPassiveMineLedger();
    setMineElapsedDisplay(0);
    setMineSpeedMult(1);
    setActiveSignBuff(null);
    setSignRemainingSec(0);
    setLastMineDrop(null);
    setSessionSummary(null);
    setHudSnapshot(null);
    setIsEndingCeremonyPending(false);
    simRef.current = null;
    saveRef.current = freshSave;
    setSave(freshSave);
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

  const hasTalentReady = useMemo(() => {
    if (save.pendingTalentOffer.length > 0) {
      return true;
    }
    return (
      save.chosenTalents.length < TALENTS.length &&
      save.totalTalentPoints >= save.newTalentsPrice &&
      getEligibleTalents(save).length > 0
    );
  }, [save]);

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
                    startMiningSession(false);
                  }
                }}
              >
                {hasProgress ? 'Продолжить добычу' : 'Начать игру'}
              </button>

              {hasProgress && (
                <button
                  type="button"
                  className={styles.goldActionBtn}
                  onClick={() => startMiningSession(false)}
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
                    setIsStatsModalOpen(true);
                  }}
                >
                  Статистика и рейтинг
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    unlockAudio();
                    setIsSettingsModalOpen(true);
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
            <div className={styles.miningLeftCluster}>
              {!hudSnapshot.isBigRockMode && (
                <div ref={orePanelRef} className={styles.miningOrePanel}>
                  {stats.unlockedOres.map((ore) => {
                    const oreDefinition = ORE_BY_KIND[ore];
                    const isPulsing = (hudSnapshot.orePulseTimers[ore] ?? 0) > 0;
                    return (
                      <div
                        key={ore}
                        className={`${styles.oreChip} ${isPulsing ? styles.oreChipPulsing : ''}`}
                        style={{ color: oreDefinition.color }}
                      >
                        <span
                          ref={(iconElement) => {
                            oreChipIconRefs.current[ore] = iconElement;
                          }}
                          style={{ display: 'inline-flex', alignItems: 'center' }}
                        >
                          <GameSprite spriteKey={oreDefinition.oreSprite} size={18} alt={oreDefinition.ruName} />
                        </span>
                        <span>{formatGameNumber(hudSnapshot.oresGathered[ore])}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className={styles.activeBuffsRow}>
                {hudSnapshot.potions.activeKinds.map((kind) => {
                  const potionDefinition = POTION_BY_KIND[kind];
                  return (
                    <span key={kind} className={styles.buffPill} style={{ borderColor: potionDefinition.color }}>
                      <GameSprite spriteKey={potionDefinition.sprite} size={16} alt={potionDefinition.ruName} />
                      <span>{potionDefinition.ruName}</span>
                    </span>
                  );
                })}
                {hudSnapshot.isGoldenCursor && (
                  <span className={styles.buffPill} style={{ borderColor: 'var(--warning)', color: 'var(--warning-soft-foreground)' }}>
                    Мидас
                  </span>
                )}
                {hudSnapshot.flowersCount > 0 && (
                  <span className={styles.buffPill} style={{ borderColor: 'var(--success)', color: 'var(--success-soft-foreground)' }}>
                    Цветы +{(hudSnapshot.flowersCount * 1.5).toFixed(1)}% XP
                  </span>
                )}
                {hudSnapshot.isEnergyActive && (
                  <span className={styles.buffPill} style={{ borderColor: 'var(--success)', color: 'var(--success-soft-foreground)' }}>
                    Энергетик 2X
                  </span>
                )}
                {hudSnapshot.isInflateActive && (
                  <span className={styles.buffPill} style={{ borderColor: 'var(--ag-accent)', color: 'var(--ag-accent)' }}>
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
                  <span style={{ color: 'var(--muted)' }}>Таланты: <strong style={{ color: 'var(--foreground)' }}>{hudSnapshot.totalTalentPoints}</strong></span>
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
                  onClick={() => updateGameSettings({ isMuted: !save.settings.isMuted })}
                >
                  {save.settings.isMuted ? 'Звук: выкл' : 'Звук: вкл'}
                </button>
                {hudSnapshot.isBigRockMode ? (
                  <button
                    type="button"
                    className={styles.hudMiniBtn}
                    onClick={() => {
                      sessionPassiveMineRef.current = createEmptyPassiveMineLedger();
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
                const oreDefinition = ORE_BY_KIND[ore];
                return (
                  <div key={ore} className={styles.barBadge} title={oreDefinition.ruName}>
                    <GameSprite spriteKey={oreDefinition.barSprite} size={22} alt={oreDefinition.ruName} />
                    <span style={{ color: oreDefinition.color }}>{formatGameNumber(save.bars[ore])}</span>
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
                onClick={() => setIsStatsModalOpen(true)}
              >
                Статистика
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                style={{ padding: '0.42rem 0.7rem' }}
                onClick={() => setIsSettingsModalOpen(true)}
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
                  onClick={() => startMiningSession(true)}
                >
                  <GameSprite spriteKey="diamond" size={18} alt="Большой Камень" />
                  Большой Камень
                </button>
              )}
              <button
                type="button"
                className={styles.primaryActionBtn}
                style={{ padding: '0.52rem 1.15rem', fontSize: 'var(--text-sm)' }}
                onClick={() => startMiningSession(false)}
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
              <SkillTreeView save={save} stats={stats} onBuySkill={purchaseSkillNode} />
            )}
            {hubTab === 'talents' && (
              <TalentsView
                save={save}
                stats={stats}
                onUnlockTalentOffer={unlockTalentOffer}
                onChooseTalent={selectTalentCard}
              />
            )}
            {hubTab === 'anvil' && (
              <AnvilView
                save={save}
                onCraftPickaxe={craftPickaxe}
                onEquipPickaxe={equipPickaxe}
                onCyclePickaxeSkin={cyclePickaxeSkin}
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
                onUnlockMine={unlockPassiveMine}
                onUpgradeMineTime={upgradePassiveMineSpeed}
                onUpgradeMineBars={upgradePassiveMineYield}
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
            startMiningSession(false);
          }}
        />
      )}

      {screen === 'ending' && (
        <EndingOverlay
          save={save}
          initialCeremonyPending={isEndingCeremonyPending}
          onForgeDiamondPickaxe={forgeDiamondPickaxe}
          onContinueEndless={() => {
            setIsEndingCeremonyPending(false);
            simRef.current = null;
            setScreen('hub');
            setHubTab('skillTree');
          }}
        />
      )}

      {isStatsModalOpen && (
        <StatsModal
          save={save}
          stats={stats}
          onClose={() => setIsStatsModalOpen(false)}
        />
      )}

      {isSettingsModalOpen && (
        <SettingsModal
          settings={save.settings}
          onUpdateSettings={updateGameSettings}
          onResetSave={resetGameSave}
          onClose={() => setIsSettingsModalOpen(false)}
        />
      )}
    </div>
  );
}
