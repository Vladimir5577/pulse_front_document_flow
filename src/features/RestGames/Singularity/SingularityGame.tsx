'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import {
  ArrowRight,
  ArrowsRotateLeft,
  ChevronsCollapseUpRight,
  ChevronsExpandUpRight,
  CircleQuestion,
  Compass,
  Gear,
  LayoutSideContentRight,
  Lock,
  Moon,
  Pause,
  Play,
  Sun,
  Volume,
  VolumeOff,
} from '@gravity-ui/icons';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from '../Leaderboard';
import { CONSTELLATION_NODES, EPOCHS, MILESTONES } from './balanceData';
import { ConstellationMap } from './ConstellationMap';
import {
  computeEpochNodeMasteryRatio,
  computeEpochResonanceMultiplier,
  formatBigNumber,
  formatDuration,
  getLitIndex,
  recommendNodes,
  resolveStats,
} from './formulas';
import {
  DEFAULT_PULSE_CANVAS_PALETTE,
  computeCanvasScale,
  readPulseCanvasPalette,
  renderIdlePreview,
  renderSimulation,
} from './renderer';
import { RunSimulation } from './simulation';
import styles from './SingularityGame.module.css';
import { SingularityAudio } from './sound';
import {
  applyRunSettlement,
  buyConstellationNode,
  createDefaultSave,
  loadSingularitySave,
  markOnboardingCompleted,
  persistSingularitySave,
} from './storage';
import type {
  HudSnapshot,
  PulseCanvasPalette,
  RunPhase,
  RunSummarySnapshot,
  SingularitySaveData,
  SingularitySettings,
} from './types';

