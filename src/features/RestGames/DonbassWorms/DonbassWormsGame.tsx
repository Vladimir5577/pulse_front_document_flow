'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { Volume, VolumeSlash } from '@gravity-ui/icons';
import { subscribeMercure } from '@/lib/mercure';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  clearWormsMatch,
  publishWormsLiveSync,
  requestWormsMatch,
  requestWormsOpenRooms,
} from '@/redux/restGames/wormsSlice';
import { buildBotFirePayload, planBotTurn, type BotPlan } from './ai';
import { loadWormsAssetBundle, type WormsAssetBundle } from './assets';
import { getTeamPalette } from './characters';
import { getDonbassMapSpec } from './maps';
import {
  renderDonbassWormsFrame,
  screenToWorldPoint,
  type CameraViewportState,
} from './renderer';
import { WormsSimulation, type SimulationInputState } from './simulation';
import { DonbassWormsAudio } from './sound';
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type DonbassMapId,
  type FireEventPayload,
  type LiveSyncFrame,
  type TeamParticipantConfig,
  type WeaponId,
  type WormsBattleConfig,
  type WormsOnlineAction,
  type WormsOnlineMatch,
} from './types';
import { WeaponArsenalModal } from './WeaponArsenalModal';
import { INFINITE_AMMO, WEAPON_MAP } from './weapons';
import { WormsLobby, type LocalWormsLaunchOptions } from './WormsLobby';
import styles from './DonbassWorms.module.css';

type ScreenState = 'lobby' | 'battle';

interface HudViewModel {
  mapId: DonbassMapId;
  turnTimerSec: number;
  retreatTimerSec: number;
  turnPhase: string;
  roundNumber: number;
  wind: number;
  isSuddenDeath: boolean;
  activeParticipantName: string;
  activeUnitName: string;
  canControl: boolean;
  selectedWeaponId: WeaponId;
  grenadeFuseSec: number;
  ammo: Record<WeaponId, number>;
  teamHealths: Array<{
    teamIndex: number;
    name: string;
    hp: number;
    maxHp: number;
    color: string;
  }>;
  winnerTeam: number | null;
  endReason: string | null;
  jetpackFuel: number;
  isJetpacking: boolean;
  isRopeAttached: boolean;
  hasActiveSheep: boolean;
}

const ONLINE_ERROR_MESSAGES: Record<string, string> = {
  active_match_exists: 'У вас уже есть активная комната или матч.',
  room_unavailable: 'Комната не найдена или все места уже заняты.',
  match_changed: 'Состояние комнаты обновилось. Повторите действие.',
  host_only: 'Это действие доступно только создателю комнаты.',
  no_open_seat: 'В комнате больше нет свободных мест.',
  no_bot_seat: 'В комнате нет ботов для удаления.',
  not_your_turn: 'Сейчас ход другого игрока.',
  invalid_code: 'Введите корректный 8-значный код комнаты.',
  timeout_unavailable: 'Таймаут доступен после 5 минут бездействия соперника.',
};

function resolveOnlineErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const record = error as { message?: string; error?: string };
    const code = record.error || record.message || '';
    if (code && ONLINE_ERROR_MESSAGES[code]) {
      return ONLINE_ERROR_MESSAGES[code];
    }
    if (code) {
      return code;
    }
  }
  return 'Не удалось выполнить сетевое действие. Повторите попытку.';
}

function createLocalBattleConfig(
  options: LocalWormsLaunchOptions,
  playerName: string,
): WormsBattleConfig {
  const seed = Math.floor(Math.random() * 2147483640) + 1;
  let participants: TeamParticipantConfig[];

  if (options.localMode === 'bot_1v1') {
    participants = [
      {
        slotIndex: 0,
        teamIndex: 0,
        name: 'IT-Отдел ДСК',
        playerName,
        isBot: false,
        botDifficulty: options.botDifficulty,
      },
      {
        slotIndex: 1,
        teamIndex: 1,
        name: 'Серверная ИИ',
        playerName: 'Бот ДСК',
        isBot: true,
        botDifficulty: options.botDifficulty,
      },
    ];
  } else if (options.localMode === 'bot_4p') {
    participants = [
      {
        slotIndex: 0,
        teamIndex: 0,
        name: 'IT-Отдел ДСК',
        playerName,
        isBot: false,
        botDifficulty: options.botDifficulty,
      },
      {
        slotIndex: 1,
        teamIndex: 1,
        name: 'Серверная ИИ',
        playerName: 'Бот-1',
        isBot: true,
        botDifficulty: options.botDifficulty,
      },
      {
        slotIndex: 2,
        teamIndex: 2,
        name: 'Код-Бригада ИИ',
        playerName: 'Бот-2',
        isBot: true,
        botDifficulty: options.botDifficulty,
      },
      {
        slotIndex: 3,
        teamIndex: 3,
        name: 'Релиз-Группа ИИ',
        playerName: 'Бот-3',
        isBot: true,
        botDifficulty: options.botDifficulty,
      },
    ];
  } else if (options.localMode === 'hotseat_2p') {
    participants = [
      {
        slotIndex: 0,
        teamIndex: 0,
        name: 'IT-Отдел ДСК',
        playerName: 'Игрок 1',
        isBot: false,
        botDifficulty: 'middle',
      },
      {
        slotIndex: 1,
        teamIndex: 1,
        name: 'Серверная ДНР',
        playerName: 'Игрок 2',
        isBot: false,
        botDifficulty: 'middle',
      },
    ];
  } else {
    participants = [
      {
        slotIndex: 0,
        teamIndex: 0,
        name: 'IT-Отдел ДСК',
        playerName: 'Игрок 1',
        isBot: false,
        botDifficulty: 'middle',
      },
      {
        slotIndex: 1,
        teamIndex: 1,
        name: 'Серверная ДНР',
        playerName: 'Игрок 2',
        isBot: false,
        botDifficulty: 'middle',
      },
      {
        slotIndex: 2,
        teamIndex: 2,
        name: 'Код-Бригада',
        playerName: 'Игрок 3',
        isBot: false,
        botDifficulty: 'middle',
      },
      {
        slotIndex: 3,
        teamIndex: 3,
        name: 'Релиз-Группа',
        playerName: 'Игрок 4',
        isBot: false,
        botDifficulty: 'middle',
      },
    ];
  }

  return {
    mapId: options.mapId,
    schemeId: options.schemeId,
    seed,
    participants,
    isOnline: false,
    localSlotIndex: null,
    isOnlineHost: true,
  };
}

