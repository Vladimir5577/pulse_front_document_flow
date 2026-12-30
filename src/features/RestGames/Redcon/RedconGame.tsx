'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { getCampaignMission } from './campaign';
import { UTILITY_CATALOG, WEAPON_CATALOG } from './catalog';
import { createDefaultLoadout } from './fortresses';
import styles from './RedconGame.module.css';
import { RedconBottomDeck, RedconTopBar } from './RedconHud';
import {
  createRedconRenderer,
  pickRoomAtWorldPoint,
  pickSoldierAtWorldPoint,
  screenPointToWorld,
  type RedconRenderInteractionState,
} from './renderer';
import { computeHudSnapshot, createBattleState, dispatchBattleAction, stepBattleState } from './simulation';
import { createRedconSoundController, type RedconSoundController, type RedconSoundKind } from './sound';
import {
  applyMissionVictoryReward,
  createInitialPlayerProfile,
  loadPlayerProfile,
  savePlayerProfile,
} from './storage';
import type {
  BattleAction,
  BattleOutcome,
  BattleState,
  EquipmentTier,
  FortressLoadout,
  HudSnapshot,
  PlayerProfile,
  RoomState,
  Side,
  SoundEventType,
  VictoryType,
  WeaponFireModeId,
} from './types';

interface HoveredRoomTooltip {
  roomId: string;
  side: Side;
  name: string;
  tierLabel: string;
  hp: number;
  maxHp: number;
  isPowered: boolean;
  isPowerRequested: boolean;
  isDestroyed: boolean;
  fireLevel: number;
  toxinLevel: number;
  empStunTimer: number;
  operatorCount: number;
  screenX: number;
  screenY: number;
}

const HUD_REFRESH_INTERVAL_MS = 60;
const MAX_FRAME_DELTA_SECONDS = 0.05;

const CampaignMapModal = dynamic(
  () => import('./CampaignMapModal').then((module) => module.CampaignMapModal),
  { ssr: false }
);

const FortressBuilderModal = dynamic(
  () => import('./FortressBuilderModal').then((module) => module.FortressBuilderModal),
  { ssr: false }
);

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

function mapSoundEventToKind(eventType: SoundEventType): RedconSoundKind {
  switch (eventType) {
    case 'cannon_fire':
      return 'cannon_light';
    case 'heavy_cannon_fire':
      return 'cannon_heavy';
    case 'mortar_fire':
      return 'mortar';
    case 'missile_launch':
      return 'missile';
    case 'emp_fire':
    case 'emp_hit':
    case 'scrambler_pulse':
      return 'emp';
    case 'laser_beam':
      return 'laser';
    case 'explosion':
      return 'explosion_small';
    case 'nuclear_explosion':
    case 'room_destroyed':
      return 'explosion_heavy';
    case 'flak_burst':
    case 'autocannon_burst':
    case 'laser_intercept':
      return 'intercept';
    case 'shield_absorb':
      return 'shield_hit';
    case 'airship_launch':
      return 'boarding';
    case 'alarm_fire':
      return 'alarm';
    case 'victory':
      return 'victory';
    case 'defeat':
      return 'defeat';
    case 'ui_click':
      return 'ui_click';
  }
}

function resolveProfileLoadout(profile: PlayerProfile): FortressLoadout {
  return profile.loadoutsByFortress[profile.activeFortressId] ?? createDefaultLoadout(profile.activeFortressId);
}

function formatTierBadge(tier: EquipmentTier): string {
  switch (tier) {
    case 1:
      return 'Mk I';
    case 2:
      return 'Mk II';
    case 3:
      return 'Mk III';
  }
}

function formatRoomDisplayName(room: RoomState): { name: string; tierLabel: string } {
  if (room.weapon) {
    const weaponDef = WEAPON_CATALOG[room.weapon.weaponId];
    return {
      name: weaponDef.name,
      tierLabel: formatTierBadge(room.weapon.tier),
    };
  }
  if (room.utilityId) {
    const utilityDef = UTILITY_CATALOG[room.utilityId];
    return {
      name: utilityDef.name,
      tierLabel: formatTierBadge(room.utilityTier),
    };
  }
  return { name: 'Отсек', tierLabel: '' };
}

function formatShortRoomLabel(room: RoomState): string {
  if (room.weapon) {
    return WEAPON_CATALOG[room.weapon.weaponId].shortName;
  }
  if (room.utilityId) {
    return UTILITY_CATALOG[room.utilityId].shortName;
  }
  return room.slotId.toUpperCase();
}