function createIdleHudSnapshot(save: SingularitySaveData): HudSnapshot {
  const milestoneIndex = save.selectedMilestoneIndex;
  const milestone = MILESTONES[milestoneIndex] ?? MILESTONES[0];
  const stats = resolveStats(
    save.purchasedNodes,
    save.purchasedCores,
    milestoneIndex,
    save.prevFinalMass,
  );
  return {
    phase: 'idle',
    countdownLeft: 0,
    timeLeft: stats.baseTimeTotal,
    totalTime: stats.baseTimeTotal,
    milestoneIndex,
    milestoneId: milestone.id,
    epochIndex: milestoneIndex,
    epochId: `E${milestoneIndex}`,
    epochName: milestone.displayName,
    mass: stats.startMass,
    peakMass: stats.startMass,
    nextThreshold: milestone.growthThresholds[0] ?? 1000,
    prevThreshold: stats.startMass,
    growthIndex: 0,
    growthTotal: milestone.growthThresholds.length,
    wonMilestone: false,
    runStardust: 0,
    runGold: 0,
    runDiamond: 0,
    chainCount: 0,
    chainMult: 1,
    maxChain: 0,
    kills: 0,
    speedFrac: 0,
    buffs: [],
    bannerText: null,
    m9Laws: [],
    targetCount: milestone.sessionFieldSize,
    fragmentCount: 0,
    graceLeft: 0,
    transitionLabel: null,
    transitionProgress: 0,
  };
}

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function SingularityGame() {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));
  const accountKey = currentUserId !== null ? String(currentUserId) : null;

  const [save, setSave] = useState<SingularitySaveData>(() => createDefaultSave());
  const [isHydrated, setIsHydrated] = useState(false);
  const [isConstellationOpen, setIsConstellationOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isResetConfirmVisible, setIsResetConfirmVisible] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);
  const [lastSummary, setLastSummary] = useState<RunSummarySnapshot | null>(null);
  const [leaderboardSaveState, setLeaderboardSaveState] = useState<
    'idle' | 'pending' | 'saved' | 'record' | 'error'
  >('idle');
  const [hud, setHud] = useState<HudSnapshot>(() => createIdleHudSnapshot(createDefaultSave()));

  const stageContainerRef = useRef<HTMLElement | null>(null);
  const activeFullscreenElementRef = useRef<HTMLElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 960, height: 540 });
  const simRef = useRef<RunSimulation | null>(null);
  const saveRef = useRef<SingularitySaveData>(save);
  const accountKeyRef = useRef<string | null>(accountKey);
  const paletteRef = useRef<PulseCanvasPalette>(DEFAULT_PULSE_CANVAS_PALETTE);
  const audioRef = useRef<SingularityAudio | null>(null);
  const pointerRef = useRef<{
    active: boolean;
    down: boolean;
    screenX: number;
    screenY: number;
  }>({ active: false, down: false, screenX: 0, screenY: 0 });
  const keysRef = useRef<Set<string>>(new Set());

  const isFullscreen = isNativeFullscreen || isFallbackFullscreen;

  useEffect(() => {
    const audio = new SingularityAudio();
    audioRef.current = audio;
    paletteRef.current = readPulseCanvasPalette();
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    accountKeyRef.current = accountKey;
    const loaded = loadSingularitySave(accountKey);
    simRef.current = null;
    saveRef.current = loaded;
    setSave(loaded);
    setHud(createIdleHudSnapshot(loaded));
    setLastSummary(null);
    setLeaderboardSaveState('idle');
    setIsOnboardingOpen(!loaded.hasCompletedOnboarding && loaded.totalRuns === 0);
    audioRef.current?.setEnabled(loaded.settings.soundEnabled);
    setIsHydrated(true);
  }, [accountKey]);

  useEffect(() => {
    saveRef.current = save;
    audioRef.current?.setEnabled(save.settings.soundEnabled);
  }, [save]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncPalette = () => {
      paletteRef.current = readPulseCanvasPalette();
    };
    const observer = new MutationObserver(syncPalette);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-theme-family', 'style'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const initialStageElement = stageContainerRef.current;
    const syncNativeFullscreen = () => {
      const stageElement = stageContainerRef.current;
      const active = Boolean(stageElement && document.fullscreenElement === stageElement);
      activeFullscreenElementRef.current = active ? stageElement : null;
      setIsNativeFullscreen(active);
      if (active) {
        setIsFallbackFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', syncNativeFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFullscreen);
      const activeElement = activeFullscreenElementRef.current ?? initialStageElement;
      if (activeElement && document.fullscreenElement === activeElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
      activeFullscreenElementRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!isFallbackFullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isFallbackFullscreen]);

  const syncCanvasDimensions = useCallback(() => {
    const wrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const rect = wrap.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    canvasSizeRef.current = { width, height };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
  }, []);

  const drawStaticArenaFrame = useCallback((timestampMs: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width: logicalWidth, height: logicalHeight } = canvasSizeRef.current;
    if (logicalWidth <= 0 || logicalHeight <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(logicalWidth * dpr));
    const pixelHeight = Math.max(1, Math.round(logicalHeight * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const currentSave = saveRef.current;
    const sim = simRef.current;
    ctx.save();
    ctx.scale(dpr, dpr);
    if (sim) {
      renderSimulation(
        ctx,
        logicalWidth,
        logicalHeight,
        sim,
        paletteRef.current,
        currentSave.settings,
      );
    } else {
      renderIdlePreview(
        ctx,
        logicalWidth,
        logicalHeight,
        currentSave.selectedMilestoneIndex,
        paletteRef.current,
        currentSave.settings.reducedEffects,
        timestampMs * 0.001,
        currentSave.settings.darkArenaBackdrop,
      );
    }
    ctx.restore();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    syncCanvasDimensions();
    drawStaticArenaFrame(performance.now());
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      syncCanvasDimensions();
      drawStaticArenaFrame(performance.now());
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [
    isHydrated,
    isFullscreen,
    isSidebarCollapsed,
    isConstellationOpen,
    syncCanvasDimensions,
    drawStaticArenaFrame,
  ]);

  const affordableCount = useMemo(() => recommendNodes(save, 99).length, [save]);
  const litIndex = useMemo(() => getLitIndex(save.purchasedCores), [save.purchasedCores]);
  const selectedEpochMasteryPct = useMemo(
    () => Math.round(computeEpochNodeMasteryRatio(save.purchasedNodes, save.selectedMilestoneIndex) * 100),
    [save.purchasedNodes, save.selectedMilestoneIndex],
  );
  const selectedEpochResonance = useMemo(
    () => computeEpochResonanceMultiplier(save.purchasedNodes, save.selectedMilestoneIndex),
    [save.purchasedNodes, save.selectedMilestoneIndex],
  );

  const submitScoreToLeaderboard = useCallback(
    async (score: number) => {
      if (!isAuthenticated || score <= 0) return;
      setLeaderboardSaveState('pending');
      try {
        const result = await dispatch(
          requestLeaderboard({ game: 'singularity', score }),
        ).unwrap();
        setLeaderboardSaveState(result.newRecord ? 'record' : 'saved');
      } catch {
        setLeaderboardSaveState('error');
      }
    },
    [dispatch, isAuthenticated],
  );

  const pauseActiveRun = useCallback(() => {
    const sim = simRef.current;
    if (sim && sim.phase === 'playing') {
      sim.phase = 'paused';
      setHud(sim.getSnapshot());
    }
  }, []);

  const enterArenaFullscreen = useCallback(async () => {
    const stageElement = stageContainerRef.current;
    if (!stageElement || typeof stageElement.requestFullscreen !== 'function') {
      setIsFallbackFullscreen(true);
      return;
    }
    try {
      await Promise.race([
        stageElement.requestFullscreen(),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 180);
        }),
      ]);
    } catch {
      setIsFallbackFullscreen(true);
      return;
    }
    if (document.fullscreenElement !== stageElement) {
      setIsFallbackFullscreen(true);
    } else {
      activeFullscreenElementRef.current = stageElement;
    }
  }, []);

  const exitArenaFullscreen = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
    setIsFallbackFullscreen(false);
  }, []);

  const toggleArenaFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitArenaFullscreen();
    } else {
      void enterArenaFullscreen();
    }
  }, [isFullscreen, exitArenaFullscreen, enterArenaFullscreen]);

  const startEpochRun = useCallback(
    (overrideMilestoneIndex?: number) => {
      const currentSave = saveRef.current;
      const targetMilestoneIndex = overrideMilestoneIndex ?? currentSave.selectedMilestoneIndex;
      if (
        overrideMilestoneIndex !== undefined &&
        overrideMilestoneIndex !== currentSave.selectedMilestoneIndex
      ) {
        setSave((prev) => {
          if (overrideMilestoneIndex > prev.bestMilestoneIndex) return prev;
          const next = { ...prev, selectedMilestoneIndex: overrideMilestoneIndex };
          persistSingularitySave(next, accountKeyRef.current);
          return next;
        });
      }
      audioRef.current?.unlock();
      setIsConstellationOpen(false);
      setIsSettingsOpen(false);
      setLastSummary(null);
      setLeaderboardSaveState('idle');

      const sim = new RunSimulation(currentSave, targetMilestoneIndex, {
        onSound: (type, pitch) => {
          audioRef.current?.play(type, pitch);
        },
        onFinish: (summary, meta) => {
          setLastSummary(summary);
          setIsOnboardingOpen(false);
          setSave((prev) => {
            const { nextSave } = applyRunSettlement(
              prev,
              summary,
              meta.nextDiamondState,
              meta.nextGoldFraction,
              meta.nextDiamondFraction,
              accountKeyRef.current,
            );
            return nextSave;
          });
          if (isAuthenticated && summary.totalScore > 0) {
            void submitScoreToLeaderboard(summary.totalScore);
          }
        },
      });
      simRef.current = sim;
      setHud(sim.getSnapshot());
    },
    [isAuthenticated, submitScoreToLeaderboard],
  );

  const toggleRunPause = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    if (sim.phase === 'playing') {
      sim.phase = 'paused';
      setHud(sim.getSnapshot());
    } else if (sim.phase === 'paused') {
      sim.phase = 'playing';
      setHud(sim.getSnapshot());
    }
  }, []);

  const selectMilestoneEpoch = useCallback((milestoneIndex: number) => {
    setSave((prev) => {
      if (milestoneIndex > prev.bestMilestoneIndex) return prev;
      const next = { ...prev, selectedMilestoneIndex: milestoneIndex };
      persistSingularitySave(next, accountKeyRef.current);
      if (!simRef.current || simRef.current.phase === 'idle' || simRef.current.phase === 'finished') {
        simRef.current = null;
        setLastSummary(null);
        setHud(createIdleHudSnapshot(next));
      }
      return next;
    });
  }, []);

  const purchaseConstellationNode = useCallback((nodeId: string) => {
    setSave((prev) => {
      const result = buyConstellationNode(prev, nodeId, accountKeyRef.current);
      if (result.ok) {
        audioRef.current?.playPurchase();
        if (!simRef.current || simRef.current.phase === 'idle' || simRef.current.phase === 'finished') {
          setHud(createIdleHudSnapshot(result.nextSave));
        }
      }
      return result.nextSave;
    });
  }, []);

  const updateGameSettings = useCallback((patch: Partial<SingularitySettings>) => {
    setSave((prev) => {
      const next: SingularitySaveData = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      persistSingularitySave(next, accountKeyRef.current);
      if (simRef.current && patch.reducedEffects !== undefined) {
        simRef.current.reducedEffects = patch.reducedEffects;
      }
      return next;
    });
  }, []);

  const dismissOnboardingGuide = useCallback(() => {
    setIsOnboardingOpen(false);
    setSave((prev) => markOnboardingCompleted(prev, accountKeyRef.current));
  }, []);

  const resetCampaignProgress = useCallback(() => {
    const fresh = createDefaultSave();
    persistSingularitySave(fresh, accountKeyRef.current);
    simRef.current = null;
    setSave(fresh);
    setHud(createIdleHudSnapshot(fresh));
    setLastSummary(null);
    setLeaderboardSaveState('idle');
    setIsOnboardingOpen(true);
    setIsResetConfirmVisible(false);
    setIsSettingsOpen(false);
  }, []);

  const openConstellationView = useCallback(() => {
    pauseActiveRun();
    setIsSettingsOpen(false);
    setIsConstellationOpen((prev) => !prev);
  }, [pauseActiveRun]);

  const openSettingsOverlay = useCallback(() => {
    pauseActiveRun();
    if (!isFullscreen) {
      setIsConstellationOpen(false);
    }
    setIsSettingsOpen((prev) => !prev);
  }, [pauseActiveRun, isFullscreen]);

  useEffect(() => {
    const clearActiveInputs = () => {
      keysRef.current.clear();
      pointerRef.current.active = false;
      pointerRef.current.down = false;
    };
    const onVisibilityChange = () => {
      const hidden = document.hidden;
      setIsDocumentHidden(hidden);
      if (hidden) {
        clearActiveInputs();
        pauseActiveRun();
      }
    };
    setIsDocumentHidden(document.hidden);
    const onWindowBlur = () => {
      clearActiveInputs();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [pauseActiveRun]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableEventTarget(event.target)) return;

      if (
        event.code === 'KeyF' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.repeat
      ) {
        event.preventDefault();
        toggleArenaFullscreen();
        return;
      }

      if (event.code === 'Escape') {
        if (isSettingsOpen) {
          event.preventDefault();
          setIsSettingsOpen(false);
          return;
        }
        if (isConstellationOpen) {
          event.preventDefault();
          setIsConstellationOpen(false);
          return;
        }
        if (isFallbackFullscreen) {
          event.preventDefault();
          setIsFallbackFullscreen(false);
          return;
        }
        if (isNativeFullscreen) {
          return;
        }
        if (simRef.current && (simRef.current.phase === 'playing' || simRef.current.phase === 'paused')) {
          event.preventDefault();
          toggleRunPause();
        }
        return;
      }

      if (isConstellationOpen) return;

      if (
        event.code === 'Space' &&
        simRef.current &&
        (simRef.current.phase === 'playing' || simRef.current.phase === 'paused')
      ) {
        event.preventDefault();
        toggleRunPause();
      }
      keysRef.current.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    isConstellationOpen,
    isSettingsOpen,
    isFallbackFullscreen,
    isNativeFullscreen,
    toggleArenaFullscreen,
    toggleRunPause,
  ]);

  const isSimulationStaticPhase = hud.phase === 'paused' || hud.phase === 'finished';
  const shouldRunArenaAnimationLoop =
    isHydrated &&
    !isDocumentHidden &&
    !isSettingsOpen &&
    !isConstellationOpen &&
    !isSimulationStaticPhase;

  useEffect(() => {
    if (!isHydrated || isDocumentHidden || isConstellationOpen) return;
    if (!shouldRunArenaAnimationLoop) {
      drawStaticArenaFrame(performance.now());
      return;
    }

    let animationFrameId = 0;
    let isCancelled = false;
    let lastTimestamp = performance.now();
    let hudSyncAccumulator = 0;

    const renderFrame = (timestamp: number) => {
      if (isCancelled || document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastTimestamp) / 1000));
      lastTimestamp = timestamp;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width: logicalWidth, height: logicalHeight } = canvasSizeRef.current;
      if (logicalWidth <= 0 || logicalHeight <= 0) {
        animationFrameId = window.requestAnimationFrame(renderFrame);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.max(1, Math.round(logicalWidth * dpr));
      const pixelHeight = Math.max(1, Math.round(logicalHeight * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sim = simRef.current;
      const currentSave = saveRef.current;

      if (sim) {
        if (sim.phase === 'paused' || sim.phase === 'finished') {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderSimulation(
            ctx,
            logicalWidth,
            logicalHeight,
            sim,
            paletteRef.current,
            currentSave.settings,
          );
          ctx.restore();
          return;
        }

        const scale = computeCanvasScale(logicalWidth, logicalHeight);
        const pointer = pointerRef.current;
        const isFollowActive =
          currentSave.settings.pointerControl === 'follow' ? pointer.active : pointer.down;
        const targetWorldX =
          sim.camX + (pointer.screenX - logicalWidth * 0.5) / Math.max(0.1, scale);
        const targetWorldY =
          sim.camY + (pointer.screenY - logicalHeight * 0.5) / Math.max(0.1, scale);

        const pressedKeys = keysRef.current;
        let moveX = 0;
        let moveY = 0;
        if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) moveX -= 1;
        if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) moveX += 1;
        if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) moveY -= 1;
        if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) moveY += 1;

        const previousPhase = sim.phase;
        sim.step(dt, {
          pointerActive: isFollowActive,
          targetWorldX,
          targetWorldY,
          moveX,
          moveY,
        });

        const nextPhase = sim.phase as RunPhase;
        const reachedStaticPhase = nextPhase === 'paused' || nextPhase === 'finished';
        hudSyncAccumulator += dt;
        if (hudSyncAccumulator >= 0.065 || nextPhase !== previousPhase) {
          hudSyncAccumulator = 0;
          setHud(sim.getSnapshot());
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        renderSimulation(
          ctx,
          logicalWidth,
          logicalHeight,
          sim,
          paletteRef.current,
          currentSave.settings,
        );
        ctx.restore();

        if (reachedStaticPhase) {
          return;
        }
      } else {
        ctx.save();
        ctx.scale(dpr, dpr);
        renderIdlePreview(
          ctx,
          logicalWidth,
          logicalHeight,
          currentSave.selectedMilestoneIndex,
          paletteRef.current,
          currentSave.settings.reducedEffects,
          timestamp * 0.001,
          currentSave.settings.darkArenaBackdrop,
        );
        ctx.restore();
      }

      if (!isCancelled && !document.hidden) {
        animationFrameId = window.requestAnimationFrame(renderFrame);
      }
    };

    animationFrameId = window.requestAnimationFrame(renderFrame);
    return () => {
      isCancelled = true;
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [
    isHydrated,
    isDocumentHidden,
    isConstellationOpen,
    shouldRunArenaAnimationLoop,
    drawStaticArenaFrame,
  ]);

  const currentMilestone = MILESTONES[save.selectedMilestoneIndex] ?? MILESTONES[0];
  const progressDenominator = Math.max(1, hud.nextThreshold - hud.prevThreshold);
  const growthFillPct = Math.min(
    100,
    Math.max(0, ((hud.peakMass - hud.prevThreshold) / progressDenominator) * 100),
  );

  const firstRunMicroHint =
    save.totalRuns === 0 && hud.phase === 'playing' && hud.growthIndex === 0
      ? hud.kills === 0 && hud.speedFrac < 0.5
        ? 'Разгонитесь курсором или WASD до зелёной дуги (>50% скорости).'
        : hud.kills === 0
          ? 'Протараньте ближайшую цель на полной скорости.'
          : 'Подлетите к осколкам, чтобы втянуть массу и заполнить шкалу роста.'
      : null;

  const countdownStepLabel =
    hud.countdownLeft > 0.14
      ? String(Math.max(1, Math.min(3, Math.ceil((hud.countdownLeft / 0.65) * 3))))
      : 'СТАРТ';

  const nextBreakthroughIndex =
    lastSummary && lastSummary.won && lastSummary.milestoneIndex + 1 < MILESTONES.length
      ? lastSummary.milestoneIndex + 1
      : null;

  const isTransitionBreakthrough = Boolean(
    hud.transitionLabel && hud.transitionLabel.toLowerCase().includes('прорыв'),
  );

  const isStandaloneConstellationView = isConstellationOpen && !isFullscreen;

  return (
    <div className={styles.pageShell}>
      <header className={styles.portalHeader}>
        <div className={styles.titleGroup}>
          <h1 className={styles.pageTitle}>Сингулярность</h1>
          <div className={styles.currencyStrip}>
            <span className={styles.currencyChip} title="Звёздная пыль">
              <span className={styles.dotDust} />
              {formatBigNumber(save.stardust)}
            </span>
            <span className={styles.currencyChip} title="Золото">
              <span className={styles.dotGold} />
              <span className={styles.goldText}>{formatBigNumber(save.gold)}</span>
            </span>
            <span className={styles.currencyChip} title="Алмазы">
              <span className={styles.dotDiamond} />
              <span className={styles.diamondText}>{formatBigNumber(save.diamond)}</span>
            </span>
          </div>
        </div>

        <div className={styles.actions}>
          {hud.phase === 'playing' || hud.phase === 'paused' ? (
            <Button size="sm" variant="outline" onPress={toggleRunPause}>
              {hud.phase === 'paused' ? <Play /> : <Pause />}
              {hud.phase === 'paused' ? 'Продолжить' : 'Пауза'}
            </Button>
          ) : null}

          <Button
            size="sm"
            variant={isConstellationOpen ? 'primary' : 'outline'}
            className={
              !isConstellationOpen && affordableCount > 0 ? styles.upgradeHighlightButton : undefined
            }
            onPress={openConstellationView}
          >
            <Compass />
            Созвездие
            {affordableCount > 0 && (
              <span className={styles.upgradeCountBadge}>+{affordableCount}</span>
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
            onPress={toggleArenaFullscreen}
          >
            {isFullscreen ? <ChevronsCollapseUpRight /> : <ChevronsExpandUpRight />}
            {isFullscreen ? 'Свернуть' : 'Весь экран'}
          </Button>

          <Button
            isIconOnly
            size="sm"
            variant={save.settings.darkArenaBackdrop ? 'primary' : 'ghost'}
            aria-label="Тёмный космос на арене"
            onPress={() =>
              updateGameSettings({ darkArenaBackdrop: !save.settings.darkArenaBackdrop })
            }
          >
            {save.settings.darkArenaBackdrop ? <Moon /> : <Sun />}
          </Button>

          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="Переключить звук"
            onPress={() => updateGameSettings({ soundEnabled: !save.settings.soundEnabled })}
          >
            {save.settings.soundEnabled ? <Volume /> : <VolumeOff />}
          </Button>

          <Button
            isIconOnly
            size="sm"
            variant={isOnboardingOpen ? 'primary' : 'ghost'}
            aria-label="Обучение"
            onPress={() => {
              pauseActiveRun();
              setIsConstellationOpen(false);
              setIsSettingsOpen(false);
              setIsOnboardingOpen((prev) => !prev);
            }}
          >
            <CircleQuestion />
          </Button>

          <Button
            isIconOnly
            size="sm"
            variant={isSettingsOpen ? 'primary' : 'ghost'}
            aria-label="Настройки игры"
            onPress={openSettingsOverlay}
          >
            <Gear />
          </Button>

          {!isStandaloneConstellationView && (
            <span className={styles.desktopOnlyToggle}>
              <Button
                isIconOnly
                size="sm"
                variant={isSidebarCollapsed ? 'ghost' : 'outline'}
                aria-label={isSidebarCollapsed ? 'Показать боковую панель' : 'Свернуть боковую панель'}
                onPress={() => setIsSidebarCollapsed((prev) => !prev)}
              >
                <LayoutSideContentRight />
              </Button>
            </span>
          )}
        </div>
      </header>

      {!isStandaloneConstellationView && (
        <div className={styles.epochStripBar}>
          <div className={styles.epochControls}>
            {MILESTONES.map((milestone) => {
              const isLocked = milestone.index > save.bestMilestoneIndex;
              const isActive = milestone.index === save.selectedMilestoneIndex;
              const isCompleted = save.completedMilestones.includes(milestone.index);
              return (
                <button
                  key={milestone.id}
                  type="button"
                  className={styles.milestonePill}
                  data-active={isActive}
                  data-completed={isCompleted}
                  data-locked={isLocked}
                  disabled={isLocked}
                  title={
                    isLocked
                      ? `Пройдите этап M${milestone.index - 1}, чтобы открыть`
                      : milestone.displayName
                  }
                  onClick={() => selectMilestoneEpoch(milestone.index)}
                >
                  {isLocked && <Lock style={{ width: 11, height: 11 }} />}
                  <span>E{milestone.index}</span>
                </button>
              );
            })}
          </div>
          <span className={styles.epochSummaryPill}>
            {currentMilestone.id}: {EPOCHS[currentMilestone.index]?.displayName} • Резонанс ×
            {selectedEpochResonance.toFixed(2)} ({selectedEpochMasteryPct}%)
          </span>
        </div>
      )}

      {isStandaloneConstellationView ? (
        <ConstellationMap
          save={save}
          onPurchaseNode={purchaseConstellationNode}
          onToggleDarkBackdrop={() =>
            updateGameSettings({ darkArenaBackdrop: !save.settings.darkArenaBackdrop })
          }
          onClose={() => setIsConstellationOpen(false)}
        />
      ) : (
        <div className={styles.mainGrid} data-sidebar-collapsed={isSidebarCollapsed}>
          <section
            ref={stageContainerRef}
            className={styles.arenaCard}
            data-fullscreen={isFullscreen}
          >
            <div className={styles.hudHeader}>
              <div className={styles.timerBlock}>
                <span className={styles.timerLabel}>
                  {hud.phase === 'grace' ? 'Добор' : 'Таймер'}
                </span>
                <span
                  className={styles.timerValue}
                  data-urgent={hud.phase === 'playing' && hud.timeLeft <= 5}
                >
                  {formatDuration(hud.phase === 'grace' ? hud.graceLeft : hud.timeLeft)}
                </span>
              </div>

              <div className={styles.growthTrack}>
                <div className={styles.growthLabelRow}>
                  <span>
                    <strong>{hud.epochId}:</strong> {hud.epochName}
                  </span>
                  <span>
                    Масса: <strong>{formatBigNumber(hud.mass)}</strong> /{' '}
                    {formatBigNumber(hud.nextThreshold)}
                  </span>
                </div>
                <div className={styles.growthBarOuter}>
                  <div
                    className={styles.growthBarFill}
                    data-won={hud.wonMilestone}
                    style={{ width: `${hud.wonMilestone ? 100 : growthFillPct}%` }}
                  />
                </div>
                <div className={styles.growthTicks}>
                  {Array.from({ length: hud.growthTotal }).map((_, idx) => (
                    <span
                      key={idx}
                      className={styles.growthTick}
                      data-done={idx < hud.growthIndex}
                    />
                  ))}
                </div>
              </div>

              <div className={styles.hudRightCluster}>
                <span className={styles.chainBadge}>
                  ×{hud.chainMult.toFixed(2)} ({hud.chainCount})
                </span>
                <span className={styles.runDustBadge} title="Накоплено звёздной пыли за забег">
                  +{formatBigNumber(hud.runStardust)} пыли
                </span>
                {isFullscreen && (
                  <>
                    {(hud.phase === 'playing' || hud.phase === 'paused') && (
                      <Button
                        isIconOnly
                        size="sm"
                        variant="outline"
                        aria-label={hud.phase === 'paused' ? 'Продолжить' : 'Пауза'}
                        onPress={toggleRunPause}
                      >
                        {hud.phase === 'paused' ? <Play /> : <Pause />}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={isConstellationOpen ? 'primary' : 'outline'}
                      onPress={openConstellationView}
                    >
                      <Compass />
                      {affordableCount > 0 ? `+${affordableCount}` : 'Узлы'}
                    </Button>
                    <Button
                      isIconOnly
                      size="sm"
                      variant={save.settings.darkArenaBackdrop ? 'primary' : 'ghost'}
                      aria-label="Тёмный космос на арене"
                      onPress={() =>
                        updateGameSettings({
                          darkArenaBackdrop: !save.settings.darkArenaBackdrop,
                        })
                      }
                    >
                      {save.settings.darkArenaBackdrop ? <Moon /> : <Sun />}
                    </Button>
                    <Button
                      isIconOnly
                      size="sm"
                      variant={isSettingsOpen ? 'primary' : 'ghost'}
                      aria-label="Настройки игры"
                      onPress={openSettingsOverlay}
                    >
                      <Gear />
                    </Button>
                    <Button
                      isIconOnly
                      size="sm"
                      variant="outline"
                      aria-label="Выйти из полноэкранного режима"
                      onPress={exitArenaFullscreen}
                    >
                      <ChevronsCollapseUpRight />
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div ref={canvasWrapRef} className={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                className={styles.canvas}
                onPointerEnter={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  pointerRef.current.active = true;
                  pointerRef.current.screenX = event.clientX - rect.left;
                  pointerRef.current.screenY = event.clientY - rect.top;
                }}
                onPointerLeave={() => {
                  pointerRef.current.active = false;
                  pointerRef.current.down = false;
                }}
                onPointerCancel={() => {
                  pointerRef.current.active = false;
                  pointerRef.current.down = false;
                }}
                onPointerDown={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  pointerRef.current.active = true;
                  pointerRef.current.down = true;
                  pointerRef.current.screenX = event.clientX - rect.left;
                  pointerRef.current.screenY = event.clientY - rect.top;
                  audioRef.current?.unlock();
                }}
                onPointerUp={() => {
                  pointerRef.current.down = false;
                }}
                onPointerMove={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  pointerRef.current.active = true;
                  pointerRef.current.screenX = event.clientX - rect.left;
                  pointerRef.current.screenY = event.clientY - rect.top;
                }}
              />

              {hud.buffs.length > 0 && (
                <div className={styles.buffOverlay}>
                  {hud.buffs.map((buff) => (
                    <span key={buff.id} className={styles.buffBadge} data-tone={buff.tone}>
                      {buff.label}
                      {buff.stacks !== undefined ? ` ×${buff.stacks}` : ''} •{' '}
                      {buff.timeLeft.toFixed(1)} с
                    </span>
                  ))}
                </div>
              )}

              {hud.bannerText && (
                <div className={styles.bannerOverlay}>{hud.bannerText}</div>
              )}

              {hud.transitionLabel && hud.phase === 'playing' && (
                <div
                  className={styles.transitionOverlay}
                  data-breakthrough={isTransitionBreakthrough}
                >
                  {hud.transitionLabel}
                </div>
              )}

              {hud.phase === 'grace' && (
                <div className={styles.graceOverlay}>
                  Сбор оставшихся осколков ({hud.graceLeft.toFixed(1)} с)
                </div>
              )}

              {firstRunMicroHint && (
                <div className={styles.microHintOverlay}>{firstRunMicroHint}</div>
              )}

              {hud.epochIndex >= 9 && hud.m9Laws.length > 0 && (
                <div className={styles.lawsOverlay}>
                  {hud.m9Laws.map((law) => (
                    <span
                      key={law.id}
                      className={styles.lawPill}
                      data-disabled={law.disabled}
                    >
                      {law.label}
                    </span>
                  ))}
                </div>
              )}

              {hud.phase === 'countdown' && (
                <div className={styles.centerModalOverlay} style={{ pointerEvents: 'none' }}>
                  <div className={styles.countdownBox}>
                    <div className={styles.countdownDigit}>{countdownStepLabel}</div>
                    <div className={styles.countdownSub}>
                      {hud.epochId}: {hud.epochName}
                    </div>
                  </div>
                </div>
              )}

              {hud.phase === 'idle' && !isConstellationOpen && !isSettingsOpen && (
                <div className={styles.centerModalOverlay}>
                  <div className={styles.modalCard} data-wide={isOnboardingOpen}>
                    <span className={styles.currencyChip} style={{ justifySelf: 'start' }}>
                      Рубеж {currentMilestone.id} • Эпоха E{currentMilestone.index}
                    </span>
                    <h2 className={styles.modalTitle}>
                      {EPOCHS[currentMilestone.index]?.displayName}
                    </h2>
                    <p className={styles.modalSubtitle}>{currentMilestone.previewLine}</p>

                    {isOnboardingOpen && (
                      <div className={styles.onboardingList}>
                        <div className={styles.onboardingStep}>
                          <span className={styles.onboardingNum}>1</span>
                          <span>
                            Удерживайте скорость выше 50% (зелёная дуга), чтобы пробивать равные тела.
                          </span>
                        </div>
                        <div className={styles.onboardingStep}>
                          <span className={styles.onboardingNum}>2</span>
                          <span>
                            Втягивайте осколки, заполняйте шкалу роста и открывайте эпохи E0–E9.
                          </span>
                        </div>
                        <div className={styles.onboardingStep}>
                          <span className={styles.onboardingNum}>3</span>
                          <span>
                            Вкладывайте звёздную пыль, золото и алмазы в {CONSTELLATION_NODES.length}{' '}
                            узел Созвездия.
                          </span>
                        </div>
                      </div>
                    )}

                    <div className={styles.summaryGrid}>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Длительность забега</span>
                        <span className={styles.summaryStatValue}>
                          {formatDuration(hud.totalTime)}
                        </span>
                      </div>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Цель прорыва</span>
                        <span className={styles.summaryStatValue}>
                          {formatBigNumber(
                            currentMilestone.growthThresholds[
                              currentMilestone.growthThresholds.length - 1
                            ],
                          )}{' '}
                          массы
                        </span>
                      </div>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Освоение E{currentMilestone.index}</span>
                        <span className={styles.summaryStatValue}>{selectedEpochMasteryPct}%</span>
                      </div>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Резонанс эпохи</span>
                        <span className={styles.summaryStatValue}>
                          ×{selectedEpochResonance.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className={styles.actions}>
                      <Button variant="primary" onPress={() => startEpochRun()}>
                        <Play />
                        Запустить забег
                      </Button>
                      <Button
                        variant={affordableCount > 0 ? 'secondary' : 'outline'}
                        onPress={() => setIsConstellationOpen(true)}
                      >
                        <Compass />
                        Созвездие {affordableCount > 0 ? `(+${affordableCount})` : ''}
                      </Button>
                      <Button variant="ghost" size="sm" onPress={toggleArenaFullscreen}>
                        {isFullscreen ? <ChevronsCollapseUpRight /> : <ChevronsExpandUpRight />}
                        {isFullscreen ? 'Выйти (F)' : 'Весь экран (F)'}
                      </Button>
                      {isOnboardingOpen && (
                        <Button variant="ghost" size="sm" onPress={dismissOnboardingGuide}>
                          Понятно
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {hud.phase === 'paused' && !isSettingsOpen && !isConstellationOpen && (
                <div className={styles.centerModalOverlay}>
                  <div className={styles.modalCard}>
                    <h2 className={styles.modalTitle}>Пауза</h2>
                    <p className={styles.modalSubtitle}>
                      Этап {hud.epochId}: {hud.epochName}. Накоплено за забег:{' '}
                      {formatBigNumber(hud.runStardust)} звёздной пыли.
                    </p>

                    {isOnboardingOpen && (
                      <div className={styles.onboardingList}>
                        <div className={styles.onboardingStep}>
                          <span className={styles.onboardingNum}>1</span>
                          <span>
                            Зелёная дуга вокруг тела (&gt;50% скорости) даёт полный урон по равным целям.
                          </span>
                        </div>
                        <div className={styles.onboardingStep}>
                          <span className={styles.onboardingNum}>2</span>
                          <span>
                            Собирайте выбитые осколки в зоне притяжения для роста массы и комбо.
                          </span>
                        </div>
                      </div>
                    )}

                    <div className={styles.actions}>
                      <Button variant="primary" onPress={toggleRunPause}>
                        <Play />
                        Продолжить
                      </Button>
                      <Button variant="outline" onPress={() => startEpochRun()}>
                        <ArrowsRotateLeft />
                        Перезапуск
                      </Button>
                      <Button variant="outline" onPress={() => setIsConstellationOpen(true)}>
                        <Compass />
                        Созвездие {affordableCount > 0 ? `(+${affordableCount})` : ''}
                      </Button>
                      <Button
                        variant="ghost"
                        onPress={() => {
                          simRef.current = null;
                          setIsOnboardingOpen(false);
                          setHud(createIdleHudSnapshot(saveRef.current));
                        }}
                      >
                        Завершить
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {hud.phase === 'finished' && lastSummary && !isConstellationOpen && !isSettingsOpen && (
                <div className={styles.centerModalOverlay}>
                  <div className={styles.modalCard}>
                    <span
                      className={styles.currencyChip}
                      style={{
                        justifySelf: 'start',
                        borderColor: lastSummary.won ? 'var(--success)' : 'var(--border)',
                      }}
                    >
                      {lastSummary.won
                        ? `Прорыв выполнен! (${lastSummary.milestoneId})`
                        : `Забег завершён (${lastSummary.milestoneId})`}
                    </span>
                    <h2 className={styles.modalTitle}>Итоги: {lastSummary.epochName}</h2>

                    <div className={styles.summaryGrid}>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Пик массы</span>
                        <span className={styles.summaryStatValue}>
                          {formatBigNumber(lastSummary.peakMass)}
                        </span>
                      </div>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Звёздная пыль</span>
                        <span className={styles.summaryStatValue}>
                          +{formatBigNumber(lastSummary.stardustEarned)}
                        </span>
                      </div>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Редкие ресурсы</span>
                        <span className={styles.summaryStatValue}>
                          <span className={styles.goldText}>{lastSummary.goldEarned} зол.</span> /{' '}
                          <span className={styles.diamondText}>
                            {lastSummary.diamondEarned} алм.
                          </span>
                        </span>
                      </div>
                      <div className={styles.summaryStat}>
                        <span className={styles.summaryStatLabel}>Серия и комбо</span>
                        <span className={styles.summaryStatValue}>
                          {lastSummary.maxChain} (×{lastSummary.comboMult.toFixed(2)})
                        </span>
                      </div>
                    </div>

                    {lastSummary.breakthroughs.length > 0 && (
                      <div
                        style={{
                          fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)',
                          color: 'var(--success)',
                          fontWeight: 'var(--font-weight-semibold)',
                        }}
                      >
                        Открыта новая эпоха: {lastSummary.breakthroughs.join(', ')}! Переходите на
                        следующий рубеж или усильтесь в Созвездии.
                      </div>
                    )}

                    {leaderboardSaveState !== 'idle' && (
                      <div
                        className={styles.statusRow}
                        data-tone={
                          leaderboardSaveState === 'record'
                            ? 'record'
                            : leaderboardSaveState === 'error'
                              ? 'error'
                              : 'default'
                        }
                        role="status"
                      >
                        <span>
                          {leaderboardSaveState === 'pending'
                            ? 'Сохраняем результат в таблицу лидеров...'
                            : leaderboardSaveState === 'record'
                              ? 'Новый личный рекорд в таблице лидеров!'
                              : leaderboardSaveState === 'saved'
                                ? 'Результат сохранён в таблице лидеров.'
                                : 'Не удалось сохранить в таблицу лидеров.'}
                        </span>
                        {leaderboardSaveState === 'error' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onPress={() => void submitScoreToLeaderboard(lastSummary.totalScore)}
                          >
                            Повторить отправку
                          </Button>
                        )}
                      </div>
                    )}

                    <div className={styles.actions}>
                      {nextBreakthroughIndex !== null ? (
                        <>
                          <Button
                            variant="primary"
                            onPress={() => startEpochRun(nextBreakthroughIndex)}
                          >
                            <ArrowRight />
                            Перейти в E{nextBreakthroughIndex}:{' '}
                            {EPOCHS[nextBreakthroughIndex]?.displayName}
                          </Button>
                          <Button
                            variant="outline"
                            onPress={() => startEpochRun(lastSummary.milestoneIndex)}
                          >
                            <ArrowsRotateLeft />
                            Повторить {lastSummary.milestoneId}
                          </Button>
                        </>
                      ) : (
                        <Button variant="primary" onPress={() => startEpochRun()}>
                          <Play />
                          Ещё забег
                        </Button>
                      )}
                      <Button
                        variant={affordableCount > 0 ? 'secondary' : 'outline'}
                        onPress={() => setIsConstellationOpen(true)}
                      >
                        <Compass />
                        Созвездие {affordableCount > 0 ? `(+${affordableCount})` : ''}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {isSettingsOpen && (
                <div className={styles.centerModalOverlay}>
                  <div className={styles.modalCard}>
                    <h2 className={styles.modalTitle}>Настройки</h2>
                    <div>
                      <div className={styles.settingsRow}>
                        <span>Тёмный космос на арене</span>
                        <Button
                          size="sm"
                          variant={save.settings.darkArenaBackdrop ? 'primary' : 'outline'}
                          onPress={() =>
                            updateGameSettings({
                              darkArenaBackdrop: !save.settings.darkArenaBackdrop,
                            })
                          }
                        >
                          {save.settings.darkArenaBackdrop ? 'Вкл' : 'По теме'}
                        </Button>
                      </div>
                      <div className={styles.settingsRow}>
                        <span>Звуковые эффекты</span>
                        <Button
                          size="sm"
                          variant={save.settings.soundEnabled ? 'primary' : 'outline'}
                          onPress={() =>
                            updateGameSettings({ soundEnabled: !save.settings.soundEnabled })
                          }
                        >
                          {save.settings.soundEnabled ? 'Вкл' : 'Выкл'}
                        </Button>
                      </div>
                      <div className={styles.settingsRow}>
                        <span>Тряска экрана при ударах</span>
                        <Button
                          size="sm"
                          variant={save.settings.screenShake ? 'primary' : 'outline'}
                          onPress={() =>
                            updateGameSettings({ screenShake: !save.settings.screenShake })
                          }
                        >
                          {save.settings.screenShake ? 'Вкл' : 'Выкл'}
                        </Button>
                      </div>
                      <div className={styles.settingsRow}>
                        <span>Числа урона</span>
                        <Button
                          size="sm"
                          variant={save.settings.showDamageNumbers ? 'primary' : 'outline'}
                          onPress={() =>
                            updateGameSettings({
                              showDamageNumbers: !save.settings.showDamageNumbers,
                            })
                          }
                        >
                          {save.settings.showDamageNumbers ? 'Вкл' : 'Выкл'}
                        </Button>
                      </div>
                      <div className={styles.settingsRow}>
                        <span>Сниженные эффекты</span>
                        <Button
                          size="sm"
                          variant={save.settings.reducedEffects ? 'primary' : 'outline'}
                          onPress={() =>
                            updateGameSettings({ reducedEffects: !save.settings.reducedEffects })
                          }
                        >
                          {save.settings.reducedEffects ? 'Вкл' : 'Выкл'}
                        </Button>
                      </div>
                      <div className={styles.settingsRow}>
                        <span>Управление курсором</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onPress={() =>
                            updateGameSettings({
                              pointerControl:
                                save.settings.pointerControl === 'follow' ? 'drag' : 'follow',
                            })
                          }
                        >
                          {save.settings.pointerControl === 'follow'
                            ? 'Следовать'
                            : 'При нажатии'}
                        </Button>
                      </div>
                    </div>

                    <div className={styles.actions} style={{ justifyContent: 'space-between' }}>
                      {!isResetConfirmVisible ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onPress={() => setIsResetConfirmVisible(true)}
                        >
                          Сбросить прогресс
                        </Button>
                      ) : (
                        <div className={styles.actions}>
                          <Button
                            size="sm"
                            variant="danger"
                            onPress={resetCampaignProgress}
                          >
                            Подтвердить сброс
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onPress={() => setIsResetConfirmVisible(false)}
                          >
                            Отмена
                          </Button>
                        </div>
                      )}
                      <Button size="sm" variant="primary" onPress={() => setIsSettingsOpen(false)}>
                        Готово
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {isFullscreen && isConstellationOpen && (
                <div className={styles.fullscreenConstellationOverlay}>
                  <ConstellationMap
                    save={save}
                    isFullscreenOverlay
                    onPurchaseNode={purchaseConstellationNode}
                    onToggleDarkBackdrop={() =>
                      updateGameSettings({
                        darkArenaBackdrop: !save.settings.darkArenaBackdrop,
                      })
                    }
                    onClose={() => setIsConstellationOpen(false)}
                  />
                </div>
              )}
            </div>

            <div className={styles.arenaFooter}>
              <span>
                Курсор / WASD • Пауза: Пробел / Esc • Весь экран: F
              </span>
              <span>
                Зелёная дуга (&gt;50% скорости) — полный урон • Потоки материи и младшие тела пробиваются без замедления
              </span>
            </div>
          </section>

          {!isSidebarCollapsed && (
            <aside className={styles.sidebar}>
              <div className={styles.panelCard}>
                <div className={styles.panelHeaderRow}>
                  <h3 className={styles.panelTitle}>Прогресс профиля</h3>
                  {affordableCount > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => setIsConstellationOpen(true)}
                    >
                      <Compass />
                      +{affordableCount}
                    </Button>
                  )}
                </div>
                <div className={styles.summaryGrid}>
                  <div className={styles.summaryStat}>
                    <span className={styles.summaryStatLabel}>Макс. эпоха</span>
                    <span className={styles.summaryStatValue}>E{litIndex}</span>
                    <span className={styles.summaryStatSub}>{EPOCHS[litIndex]?.displayName}</span>
                  </div>
                  <div className={styles.summaryStat}>
                    <span className={styles.summaryStatLabel}>Рекорд массы</span>
                    <span className={styles.summaryStatValue}>
                      {formatBigNumber(save.bestRunMass)}
                    </span>
                  </div>
                  <div className={styles.summaryStat}>
                    <span className={styles.summaryStatLabel}>Забегов</span>
                    <span className={styles.summaryStatValue}>{save.totalRuns}</span>
                  </div>
                  <div className={styles.summaryStat}>
                    <span className={styles.summaryStatLabel}>Узлы созвездия</span>
                    <span className={styles.summaryStatValue}>
                      {Object.keys(save.purchasedNodes).length} / {CONSTELLATION_NODES.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.panelCard}>
                <h3 className={styles.panelTitle}>Механика и подсказки</h3>
                <ul className={styles.hintsList}>
                  <li>Разгоняйтесь выше 50% скорости (зелёная дуга) для полного урона по равным телам.</li>
                  <li>Открывайте узлы текущей эпохи в Созвездии: каждый узел усиливает её резонанс.</li>
                  <li>Белые метеоры дают 5 с сокрушения, синие втягивают осколки, красных избегайте.</li>
                  <li>Светящиеся тела с кольцами запускают электродуги, гравиволны и пульсары.</li>
                </ul>
              </div>

              <div className={styles.panelCard}>
                <Leaderboard game="singularity" />
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