function createOnlineBattleConfig(
  match: WormsOnlineMatch,
  currentUserId: number | null,
): WormsBattleConfig {
  const isHost =
    (currentUserId !== null && match.hostUserId === currentUserId)
    || (currentUserId === null && match.mySlot === 0);

  const participants: TeamParticipantConfig[] = [...match.seats]
    .sort((a, b) => a.slotIndex - b.slotIndex)
    .map((seat) => ({
      slotIndex: seat.slotIndex,
      teamIndex: seat.team,
      name: seat.name || seat.teamName || getTeamPalette(seat.team).defaultName,
      playerName: seat.name || `Игрок ${seat.slotIndex + 1}`,
      isBot: seat.isBot,
      botDifficulty: 'middle',
    }));

  return {
    mapId: match.mapId,
    schemeId: match.schemeId,
    seed: match.seed,
    participants,
    isOnline: true,
    localSlotIndex: match.mySlot,
    isOnlineHost: isHost,
  };
}

function buildHudViewModel(simulation: WormsSimulation): HudViewModel {
  const activeUnit = simulation.getActiveUnit();
  const activeParticipant = simulation.getActiveParticipant();
  const teamTotals = new Map<number, { name: string; hp: number; maxHp: number }>();

  for (const participant of simulation.config.participants) {
    if (!teamTotals.has(participant.teamIndex)) {
      teamTotals.set(participant.teamIndex, {
        name: participant.name,
        hp: 0,
        maxHp: 0,
      });
    }
  }

  for (const fighter of simulation.fighters) {
    const entry = teamTotals.get(fighter.teamIndex);
    if (entry) {
      entry.maxHp += fighter.maxHp;
      if (fighter.isAlive) {
        entry.hp += fighter.hp;
      }
    }
  }

  const teamHealths = Array.from(teamTotals.entries()).map(([teamIndex, totals]) => ({
    teamIndex,
    name: totals.name,
    hp: totals.hp,
    maxHp: Math.max(1, totals.maxHp),
    color: getTeamPalette(teamIndex).primaryColor,
  }));

  const currentTeamAmmo = activeUnit
    ? simulation.ammoByTeam[activeUnit.teamIndex]
    : simulation.ammoByTeam[0];

  return {
    mapId: simulation.config.mapId,
    turnTimerSec: Math.ceil(simulation.turnTimerSec),
    retreatTimerSec: Math.ceil(simulation.retreatTimerSec),
    turnPhase: simulation.turnPhase,
    roundNumber: simulation.roundNumber,
    wind: simulation.wind,
    isSuddenDeath: simulation.isSuddenDeath,
    activeParticipantName: activeParticipant?.name ?? 'IT-Отдел ДСК',
    activeUnitName: activeUnit?.name ?? 'Боец',
    canControl: simulation.canLocalHumanControl(),
    selectedWeaponId: simulation.selectedWeaponId,
    grenadeFuseSec: simulation.grenadeFuseSec,
    ammo: currentTeamAmmo ? { ...currentTeamAmmo } : ({} as Record<WeaponId, number>),
    teamHealths,
    winnerTeam: simulation.winnerTeam,
    endReason: simulation.endReason,
    jetpackFuel: simulation.jetpack.fuel,
    isJetpacking: simulation.jetpack.isActive,
    isRopeAttached: simulation.rope.isAttached,
    hasActiveSheep: simulation.projectiles.some((proj) => proj.kind === 'drone_sheep'),
  };
}