function formatVictoryHeading(outcome: BattleOutcome): string {
  if (outcome.winner !== 'player') {
    return 'ПОРАЖЕНИЕ';
  }
  const headingByType: Record<VictoryType, string> = {
    annihilation: 'УНИЧТОЖЕНИЕ',
    takeover: 'ЗАХВАТ',
    attrition: 'ИСТОЩЕНИЕ',
  };
  return headingByType[outcome.victoryType];
}

function formatOutcomeDebrief(outcome: BattleOutcome, enemyCommander: string): string {
  if (outcome.winner !== 'player') {
    return `Крепость потеряна в бою против ${enemyCommander}. Пересмотрите планировку, усильте ПВО и повторите штурм.`;
  }
  switch (outcome.victoryType) {
    case 'annihilation':
      return `Укрепление противника (${enemyCommander}) полностью разрушено массированным артиллерийским огнём.`;
    case 'takeover':
      return `Штурмовые группы подавили гарнизон и захватили командный пункт ${enemyCommander}.`;
    case 'attrition':
      return `Оборона ${enemyCommander} сломлена полным уничтожением личного состава крепости.`;
  }
}

function formatDurationClock(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function createBattleForMission(profile: PlayerProfile, missionNumber: number): BattleState {
  const mission = getCampaignMission(missionNumber);
  return createBattleState({
    mission,
    playerLoadout: resolveProfileLoadout(profile),
    playerPerks: profile.activePerks,
  });
}

function buildEnemyRoomLabels(state: BattleState): Record<string, string> {
  const labelMap: Record<string, string> = {};
  for (const room of state.enemyFortress.rooms) {
    labelMap[room.roomId] = formatShortRoomLabel(room);
  }
  return labelMap;
}

interface InitialRedconState {
  profile: PlayerProfile;
  battle: BattleState;
  hud: HudSnapshot;
  enemyRoomLabelsById: Record<string, string>;
}

function createInitialRedconState(): InitialRedconState {
  const initialProfile = createInitialPlayerProfile();
  const initialBattle = createBattleForMission(initialProfile, 1);
  return {
    profile: initialProfile,
    battle: initialBattle,
    hud: computeHudSnapshot(initialBattle),
    enemyRoomLabelsById: buildEnemyRoomLabels(initialBattle),
  };
}

export function RedconGame() {
  const dispatch = useAppDispatch();
  const accountId = useAppSelector((state) => state.auth.user?.id ?? null);
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));

  const [initialState] = useState<InitialRedconState>(createInitialRedconState);
  const [profile, setProfile] = useState<PlayerProfile>(initialState.profile);
  const [activeMissionNumber, setActiveMissionNumber] = useState<number>(1);
  const [isFortressModalOpen, setIsFortressModalOpen] = useState<boolean>(false);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [pendingAirshipRoomId, setPendingAirshipRoomId] = useState<string | null>(null);
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredRoomTooltip | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(initialState.hud);
  const [enemyRoomLabelsById, setEnemyRoomLabelsById] = useState<Record<string, string>>(
    initialState.enemyRoomLabelsById
  );

  const battleStateRef = useRef<BattleState | null>(initialState.battle);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tooltipElementRef = useRef<HTMLDivElement | null>(null);
  const tooltipPositionRef = useRef<{ left: number; top: number }>({ left: 8, top: 8 });
  const viewportSizeRef = useRef<{ width: number; height: number }>({ width: 1280, height: 720 });
  const rendererRef = useRef<ReturnType<typeof createRedconRenderer> | null>(null);
  const soundControllerRef = useRef<RedconSoundController | null>(null);
  const outcomeRecordedRef = useRef<boolean>(false);
  const isModalOpenRef = useRef<boolean>(false);
  const activeMissionRef = useRef<number>(1);
  const profileRef = useRef<PlayerProfile>(profile);
  const accountIdRef = useRef<number | null>(accountId);
  const isAuthenticatedRef = useRef<boolean>(isAuthenticated);
  const loadedAccountKeyRef = useRef<string | null>(null);

  const interactionRef = useRef<RedconRenderInteractionState>({
    selectedWeaponRoomId: null,
    selectedSoldierId: null,
    hoveredRoomId: null,
    pointerWorldX: null,
    pointerWorldY: null,
  });

  useEffect(() => {
    isModalOpenRef.current = isFortressModalOpen || isCampaignModalOpen;
  }, [isFortressModalOpen, isCampaignModalOpen]);

  useEffect(() => {
    activeMissionRef.current = activeMissionNumber;
  }, [activeMissionNumber]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    accountIdRef.current = accountId;
    isAuthenticatedRef.current = isAuthenticated;
  }, [accountId, isAuthenticated]);

  useEffect(() => {
    if (tooltipElementRef.current && hoveredTooltip) {
      tooltipElementRef.current.style.left = `${tooltipPositionRef.current.left}px`;
      tooltipElementRef.current.style.top = `${tooltipPositionRef.current.top}px`;
    }
  }, [hoveredTooltip]);

  const syncInteractionFromState = useCallback((state: BattleState) => {
    interactionRef.current.selectedWeaponRoomId = state.selectedWeaponRoomId;
    interactionRef.current.selectedSoldierId = state.selectedSoldierIds[0] ?? null;
  }, []);

  const refreshHudImmediate = useCallback(() => {
    const state = battleStateRef.current;
    if (!state) {
      return;
    }
    syncInteractionFromState(state);
    setHud(computeHudSnapshot(state));
  }, [syncInteractionFromState]);

  const playClickSound = useCallback(() => {
    const controller = soundControllerRef.current;
    if (!controller) {
      return;
    }
    controller.unlock();
    controller.play('ui_click');
  }, []);

  const startMissionBattle = useCallback(
    (targetProfile: PlayerProfile, missionNumber: number) => {
      const nextBattle = createBattleForMission(targetProfile, missionNumber);
      battleStateRef.current = nextBattle;
      outcomeRecordedRef.current = false;
      setActiveMissionNumber(missionNumber);
      setPendingAirshipRoomId(null);
      setHoveredTooltip(null);
      rendererRef.current?.resetEffects();
      syncInteractionFromState(nextBattle);
      setEnemyRoomLabelsById(buildEnemyRoomLabels(nextBattle));
      setHud(computeHudSnapshot(nextBattle));
    },
    [syncInteractionFromState]
  );

  const sendBattleAction = useCallback(
    (action: BattleAction) => {
      const state = battleStateRef.current;
      if (!state) {
        return;
      }
      soundControllerRef.current?.unlock();
      dispatchBattleAction(state, action);
      refreshHudImmediate();
    },
    [refreshHudImmediate]
  );

  useEffect(() => {
    const soundController = createRedconSoundController();
    soundControllerRef.current = soundController;
    rendererRef.current = createRedconRenderer();

    return () => {
      soundController.dispose();
      soundControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const accountKey = accountId !== null ? String(accountId) : 'guest';
    if (loadedAccountKeyRef.current === accountKey) {
      return;
    }
    const isFirstHydration = loadedAccountKeyRef.current === null;
    loadedAccountKeyRef.current = accountKey;

    const storedProfile = loadPlayerProfile(accountId);
    profileRef.current = storedProfile;
    const startMission = Math.min(12, Math.max(1, storedProfile.highestUnlockedMission));
    const hasMatchingInitialBattle =
      isFirstHydration &&
      startMission === 1 &&
      battleStateRef.current !== null &&
      JSON.stringify(storedProfile) === JSON.stringify(initialState.profile);

    if (hasMatchingInitialBattle && battleStateRef.current) {
      syncInteractionFromState(battleStateRef.current);
    } else {
      setProfile(storedProfile);
      startMissionBattle(storedProfile, startMission);
    }
  }, [accountId, initialState.profile, startMissionBattle, syncInteractionFromState]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) {
        return;
      }
      const state = battleStateRef.current;
      if (state && !state.isPaused && state.outcome === null) {
        dispatchBattleAction(state, { type: 'set_pause', isPaused: true });
        refreshHudImmediate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshHudImmediate]);

  useEffect(() => {
    const stageElement = stageRef.current;
    const canvasElement = canvasRef.current;
    if (!stageElement || !canvasElement) {
      return;
    }

    const resizeCanvasToStage = () => {
      const rect = stageElement.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.floor(rect.width));
      const cssHeight = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      viewportSizeRef.current = { width: cssWidth, height: cssHeight };
      const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
      if (canvasElement.width !== pixelWidth || canvasElement.height !== pixelHeight) {
        canvasElement.width = pixelWidth;
        canvasElement.height = pixelHeight;
      }
    };

    resizeCanvasToStage();
    const observer = new ResizeObserver(resizeCanvasToStage);
    observer.observe(stageElement);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let animationFrameId = 0;
    let lastTimestamp = performance.now();
    let lastHudSyncTimestamp = lastTimestamp;

    const tickFrame = (timestamp: number) => {
      const rawDelta = (timestamp - lastTimestamp) / 1000;
      const deltaSeconds = Math.max(0, Math.min(MAX_FRAME_DELTA_SECONDS, rawDelta));
      lastTimestamp = timestamp;

      const state = battleStateRef.current;
      const renderer = rendererRef.current;
      const canvasElement = canvasRef.current;

      if (state && renderer && canvasElement) {
        const isSimulationActive =
          !isModalOpenRef.current && !state.isPaused && state.outcome === null;
        if (isSimulationActive) {
          stepBattleState(state, deltaSeconds);
        }

        if (state.visualEvents.length > 0 || state.soundEvents.length > 0) {
          if (state.visualEvents.length > 0) {
            renderer.ingestVisualEvents(state.visualEvents);
          }
          const soundController = soundControllerRef.current;
          if (soundController && state.soundEvents.length > 0) {
            for (const soundEvent of state.soundEvents) {
              soundController.play(
                mapSoundEventToKind(soundEvent.type),
                soundEvent.volume,
                soundEvent.pan
              );
            }
          }
          dispatchBattleAction(state, { type: 'drain_events' });
        }

        if (state.outcome && !outcomeRecordedRef.current) {
          outcomeRecordedRef.current = true;
          const updatedProfile = applyMissionVictoryReward(
            profileRef.current,
            activeMissionRef.current,
            state.outcome
          );
          profileRef.current = updatedProfile;
          savePlayerProfile(updatedProfile, accountIdRef.current);
          setProfile(updatedProfile);
          if (state.outcome.winner === 'player' && isAuthenticatedRef.current) {
            void dispatch(
              requestLeaderboard({ game: 'bastion', score: updatedProfile.xp })
            );
          }
          syncInteractionFromState(state);
          setHud(computeHudSnapshot(state));
          lastHudSyncTimestamp = timestamp;
        }

        const context = canvasElement.getContext('2d');
        if (context) {
          const { width, height } = viewportSizeRef.current;
          const dpr = canvasElement.width / Math.max(1, width);
          const animationDeltaSeconds =
            state.isPaused || isModalOpenRef.current ? 0 : deltaSeconds * state.speed;
          context.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderer.render(
            context,
            state,
            interactionRef.current,
            animationDeltaSeconds,
            width,
            height
          );
        }

        if (
          isSimulationActive &&
          state.outcome === null &&
          timestamp - lastHudSyncTimestamp >= HUD_REFRESH_INTERVAL_MS
        ) {
          syncInteractionFromState(state);
          setHud(computeHudSnapshot(state));
          lastHudSyncTimestamp = timestamp;
        }
      }

      animationFrameId = window.requestAnimationFrame(tickFrame);
    };

    animationFrameId = window.requestAnimationFrame(tickFrame);
    return () => window.cancelAnimationFrame(animationFrameId);
  }, [dispatch, syncInteractionFromState]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableEventTarget(event.target)) {
        return;
      }

      if (isModalOpenRef.current) {
        if (event.code === 'Escape') {
          setIsFortressModalOpen(false);
          setIsCampaignModalOpen(false);
        }
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const state = battleStateRef.current;
      if (!state) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        sendBattleAction({ type: 'toggle_pause' });
        return;
      }

      if (event.code === 'KeyF') {
        event.preventDefault();
        sendBattleAction({ type: 'set_speed', speed: state.speed === 1 ? 2 : 1 });
        return;
      }

      if (event.code === 'Escape') {
        event.preventDefault();
        setPendingAirshipRoomId(null);
        dispatchBattleAction(state, { type: 'select_weapon_room', roomId: null });
        dispatchBattleAction(state, { type: 'select_soldiers', soldierIds: [] });
        refreshHudImmediate();
        return;
      }

      if (event.code.startsWith('Digit')) {
        const digitNumber = Number(event.code.slice(5));
        if (digitNumber >= 1 && digitNumber <= 9) {
          const playerSoldiers = state.soldiers.filter(
            (soldier) => soldier.side === 'player' && soldier.hp > 0
          );
          const chosenSoldier = playerSoldiers[digitNumber - 1];
          if (chosenSoldier) {
            event.preventDefault();
            setPendingAirshipRoomId(null);
            dispatchBattleAction(state, { type: 'select_weapon_room', roomId: null });
            dispatchBattleAction(state, {
              type: 'select_soldiers',
              soldierIds: [chosenSoldier.soldierId],
            });
            playClickSound();
            refreshHudImmediate();
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playClickSound, refreshHudImmediate, sendBattleAction]);

  const updateTooltipForPointer = useCallback(
    (clientX: number, clientY: number) => {
      const canvasElement = canvasRef.current;
      const stageElement = stageRef.current;
      const state = battleStateRef.current;
      if (!canvasElement || !stageElement || !state) {
        return;
      }

      const canvasRect = canvasElement.getBoundingClientRect();
      const { worldX, worldY } = screenPointToWorld(canvasRect, clientX, clientY);
      interactionRef.current.pointerWorldX = worldX;
      interactionRef.current.pointerWorldY = worldY;

      const pickedRoom = pickRoomAtWorldPoint(state, worldX, worldY);
      interactionRef.current.hoveredRoomId = pickedRoom?.roomId ?? null;

      if (!pickedRoom) {
        setHoveredTooltip((previous) => (previous ? null : previous));
        return;
      }

      const fortress = pickedRoom.side === 'player' ? state.playerFortress : state.enemyFortress;
      const room = fortress.rooms.find((candidate) => candidate.roomId === pickedRoom.roomId);
      if (!room) {
        setHoveredTooltip(null);
        return;
      }

      const stageRect = stageElement.getBoundingClientRect();
      const rawLeft = clientX - stageRect.left + 16;
      const rawTop = clientY - stageRect.top + 16;
      const clampedLeft = Math.min(Math.max(8, rawLeft), Math.max(8, stageRect.width - 256));
      const clampedTop = Math.min(Math.max(8, rawTop), Math.max(8, stageRect.height - 132));
      tooltipPositionRef.current = { left: clampedLeft, top: clampedTop };
      if (tooltipElementRef.current) {
        tooltipElementRef.current.style.left = `${clampedLeft}px`;
        tooltipElementRef.current.style.top = `${clampedTop}px`;
      }

      const { name, tierLabel } = formatRoomDisplayName(room);
      const nextHp = Math.round(room.hp);
      const nextFireLevel = Math.round(room.fireLevel);
      const nextToxinLevel = Math.round(room.toxinLevel);
      const nextEmpSeconds = room.empStunTimer > 0.1 ? Math.ceil(room.empStunTimer) : 0;
      const nextOperatorCount = room.operatorIds.length;

      setHoveredTooltip((previous) => {
        if (
          previous &&
          previous.roomId === room.roomId &&
          previous.name === name &&
          previous.tierLabel === tierLabel &&
          previous.hp === nextHp &&
          previous.maxHp === room.maxHp &&
          previous.isPowered === room.isPowered &&
          previous.isPowerRequested === room.isPowerRequested &&
          previous.isDestroyed === room.isDestroyed &&
          previous.fireLevel === nextFireLevel &&
          previous.toxinLevel === nextToxinLevel &&
          previous.empStunTimer === nextEmpSeconds &&
          previous.operatorCount === nextOperatorCount
        ) {
          return previous;
        }
        return {
          roomId: room.roomId,
          side: room.side,
          name,
          tierLabel,
          hp: nextHp,
          maxHp: room.maxHp,
          isPowered: room.isPowered,
          isPowerRequested: room.isPowerRequested,
          isDestroyed: room.isDestroyed,
          fireLevel: nextFireLevel,
          toxinLevel: nextToxinLevel,
          empStunTimer: nextEmpSeconds,
          operatorCount: nextOperatorCount,
          screenX: clampedLeft,
          screenY: clampedTop,
        };
      });
    },
    []
  );

  const onCanvasPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (event.pointerType === 'touch') {
        interactionRef.current.hoveredRoomId = null;
        interactionRef.current.pointerWorldX = null;
        interactionRef.current.pointerWorldY = null;
        setHoveredTooltip((previous) => (previous ? null : previous));
        return;
      }
      updateTooltipForPointer(event.clientX, event.clientY);
    },
    [updateTooltipForPointer]
  );

  const onCanvasPointerLeave = useCallback(() => {
    interactionRef.current.hoveredRoomId = null;
    interactionRef.current.pointerWorldX = null;
    interactionRef.current.pointerWorldY = null;
    setHoveredTooltip(null);
  }, []);

  const onCanvasClick = useCallback(
    (event: ReactMouseEvent<HTMLCanvasElement>) => {
      const canvasElement = canvasRef.current;
      const state = battleStateRef.current;
      if (!canvasElement || !state || state.outcome) {
        return;
      }

      soundControllerRef.current?.unlock();
      const canvasRect = canvasElement.getBoundingClientRect();
      const { worldX, worldY } = screenPointToWorld(canvasRect, event.clientX, event.clientY);

      const pickedRoom = pickRoomAtWorldPoint(state, worldX, worldY);

      if (pendingAirshipRoomId) {
        if (pickedRoom && pickedRoom.side === 'enemy') {
          dispatchBattleAction(state, {
            type: 'launch_airship',
            roomId: pendingAirshipRoomId,
            targetRoomId: pickedRoom.roomId,
          });
          setPendingAirshipRoomId(null);
          playClickSound();
          refreshHudImmediate();
        }
        return;
      }

      const pickedSoldierId = pickSoldierAtWorldPoint(state, worldX, worldY);
      if (pickedSoldierId) {
        const clickedSoldier = state.soldiers.find(
          (soldier) => soldier.soldierId === pickedSoldierId && soldier.side === 'player'
        );
        if (clickedSoldier) {
          dispatchBattleAction(state, { type: 'select_weapon_room', roomId: null });
          dispatchBattleAction(state, {
            type: 'select_soldiers',
            soldierIds: [clickedSoldier.soldierId],
          });
          playClickSound();
          refreshHudImmediate();
          return;
        }
      }

      if (!pickedRoom) {
        dispatchBattleAction(state, { type: 'select_weapon_room', roomId: null });
        dispatchBattleAction(state, { type: 'select_soldiers', soldierIds: [] });
        refreshHudImmediate();
        return;
      }

      if (state.selectedSoldierIds.length > 0) {
        const hasBoardingSelected = state.soldiers.some(
          (soldier) =>
            state.selectedSoldierIds.includes(soldier.soldierId) &&
            soldier.currentFortressSide === 'enemy'
        );
        if (pickedRoom.side === 'player' || (pickedRoom.side === 'enemy' && hasBoardingSelected)) {
          dispatchBattleAction(state, {
            type: 'order_soldiers_to_room',
            soldierIds: state.selectedSoldierIds,
            targetRoomId: pickedRoom.roomId,
          });
          refreshHudImmediate();
          return;
        }
      }

      if (pickedRoom.side === 'player') {
        const clickedPlayerRoom = state.playerFortress.rooms.find(
          (room) => room.roomId === pickedRoom.roomId
        );
        if (clickedPlayerRoom?.weapon) {
          dispatchBattleAction(state, { type: 'select_soldiers', soldierIds: [] });
          dispatchBattleAction(state, {
            type: 'select_weapon_room',
            roomId: clickedPlayerRoom.roomId,
          });
          playClickSound();
          refreshHudImmediate();
        }
        return;
      }

      if (state.selectedWeaponRoomId) {
        dispatchBattleAction(state, {
          type: 'set_weapon_target',
          weaponRoomId: state.selectedWeaponRoomId,
          targetRoomId: pickedRoom.roomId,
        });
        playClickSound();
        refreshHudImmediate();
      } else {
        dispatchBattleAction(state, {
          type: 'focus_fire_all',
          targetRoomId: pickedRoom.roomId,
        });
        refreshHudImmediate();
      }
    },
    [pendingAirshipRoomId, playClickSound, refreshHudImmediate]
  );

  const onCanvasContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLCanvasElement>) => {
      event.preventDefault();
      const canvasElement = canvasRef.current;
      const state = battleStateRef.current;
      if (!canvasElement || !state) {
        return;
      }

      if (state.selectedSoldierIds.length > 0) {
        const canvasRect = canvasElement.getBoundingClientRect();
        const { worldX, worldY } = screenPointToWorld(canvasRect, event.clientX, event.clientY);
        const pickedRoom = pickRoomAtWorldPoint(state, worldX, worldY);
        if (pickedRoom) {
          dispatchBattleAction(state, {
            type: 'order_soldiers_to_room',
            soldierIds: state.selectedSoldierIds,
            targetRoomId: pickedRoom.roomId,
          });
          refreshHudImmediate();
          return;
        }
      }

      setPendingAirshipRoomId(null);
      dispatchBattleAction(state, { type: 'select_weapon_room', roomId: null });
      dispatchBattleAction(state, { type: 'select_soldiers', soldierIds: [] });
      refreshHudImmediate();
    },
    [refreshHudImmediate]
  );

  const toggleMute = useCallback(() => {
    const controller = soundControllerRef.current;
    if (!controller) {
      return;
    }
    const nextMuted = !controller.isMuted();
    controller.setMuted(nextMuted);
    setIsMuted(nextMuted);
    if (!nextMuted) {
      controller.unlock();
      controller.play('ui_click');
    }
  }, []);

  const applyBuilderProfile = useCallback(
    (nextProfile: PlayerProfile) => {
      profileRef.current = nextProfile;
      savePlayerProfile(nextProfile, accountIdRef.current);
      setProfile(nextProfile);
      setIsFortressModalOpen(false);
      startMissionBattle(nextProfile, activeMissionRef.current);
    },
    [startMissionBattle]
  );

  const selectCampaignMission = useCallback(
    (missionNumber: number) => {
      setIsCampaignModalOpen(false);
      startMissionBattle(profileRef.current, missionNumber);
    },
    [startMissionBattle]
  );

  const selectWeaponCard = useCallback(
    (roomId: string) => {
      const state = battleStateRef.current;
      if (!state) {
        return;
      }
      setPendingAirshipRoomId(null);
      dispatchBattleAction(state, { type: 'select_soldiers', soldierIds: [] });
      dispatchBattleAction(state, { type: 'select_weapon_room', roomId });
      playClickSound();
      refreshHudImmediate();
    },
    [playClickSound, refreshHudImmediate]
  );

  const selectSoldierPill = useCallback(
    (soldierId: string) => {
      const state = battleStateRef.current;
      if (!state) {
        return;
      }
      setPendingAirshipRoomId(null);
      dispatchBattleAction(state, { type: 'select_weapon_room', roomId: null });
      dispatchBattleAction(state, { type: 'select_soldiers', soldierIds: [soldierId] });
      playClickSound();
      refreshHudImmediate();
    },
    [playClickSound, refreshHudImmediate]
  );

  const toggleAirshipTargeting = useCallback(
    (roomId: string) => {
      playClickSound();
      setPendingAirshipRoomId((previous) => (previous === roomId ? null : roomId));
    },
    [playClickSound]
  );

  const outcome = hud.outcome;
  const displayedCreditsEarned = outcome
    ? outcome.winner === 'player'
      ? outcome.creditsEarned
      : Math.floor(outcome.creditsEarned * 0.2)
    : 0;
  const displayedXpEarned = outcome
    ? outcome.winner === 'player'
      ? outcome.xpEarned
      : Math.floor(outcome.xpEarned * 0.25)
    : 0;
  const hasNextMission = Boolean(outcome && outcome.winner === 'player' && activeMissionNumber < 12);

  return (
    <div className={styles.shell}>
      <RedconTopBar
        hud={hud}
        isMuted={isMuted}
        onTogglePause={() => sendBattleAction({ type: 'toggle_pause' })}
        onToggleSpeed={() =>
          sendBattleAction({ type: 'set_speed', speed: hud.speed === 1 ? 2 : 1 })
        }
        onOpenFortressBuilder={() => {
          playClickSound();
          setIsFortressModalOpen(true);
        }}
        onOpenCampaignMap={() => {
          playClickSound();
          setIsCampaignModalOpen(true);
        }}
        onToggleMute={toggleMute}
      />

      <div ref={stageRef} className={styles.stage}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          onPointerMove={onCanvasPointerMove}
          onPointerLeave={onCanvasPointerLeave}
          onClick={onCanvasClick}
          onContextMenu={onCanvasContextMenu}
        />

        {hud.isPaused && !outcome ? (
          <div className={styles.pauseBanner}>
            ТАКТИЧЕСКАЯ ПАУЗА — ПРОБЕЛ ДЛЯ ПРОДОЛЖЕНИЯ
          </div>
        ) : null}

        {pendingAirshipRoomId && !outcome ? (
          <div className={styles.targetingBanner}>
            ВЫБЕРИТЕ ВРАЖЕСКИЙ ОТСЕК ДЛЯ ВЫСАДКИ ДЕСАНТА (ESC — ОТМЕНА)
          </div>
        ) : null}

        {hoveredTooltip && !outcome ? (
          <div
            ref={tooltipElementRef}
            className={styles.roomTooltip}
            style={{
              left: hoveredTooltip.screenX,
              top: hoveredTooltip.screenY,
            }}
          >
            <div className={styles.tooltipTitle}>
              <span>{hoveredTooltip.name}</span>
              <span>{hoveredTooltip.tierLabel}</span>
            </div>
            <div className={styles.tooltipMeta}>
              <span>
                Прочность: {hoveredTooltip.hp} / {hoveredTooltip.maxHp}
              </span>
              <span>
                {hoveredTooltip.side === 'player' ? 'Союзный' : 'Вражеский'}
              </span>
            </div>
            <div className={styles.tooltipMeta}>
              <span>
                Питание:{' '}
                {hoveredTooltip.isDestroyed
                  ? 'Выведено'
                  : hoveredTooltip.isPowered
                    ? 'ВКЛ'
                    : hoveredTooltip.isPowerRequested
                      ? 'Дефицит'
                      : 'ОТКЛ'}
              </span>
              <span>Расчёт: {hoveredTooltip.operatorCount}</span>
            </div>
            <div className={styles.tooltipStatusRow}>
              {hoveredTooltip.isDestroyed ? (
                <span className={`${styles.tooltipTag} ${styles.tooltipTagDanger}`}>
                  РАЗРУШЕН
                </span>
              ) : null}
              {hoveredTooltip.fireLevel >= 1 ? (
                <span className={`${styles.tooltipTag} ${styles.tooltipTagDanger}`}>
                  ПОЖАР {hoveredTooltip.fireLevel}%
                </span>
              ) : null}
              {hoveredTooltip.toxinLevel >= 1 ? (
                <span className={`${styles.tooltipTag} ${styles.tooltipTagWarn}`}>
                  ГАЗ {hoveredTooltip.toxinLevel}%
                </span>
              ) : null}
              {hoveredTooltip.empStunTimer > 0 ? (
                <span className={`${styles.tooltipTag} ${styles.tooltipTagCyan}`}>
                  ЭМИ {hoveredTooltip.empStunTimer}с
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {outcome ? (
          <div className={styles.outcomeBackdrop}>
            <div className={styles.outcomeCard}>
              <div
                className={
                  outcome.winner === 'player'
                    ? styles.outcomeHeaderVictory
                    : styles.outcomeHeaderDefeat
                }
              >
                <div className={styles.outcomeLabel}>
                  Миссия {hud.missionNumber}: {hud.missionTitle}
                </div>
                <h2 className={styles.outcomeTitle}>{formatVictoryHeading(outcome)}</h2>
              </div>

              <div className={styles.outcomeBody}>
                <p className={styles.outcomeDebrief}>
                  {formatOutcomeDebrief(outcome, hud.enemyCommander)}
                </p>

                <div className={styles.outcomeStatsGrid}>
                  <div className={styles.outcomeStatBox}>
                    <span className={styles.outcomeStatLabel}>Заработано кредитов</span>
                    <span className={styles.outcomeStatValue}>+{displayedCreditsEarned} кр.</span>
                  </div>
                  <div className={styles.outcomeStatBox}>
                    <span className={styles.outcomeStatLabel}>Получено опыта</span>
                    <span className={styles.outcomeStatValue}>+{displayedXpEarned} XP</span>
                  </div>
                  <div className={styles.outcomeStatBox}>
                    <span className={styles.outcomeStatLabel}>Время боя</span>
                    <span className={styles.equipmentOptionTitle}>
                      {formatDurationClock(outcome.durationSeconds)}
                    </span>
                  </div>
                  <div className={styles.outcomeStatBox}>
                    <span className={styles.outcomeStatLabel}>Выживший гарнизон</span>
                    <span className={styles.equipmentOptionTitle}>
                      {outcome.playerCrewRemaining} / {outcome.playerCrewTotal}
                    </span>
                  </div>
                </div>

                {outcome.medals.length > 0 ? (
                  <div className={styles.medalsRow}>
                    {outcome.medals.map((medal) => (
                      <span key={medal} className={styles.medalChip}>
                        ★ {medal}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className={styles.outcomeActions}>
                <button
                  type="button"
                  className={styles.secondaryActionButton}
                  onClick={() => {
                    playClickSound();
                    startMissionBattle(profileRef.current, activeMissionNumber);
                  }}
                >
                  Повторить
                </button>
                <button
                  type="button"
                  className={styles.secondaryActionButton}
                  onClick={() => {
                    playClickSound();
                    setIsFortressModalOpen(true);
                  }}
                >
                  Улучшить крепость
                </button>
                {hasNextMission ? (
                  <button
                    type="button"
                    className={styles.primaryActionButton}
                    onClick={() => {
                      playClickSound();
                      startMissionBattle(profileRef.current, activeMissionNumber + 1);
                    }}
                  >
                    Следующая миссия
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <RedconBottomDeck
        hud={hud}
        enemyRoomLabelsById={enemyRoomLabelsById}
        pendingAirshipRoomId={pendingAirshipRoomId}
        onSelectWeaponRoom={selectWeaponCard}
        onToggleRoomPower={(roomId) => sendBattleAction({ type: 'toggle_room_power', roomId })}
        onToggleWeaponHoldFire={(weaponRoomId) =>
          sendBattleAction({ type: 'toggle_weapon_hold_fire', weaponRoomId })
        }
        onToggleWeaponVolleySync={(weaponRoomId) =>
          sendBattleAction({ type: 'toggle_weapon_volley_sync', weaponRoomId })
        }
        onSetWeaponFireMode={(weaponRoomId: string, fireModeId: WeaponFireModeId) =>
          sendBattleAction({ type: 'set_weapon_fire_mode', weaponRoomId, fireModeId })
        }
        onFireSyncedVolley={() => sendBattleAction({ type: 'fire_synced_volley' })}
        onSetAllHoldFire={(isHoldFire) =>
          sendBattleAction({ type: 'set_all_hold_fire', isHoldFire })
        }
        onActivateScrambler={(roomId) => sendBattleAction({ type: 'activate_scrambler', roomId })}
        onToggleAirshipTargeting={toggleAirshipTargeting}
        onSelectSoldier={selectSoldierPill}
      />

      {isFortressModalOpen ? (
        <FortressBuilderModal
          profile={profile}
          currentMissionNumber={activeMissionNumber}
          onApplyProfile={applyBuilderProfile}
          onClose={() => {
            playClickSound();
            setIsFortressModalOpen(false);
          }}
          onPlayClickSound={playClickSound}
        />
      ) : null}

      {isCampaignModalOpen ? (
        <CampaignMapModal
          profile={profile}
          activeMissionNumber={activeMissionNumber}
          onSelectMission={selectCampaignMission}
          onClose={() => {
            playClickSound();
            setIsCampaignModalOpen(false);
          }}
          onPlayClickSound={playClickSound}
        />
      ) : null}
    </div>
  );
}