export function DonbassWormsGame() {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const currentUser = useAppSelector((state) => state.auth.user);
  const onlineMatch = useAppSelector((state) => state.worms.match);
  const openRooms = useAppSelector((state) => state.worms.openRooms);
  const isLoadingRooms = useAppSelector((state) => state.worms.isLoadingRooms);

  const isAuthenticated = Boolean(accessToken);
  const currentUserId = currentUser?.id ?? null;
  const playerDisplayName = useMemo(() => {
    if (!currentUser) {
      return 'Коллега ДСК';
    }
    const fullName = `${currentUser.lastname ?? ''} ${currentUser.firstname ?? ''}`.trim();
    return fullName || currentUser.respectname || currentUser.login || 'Коллега ДСК';
  }, [currentUser]);

  const [screen, setScreen] = useState<ScreenState>('lobby');
  const [isOnlineBusy, setIsOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [isArsenalOpen, setIsArsenalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [hud, setHud] = useState<HudViewModel | null>(null);
  const [activeOnlineCode, setActiveOnlineCode] = useState<string | null>(null);
  const [lastLocalOptions, setLastLocalOptions] = useState<LocalWormsLaunchOptions | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<WormsSimulation | null>(null);
  const assetsRef = useRef<WormsAssetBundle | null>(null);
  const audioRef = useRef<DonbassWormsAudio | null>(null);
  const cameraRef = useRef<CameraViewportState>({
    centerX: WORLD_WIDTH / 2,
    centerY: WORLD_HEIGHT / 2,
    zoom: 1,
  });
  const manualCameraHoldRef = useRef(0);
  const hoverWorldRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; camX: number; camY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    camX: WORLD_WIDTH / 2,
    camY: WORLD_HEIGHT / 2,
    moved: false,
  });
  const inputRef = useRef<SimulationInputState>({
    moveLeft: false,
    moveRight: false,
    aimUp: false,
    aimDown: false,
    jetUp: false,
    jetLeft: false,
    jetRight: false,
  });

  const onlineMatchRef = useRef<WormsOnlineMatch | null>(null);
  useEffect(() => {
    onlineMatchRef.current = onlineMatch;
  }, [onlineMatch]);

  const botStateRef = useRef<{
    turnNumber: number;
    shotStageKey: number;
    plan: BotPlan | null;
    thinkTimer: number;
    walkTimer: number;
    didFire: boolean;
  }>({
    turnNumber: -1,
    shotStageKey: -1,
    plan: null,
    thinkTimer: 0,
    walkTimer: 0,
    didFire: false,
  });
  const lastLiveSyncMsRef = useRef(0);
  const lastAppliedFireSeqRef = useRef(0);
  const lastCommittedTurnRef = useRef(0);
  const activeTurnOwnerWasLocalRef = useRef(false);

  const getAudio = useCallback((): DonbassWormsAudio => {
    if (!audioRef.current) {
      audioRef.current = new DonbassWormsAudio();
    }
    return audioRef.current;
  }, []);

  const refreshOnlineRooms = useCallback(() => {
    if (!isAuthenticated) {
      return;
    }
    void dispatch(requestWormsOpenRooms());
  }, [dispatch, isAuthenticated]);

  const sendOnlineAction = useCallback(
    async (action: WormsOnlineAction) => {
      if (!isAuthenticated) {
        setOnlineError('Необходима авторизация на портале.');
        return;
      }
      setIsOnlineBusy(true);
      setOnlineError(null);
      try {
        await dispatch(requestWormsMatch(action)).unwrap();
        if (action.action === 'cancel') {
          void dispatch(requestWormsOpenRooms());
        }
      } catch (error) {
        setOnlineError(resolveOnlineErrorMessage(error));
        void dispatch(requestWormsMatch());
      } finally {
        setIsOnlineBusy(false);
      }
    },
    [dispatch, isAuthenticated],
  );

  const startBattleSimulation = useCallback(
    (config: WormsBattleConfig, initialOnlineMatch?: WormsOnlineMatch) => {
      const audio = getAudio();
      audio.unlock();
      audio.preloadCore();
      const simulation = new WormsSimulation(config, audio);
      simRef.current = simulation;
      lastAppliedFireSeqRef.current = initialOnlineMatch?.lastAction?.seq ?? 0;
      lastCommittedTurnRef.current = initialOnlineMatch?.turnNumber ?? 1;
      botStateRef.current = {
        turnNumber: -1,
        shotStageKey: -1,
        plan: null,
        thinkTimer: 0,
        walkTimer: 0,
        didFire: false,
      };

      if (initialOnlineMatch) {
        if (initialOnlineMatch.snapshot) {
          simulation.restoreFromSnapshot(initialOnlineMatch.snapshot, initialOnlineMatch.terrainOps);
        } else if (initialOnlineMatch.terrainOps.length > 0) {
          simulation.terrain.applyOperations(initialOnlineMatch.terrainOps);
          simulation.allTerrainOps = [...initialOnlineMatch.terrainOps];
        }
        simulation.wind = initialOnlineMatch.wind;
      }

      const bundle = loadWormsAssetBundle(config.mapId, () => {
        if (simRef.current === simulation && bundle.terrain && bundle.terrain.complete) {
          simulation.applyTerrainArtwork(bundle.terrain);
        }
      });
      assetsRef.current = bundle;
      if (bundle.terrain && bundle.terrain.complete) {
        simulation.applyTerrainArtwork(bundle.terrain);
      }

      cameraRef.current = {
        centerX: simulation.cameraFocusX,
        centerY: simulation.cameraFocusY,
        zoom: 1,
      };
      setHud(buildHudViewModel(simulation));
      setIsArsenalOpen(false);
      setScreen('battle');
    },
    [getAudio],
  );

  const handleStartLocalMatch = useCallback(
    (options: LocalWormsLaunchOptions) => {
      setLastLocalOptions(options);
      setActiveOnlineCode(null);
      const config = createLocalBattleConfig(options, playerDisplayName);
      startBattleSimulation(config);
    },
    [playerDisplayName, startBattleSimulation],
  );

  const dispatchFirePayload = useCallback(
    (payload: FireEventPayload) => {
      const simulation = simRef.current;
      if (!simulation) {
        return;
      }
      activeTurnOwnerWasLocalRef.current =
        simulation.canLocalHumanControl() || simulation.canCurrentClientSimulateBot();
      lastAppliedFireSeqRef.current = Math.max(lastAppliedFireSeqRef.current, payload.seq);
      const didFire = simulation.executeFireEvent(payload);
      if (!didFire) {
        return;
      }

      const currentMatch = onlineMatchRef.current;
      if (simulation.config.isOnline && currentMatch && currentMatch.status === 'active') {
        void dispatch(
          requestWormsMatch({
            action: 'fire',
            code: currentMatch.code,
            version: currentMatch.version,
            fire: payload,
          }),
        );
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    void dispatch(requestWormsMatch());
    void dispatch(requestWormsOpenRooms());
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (!onlineMatch) {
      if (activeOnlineCode !== null) {
        simRef.current = null;
        setHud(null);
        setActiveOnlineCode(null);
        setScreen('lobby');
      }
      return;
    }
    if (onlineMatch.status === 'active') {
      if (activeOnlineCode !== onlineMatch.code || screen !== 'battle' || !simRef.current?.config.isOnline) {
        setActiveOnlineCode(onlineMatch.code);
        const config = createOnlineBattleConfig(onlineMatch, currentUserId);
        startBattleSimulation(config, onlineMatch);
      } else if (simRef.current) {
        const sim = simRef.current;
        sim.config.isOnlineHost =
          (currentUserId !== null && onlineMatch.hostUserId === currentUserId)
          || (currentUserId === null && onlineMatch.mySlot === 0);
        sim.config.localSlotIndex = onlineMatch.mySlot;
        for (const seat of onlineMatch.seats) {
          const participant = sim.config.participants.find(
            (candidate) => candidate.slotIndex === seat.slotIndex,
          );
          if (participant) {
            participant.isBot = seat.isBot;
            if (seat.name) {
              participant.name = seat.name;
              participant.playerName = seat.name;
            }
          }
        }
        if (onlineMatch.snapshot && onlineMatch.turnNumber > sim.turnNumber) {
          sim.restoreFromSnapshot(onlineMatch.snapshot, onlineMatch.terrainOps);
          lastCommittedTurnRef.current = onlineMatch.turnNumber;
        }
        if (
          onlineMatch.lastAction
          && onlineMatch.lastAction.seq > lastAppliedFireSeqRef.current
          && onlineMatch.lastAction.actorSlot !== sim.config.localSlotIndex
        ) {
          lastAppliedFireSeqRef.current = onlineMatch.lastAction.seq;
          sim.executeFireEvent(onlineMatch.lastAction);
        }
      }
    } else if (onlineMatch.status === 'finished' && activeOnlineCode === onlineMatch.code && simRef.current) {
      simRef.current.winnerTeam = onlineMatch.winnerTeam;
      simRef.current.endReason = onlineMatch.reason;
      simRef.current.turnPhase = 'finished';
      setHud(buildHudViewModel(simRef.current));
    }
  }, [activeOnlineCode, currentUserId, onlineMatch, screen, startBattleSimulation]);

  useEffect(() => {
    if (!isAuthenticated || !onlineMatch || (onlineMatch.status !== 'waiting' && onlineMatch.status !== 'active')) {
      return;
    }
    const code = onlineMatch.code;
    const unsubscribe = subscribeMercure(`hate/match/${code}`, {
      onMessage: (raw) => {
        try {
          const parsed = JSON.parse(raw) as {
            type?: string;
            actorSlot?: number;
            frame?: LiveSyncFrame;
            fire?: FireEventPayload;
          };
          const sim = simRef.current;
          if (parsed.type === 'live_sync' && parsed.frame && sim && sim.config.isOnline) {
            if (parsed.actorSlot !== sim.config.localSlotIndex) {
              sim.applyLiveSyncFrame(parsed.frame);
            }
            return;
          }
          if (parsed.type === 'fire' && parsed.fire && sim && sim.config.isOnline) {
            if (parsed.fire.seq > lastAppliedFireSeqRef.current) {
              lastAppliedFireSeqRef.current = parsed.fire.seq;
              sim.executeFireEvent(parsed.fire);
            }
            void dispatch(requestWormsMatch());
            return;
          }
          void dispatch(requestWormsMatch());
        } catch {
          void dispatch(requestWormsMatch());
        }
      },
    });

    const pollInterval = window.setInterval(() => {
      void dispatch(requestWormsMatch());
    }, onlineMatch.status === 'waiting' ? 4000 : 8000);

    return () => {
      unsubscribe();
      window.clearInterval(pollInterval);
    };
  }, [dispatch, isAuthenticated, onlineMatch]);

  useEffect(() => {
    if (screen !== 'battle') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) {
        return;
      }
      if (event.code === 'Tab') {
        event.preventDefault();
        if (sim.canLocalHumanControl()) {
          setIsArsenalOpen((prev) => !prev);
        }
        return;
      }
      if (event.code === 'Escape' && isArsenalOpen) {
        setIsArsenalOpen(false);
        return;
      }
      if (isArsenalOpen) {
        return;
      }

      if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        event.preventDefault();
        inputRef.current.moveLeft = true;
        inputRef.current.jetLeft = true;
      } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        event.preventDefault();
        inputRef.current.moveRight = true;
        inputRef.current.jetRight = true;
      } else if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        event.preventDefault();
        inputRef.current.aimUp = true;
        inputRef.current.jetUp = true;
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        event.preventDefault();
        inputRef.current.aimDown = true;
      } else if (event.code === 'Enter' && !event.repeat && sim.canLocalHumanControl()) {
        event.preventDefault();
        sim.jumpForward();
      } else if (event.code === 'Backspace' && !event.repeat && sim.canLocalHumanControl()) {
        event.preventDefault();
        sim.backflip();
      } else if (event.code === 'KeyQ' && sim.canLocalHumanControl()) {
        sim.rotateGirder(-0.26);
      } else if (event.code === 'KeyE' && sim.canLocalHumanControl()) {
        sim.rotateGirder(0.26);
      } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(event.code) && sim.canLocalHumanControl()) {
        sim.setGrenadeFuse(Number(event.code.replace('Digit', '')));
      } else if (event.code === 'Space' && !event.repeat) {
        event.preventDefault();
        if (sim.projectiles.some((proj) => proj.kind === 'drone_sheep') && activeTurnOwnerWasLocalRef.current) {
          sim.detonateActiveSheep();
          return;
        }
        if (!sim.canLocalHumanControl()) {
          return;
        }
        if (sim.rope.isAttached) {
          sim.detachRope();
          return;
        }
        if (sim.jetpack.isActive) {
          sim.jetpack.isActive = false;
          return;
        }
        const spec = WEAPON_MAP[sim.selectedWeaponId];
        if (spec.isChargeable) {
          sim.startCharge();
        } else {
          const payload = sim.buildCurrentFirePayload(0.75);
          if (payload) {
            dispatchFirePayload(payload);
          }
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const sim = simRef.current;
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        inputRef.current.moveLeft = false;
        inputRef.current.jetLeft = false;
      } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        inputRef.current.moveRight = false;
        inputRef.current.jetRight = false;
      } else if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        inputRef.current.aimUp = false;
        inputRef.current.jetUp = false;
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        inputRef.current.aimDown = false;
      } else if (event.code === 'Space' && sim && sim.isCharging && sim.canLocalHumanControl()) {
        const payload = sim.buildCurrentFirePayload();
        if (payload) {
          dispatchFirePayload(payload);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [dispatchFirePayload, isArsenalOpen, screen]);

  useEffect(() => {
    if (screen !== 'battle') {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const sim = simRef.current;
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      const assets = assetsRef.current;

      if (sim && canvas && stage && assets) {
        const rect = stage.getBoundingClientRect();
        const width = Math.max(320, Math.floor(rect.width));
        const height = Math.max(320, Math.floor(rect.height));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.floor(width * dpr);
          canvas.height = Math.floor(height * dpr);
        }

        if (sim.turnPhase === 'aiming' && sim.canCurrentClientSimulateBot()) {
          const activeParticipant = sim.getActiveParticipant();
          const currentShotStageKey =
            sim.selectedWeaponId === 'shotgun' ? sim.remainingShotsThisTurn : 0;
          const isFollowUpShot =
            botStateRef.current.turnNumber === sim.turnNumber
            && botStateRef.current.didFire
            && sim.selectedWeaponId === 'shotgun'
            && sim.remainingShotsThisTurn > 0
            && botStateRef.current.shotStageKey !== currentShotStageKey;
          if (botStateRef.current.turnNumber !== sim.turnNumber || isFollowUpShot) {
            botStateRef.current = {
              turnNumber: sim.turnNumber,
              shotStageKey: currentShotStageKey,
              plan: planBotTurn(sim, activeParticipant?.botDifficulty ?? 'middle', sim.config.seed),
              thinkTimer: isFollowUpShot ? 0.55 : 0.75,
              walkTimer: 0,
              didFire: false,
            };
            if (botStateRef.current.plan) {
              botStateRef.current.walkTimer = botStateRef.current.plan.walkDurationSec;
            }
          }
          const bot = botStateRef.current;
          const activeUnit = sim.getActiveUnit();
          if (bot.plan && activeUnit && !bot.didFire) {
            if (bot.walkTimer > 0 && bot.plan.walkDir !== 0) {
              bot.walkTimer -= dt;
              const walkInput: SimulationInputState = {
                moveLeft: bot.plan.walkDir === -1,
                moveRight: bot.plan.walkDir === 1,
                aimUp: false,
                aimDown: false,
                jetUp: false,
                jetLeft: false,
                jetRight: false,
              };
              const tempAuto = sim.step(dt, walkInput);
              if (tempAuto) {
                dispatchFirePayload(tempAuto);
              }
            } else {
              bot.thinkTimer -= dt;
              activeUnit.facing = bot.plan.facing;
              activeUnit.aimAngleRad = bot.plan.aimAngleRad;
              const autoFire = sim.step(dt, inputRef.current);
              if (autoFire) {
                dispatchFirePayload(autoFire);
              }
              if (bot.thinkTimer <= 0) {
                bot.didFire = true;
                const payload = buildBotFirePayload(sim, bot.plan);
                if (payload) {
                  bot.shotStageKey =
                    payload.weaponId === 'shotgun' ? WEAPON_MAP.shotgun.shotsPerTurn : 0;
                  dispatchFirePayload(payload);
                }
              }
            }
          } else {
            const autoFire = sim.step(dt, inputRef.current);
            if (autoFire) {
              dispatchFirePayload(autoFire);
            }
          }
        } else {
          const autoFire = sim.step(dt, inputRef.current);
          if (autoFire) {
            dispatchFirePayload(autoFire);
          }
        }

        if (sim.config.isOnline && onlineMatchRef.current?.status === 'active') {
          const isTurnOwner = sim.canLocalHumanControl() || sim.canCurrentClientSimulateBot();
          if (isTurnOwner && (sim.turnPhase === 'aiming' || sim.turnPhase === 'retreat')) {
            activeTurnOwnerWasLocalRef.current = true;
            if (now - lastLiveSyncMsRef.current >= 220) {
              lastLiveSyncMsRef.current = now;
              const liveFrame = sim.exportLiveSyncFrame();
              if (liveFrame) {
                void publishWormsLiveSync(accessToken, onlineMatchRef.current.code, liveFrame);
              }
            }
          }

          const pendingCommit = sim.consumePendingTurnCommit();
          if (
            pendingCommit
            && activeTurnOwnerWasLocalRef.current
            && pendingCommit.nextTurnNumber > lastCommittedTurnRef.current
          ) {
            lastCommittedTurnRef.current = pendingCommit.nextTurnNumber;
            activeTurnOwnerWasLocalRef.current = false;
            const currentMatch = onlineMatchRef.current;
            void dispatch(
              requestWormsMatch({
                action: 'turn_commit',
                code: currentMatch.code,
                version: currentMatch.version,
                nextActiveSlot: pendingCommit.nextActiveSlot,
                nextRoundNumber: pendingCommit.nextRoundNumber,
                nextTurnNumber: pendingCommit.nextTurnNumber,
                nextWaterRise: pendingCommit.nextWaterRise,
                winnerTeam: pendingCommit.winnerTeam,
                reason: pendingCommit.reason,
                snapshot: pendingCommit.snapshot,
                terrainOps: pendingCommit.terrainOps,
              }),
            );
          }
        }

        manualCameraHoldRef.current = Math.max(0, manualCameraHoldRef.current - dt);
        if (!dragRef.current.active && manualCameraHoldRef.current <= 0) {
          const camLerp = Math.min(1, dt * 5);
          cameraRef.current.centerX += (sim.cameraFocusX - cameraRef.current.centerX) * camLerp;
          cameraRef.current.centerY += (sim.cameraFocusY - cameraRef.current.centerY) * camLerp;
        }
        cameraRef.current.centerX = Math.max(180, Math.min(WORLD_WIDTH - 180, cameraRef.current.centerX));
        cameraRef.current.centerY = Math.max(140, Math.min(WORLD_HEIGHT - 80, cameraRef.current.centerY));

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderDonbassWormsFrame(ctx, width, height, sim, assets, cameraRef.current, hoverWorldRef.current);
          ctx.restore();
        }

        hudTimer += dt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          setHud(buildHudViewModel(sim));
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [accessToken, dispatch, dispatchFirePayload, screen]);

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    getAudio().setMuted(nextMuted);
  };

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button === 2) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const worldPoint = screenToWorldPoint(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
      cameraRef.current,
    );
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      camX: cameraRef.current.centerX,
      camY: cameraRef.current.centerY,
      moved: false,
    };

    const sim = simRef.current;
    if (!sim || !sim.canLocalHumanControl() || sim.turnPhase !== 'aiming') {
      return;
    }
    const spec = WEAPON_MAP[sim.selectedWeaponId];
    if (spec.isTargetSelected) {
      sim.setTargetPoint(worldPoint.x, worldPoint.y);
      if (sim.selectedWeaponId !== 'homing_missile') {
        const payload = sim.buildCurrentFirePayload(0.8);
        if (payload) {
          dispatchFirePayload(payload);
        }
      }
    }
  };

  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const worldPoint = screenToWorldPoint(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
      cameraRef.current,
    );
    hoverWorldRef.current = worldPoint;

    if (dragRef.current.active) {
      const dx = event.clientX - dragRef.current.startX;
      const dy = event.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) {
        dragRef.current.moved = true;
        manualCameraHoldRef.current = 3;
        cameraRef.current.centerX = dragRef.current.camX - dx / cameraRef.current.zoom;
        cameraRef.current.centerY = dragRef.current.camY - dy / cameraRef.current.zoom;
      }
      return;
    }

    const sim = simRef.current;
    if (sim && sim.canLocalHumanControl() && sim.turnPhase === 'aiming' && !sim.isCharging) {
      const spec = WEAPON_MAP[sim.selectedWeaponId];
      if (!spec.isTargetSelected) {
        sim.aimTowardWorldPoint(worldPoint.x, worldPoint.y);
      }
    }
  };

  const handleCanvasPointerUp = () => {
    dragRef.current.active = false;
  };

  const handleCanvasWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = event.deltaY > 0 ? 0.9 : 1.11;
    cameraRef.current.zoom = Math.max(0.62, Math.min(1.85, cameraRef.current.zoom * factor));
    manualCameraHoldRef.current = 2.5;
  };

  const handleExitToLobby = () => {
    if (activeOnlineCode && onlineMatch?.status === 'finished') {
      dispatch(clearWormsMatch());
    }
    setActiveOnlineCode(null);
    simRef.current = null;
    setScreen('lobby');
    refreshOnlineRooms();
  };

  if (screen === 'lobby') {
    return (
      <WormsLobby
        match={onlineMatch}
        openRooms={openRooms}
        currentUserId={currentUserId}
        isAuthenticated={isAuthenticated}
        isOnlineBusy={isOnlineBusy}
        isLoadingRooms={isLoadingRooms}
        onlineError={onlineError}
        onStartLocalMatch={handleStartLocalMatch}
        onOnlineAction={(action) => void sendOnlineAction(action)}
        onRefreshRooms={refreshOnlineRooms}
      />
    );
  }

  const currentMapSpec = hud ? getDonbassMapSpec(hud.mapId) : null;
  const selectedWeapon = hud ? WEAPON_MAP[hud.selectedWeaponId] : WEAPON_MAP.bazooka;
  const selectedAmmo = hud ? (hud.ammo[hud.selectedWeaponId] ?? 0) : INFINITE_AMMO;
  const windPercent = Math.min(50, Math.abs(hud?.wind ?? 0) * 50);

  return (
    <div ref={stageRef} className={styles.battleStage}>
      <canvas
        ref={canvasRef}
        className={styles.battleCanvas}
        onContextMenu={(event) => {
          event.preventDefault();
          if (simRef.current?.canLocalHumanControl()) {
            setIsArsenalOpen((prev) => !prev);
          }
        }}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        onWheel={handleCanvasWheel}
      />

      {hud && (
        <>
          <div className={styles.hudTopBar}>
            <div className={styles.hudTopLeft}>
              <div className={`${styles.hudChip} ${styles.timerBox} ${hud.turnTimerSec <= 5 ? styles.timerDanger : ''}`}>
                {hud.turnPhase === 'retreat' ? `${hud.retreatTimerSec}с` : `${hud.turnTimerSec}`}
              </div>
              <div className={styles.hudChip}>
                <span>{currentMapSpec?.name}</span>
                <span>·</span>
                <span>Раунд {hud.roundNumber}</span>
                {hud.isSuddenDeath && <span style={{ color: '#f87171' }}>· ВНЕЗАПНАЯ СМЕРТЬ</span>}
              </div>
              <div className={styles.hudChip}>
                <span>Ход: {hud.activeParticipantName} ({hud.activeUnitName})</span>
              </div>
            </div>

            <div className={styles.hudTopCenter}>
              <div className={styles.hudChip}>
                <div className={styles.windBarWrap}>
                  <span>Ветер</span>
                  <div className={styles.windTrack}>
                    <div className={styles.windCenterLine} />
                    <div
                      className={styles.windFill}
                      style={
                        hud.wind >= 0
                          ? { left: '50%', width: `${windPercent}%` }
                          : { right: '50%', width: `${windPercent}%` }
                      }
                    />
                  </div>
                  <span>{hud.wind >= 0 ? '→' : '←'}</span>
                </div>
              </div>
              {activeOnlineCode && (
                <div className={styles.hudChip}>
                  <span>Комната {activeOnlineCode}</span>
                </div>
              )}
            </div>

            <div className={styles.hudTopRight}>
              <Button size="sm" variant="secondary" onPress={handleToggleMute}>
                {isMuted ? <VolumeSlash aria-hidden /> : <Volume aria-hidden />}
                {isMuted ? 'Без звука' : 'Звук'}
              </Button>
              {activeOnlineCode && onlineMatch?.status === 'active' ? (
                <>
                  {onlineMatch.canClaimTimeout && (
                    <Button
                      size="sm"
                      isDisabled={isOnlineBusy}
                      onPress={() =>
                        void sendOnlineAction({
                          action: 'timeout',
                          code: onlineMatch.code,
                          version: onlineMatch.version,
                        })
                      }
                    >
                      Победа по таймауту
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="danger"
                    isDisabled={isOnlineBusy}
                    onPress={() =>
                      void sendOnlineAction({
                        action: 'resign',
                        code: onlineMatch.code,
                        version: onlineMatch.version,
                      })
                    }
                  >
                    Сдаться
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="secondary" onPress={handleExitToLobby}>
                  В лобби
                </Button>
              )}
            </div>
          </div>

          <div className={styles.hudBottomBar}>
            <div className={styles.teamBarsPanel}>
              {hud.teamHealths.map((team) => (
                <div key={team.teamIndex} className={styles.teamBarRow}>
                  <span className={styles.teamBarName} style={{ color: team.color }}>
                    {team.name}
                  </span>
                  <div className={styles.teamHpTrack}>
                    <div
                      className={styles.teamHpFill}
                      style={{
                        width: `${Math.round((team.hp / team.maxHp) * 100)}%`,
                        backgroundColor: team.color,
                      }}
                    />
                  </div>
                  <span>{team.hp}</span>
                </div>
              ))}
            </div>

            <div className={styles.weaponDock}>
              <button
                type="button"
                className={styles.weaponQuickBtn}
                disabled={!hud.canControl}
                onClick={() => setIsArsenalOpen(true)}
              >
                <span>{selectedWeapon.iconGlyph}</span>
                <span>{selectedWeapon.name}</span>
                <span style={{ color: '#fde047' }}>
                  {selectedAmmo === INFINITE_AMMO ? '∞' : `×${selectedAmmo}`}
                </span>
                <span style={{ opacity: 0.7 }}>(Tab / ПКМ)</span>
              </button>

              {selectedWeapon.hasFuse && hud.canControl && (
                <div className={styles.buttonGroup}>
                  {[1, 2, 3, 4, 5].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={`${styles.fuseButton} ${hud.grenadeFuseSec === sec ? styles.fuseButtonActive : ''}`}
                      onClick={() => simRef.current?.setGrenadeFuse(sec)}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              )}

              {hud.selectedWeaponId === 'girder' && hud.canControl && (
                <div className={styles.buttonGroup}>
                  <Button size="sm" variant="secondary" onPress={() => simRef.current?.rotateGirder(-0.32)}>
                    ⟲ Q
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => simRef.current?.rotateGirder(0.32)}>
                    ⟳ E
                  </Button>
                </div>
              )}

              {hud.isJetpacking && (
                <span className={styles.hudChip}>Топливо: {Math.round(hud.jetpackFuel * 100)}%</span>
              )}

              {hud.hasActiveSheep && (
                <Button size="sm" variant="danger" onPress={() => simRef.current?.detonateActiveSheep()}>
                  Подорвать Овцу (Пробел)
                </Button>
              )}

              {hud.canControl && !selectedWeapon.isTargetSelected && (
                <Button
                  size="sm"
                  onPress={() => {
                    const sim = simRef.current;
                    if (!sim) {
                      return;
                    }
                    const payload = sim.buildCurrentFirePayload(0.72);
                    if (payload) {
                      dispatchFirePayload(payload);
                    }
                  }}
                >
                  Огонь!
                </Button>
              )}
            </div>
          </div>

          <WeaponArsenalModal
            isOpen={isArsenalOpen}
            selectedWeaponId={hud.selectedWeaponId}
            grenadeFuseSec={hud.grenadeFuseSec}
            ammo={hud.ammo}
            onSelectWeapon={(weaponId) => {
              simRef.current?.selectWeapon(weaponId);
              if (simRef.current) {
                setHud(buildHudViewModel(simRef.current));
              }
            }}
            onChangeFuse={(sec) => {
              simRef.current?.setGrenadeFuse(sec);
              if (simRef.current) {
                setHud(buildHudViewModel(simRef.current));
              }
            }}
            onClose={() => setIsArsenalOpen(false)}
          />

          {hud.turnPhase === 'finished' && (
            <div className={styles.victoryOverlay}>
              <div className={styles.victoryCard}>
                <h2 className={styles.heroTitle}>
                  {hud.winnerTeam === -1
                    ? 'Боевая ничья!'
                    : `Победа: ${hud.teamHealths.find((t) => t.teamIndex === hud.winnerTeam)?.name ?? 'IT-Отдел ДСК'}!`}
                </h2>
                <p className={styles.cardHint}>
                  Локация: {currentMapSpec?.name} · Раундов сыграно: {hud.roundNumber}
                </p>
                {onlineMatch?.ratingDelta !== null && onlineMatch?.ratingDelta !== undefined && (
                  <p style={{ color: onlineMatch.ratingDelta >= 0 ? '#4ade80' : '#f87171', fontWeight: 700 }}>
                    Изменение рейтинга Elo: {onlineMatch.ratingDelta >= 0 ? `+${onlineMatch.ratingDelta}` : onlineMatch.ratingDelta}
                  </p>
                )}
                <div className={styles.buttonGroup}>
                  {!activeOnlineCode && lastLocalOptions && (
                    <Button onPress={() => handleStartLocalMatch(lastLocalOptions)}>
                      Сыграть ещё раз
                    </Button>
                  )}
                  <Button variant="secondary" onPress={handleExitToLobby}>
                    Вернуться в лобби
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
