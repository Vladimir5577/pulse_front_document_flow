'use client';

import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Button } from '@heroui/react';
import {
  ArrowRotateLeft,
  Clock,
  Compass,
  House,
  Play,
  Shield,
  Star,
  StarFill,
  Wrench,
  Xmark,
} from '@gravity-ui/icons';
import { subscribeMercure } from '@/lib/mercure';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  requestBastionCampaign,
  requestBastionMatch,
} from '@/redux/restGames/bastionSlice';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { computeAiBuildCommand, computeAiTurnCommand } from './ai';
import { getBiomeSpec } from './biomes';
import {
  createCampaignMatchSetup,
  createCustomMatchSetup,
  getCampaignLevel,
} from './campaign';
import {
  ALLY_SUPPLY_DROP_GOLD_COST,
  getFortificationSpec,
  getUnlockedFortificationsForLevel,
  REPAIR_BLOCK_GOLD_COST,
} from './fortifications';
import { canPlaceFortification, worldToBlockGrid } from './fortress';
import {
  BastionRenderer,
  type BastionCameraState,
  type BastionRenderOverlay,
} from './renderer';
import {
  BASTION_MAX_ANGLE_DEG,
  BASTION_MIN_ANGLE_DEG,
  BastionSimulation,
  normalizeAngleDeg,
} from './simulation';
import { BastionAudio } from './sound';
import {
  BASTION_CAMPAIGN_LEVELS,
  BASTION_GAME_KEY,
  type BastionCampaignProgress,
  type BastionMatchAction,
  type BastionOnlineMatch,
  type BuildCommitCommand,
  type BuildPlacementAction,
  type CastleBlock,
  type FortificationId,
  type FortressState,
  type MatchSetupConfig,
  type PlayerSlotState,
  type ShotCommand,
  type SimulationHudSnapshot,
  type SupportDroneCommand,
  type TeamSide,
  type TurnCommand,
  type TurretMount,
  type WeaponId,
} from './types';
import { getUnlockedWeaponsForLevel, getWeaponSpec } from './weapons';
import { BastionHud } from './BastionHud';
import {
  BuildPhaseOverlay,
  type BuildAllyOption,
  type BuildToolMode,
} from './BuildPhaseOverlay';
import { CampaignMapModal, type CampaignModalTab } from './CampaignMapModal';
import { MultiplayerLobby, type QuickMatchOptions } from './MultiplayerLobby';
import {
  WeaponArsenalDrawer,
  type WeaponTurretOption,
} from './WeaponArsenalDrawer';
import styles from './BastionGame.module.css';

type BastionScreen = 'lobby' | 'battle';

interface WorldPoint {
  x: number;
  y: number;
}

interface ActivePointerDrag {
  pointerId: number;
  mode: 'pan' | 'aim' | 'target';
  lastScreenX: number;
  lastScreenY: number;
}

interface CachedTrajectory {
  signature: string;
  points: ReadonlyArray<WorldPoint>;
}

interface SlotAimMemory {
  angleDeg: number;
  powerPercent: number;
  weaponId: WeaponId;
  turretId: string;
  fuseSec: number;
}

const LOCAL_CAMPAIGN_STORAGE_KEY = 'pulse:bastion:campaign:v1';
const ONLINE_POLL_INTERVAL_MS = 1600;
const BOT_TURN_DELAY_MS = 550;
const BOT_BUILD_DELAY_MS = 380;
const MIN_POWER_PERCENT = 10;
const MAX_POWER_PERCENT = 100;
const DRAG_FULL_POWER_WORLD_PX = 260;
const CANVAS_ASPECT_RATIO = 9 / 16;
const CANVAS_MIN_HEIGHT_PX = 260;

const ONLINE_ERROR_MESSAGES: Record<string, string> = {
  invalid_action: 'Некорректное действие матча.',
  invalid_code: 'Неверный формат кода комнаты.',
  active_match_exists: 'У вас уже есть активный матч или комната ожидания.',
  room_unavailable: 'Комната не найдена или уже заполнена.',
  match_changed: 'Состояние матча обновилось. Повторите действие.',
  host_only: 'Это действие доступно только создателю комнаты.',
  no_open_seat: 'Все места в комнате уже заняты.',
  timeout_unavailable: 'Время ожидания хода соперника ещё не истекло.',
  invalid_command: 'Команда не прошла проверку сервера.',
  not_your_turn: 'Сейчас ход другого игрока.',
  invalid_mode: 'Выбран неподдерживаемый режим матча.',
  invalid_topology: 'Выбрана неподдерживаемая топология поля.',
  invalid_arrangement: 'Выбрана неподдерживаемая расстановка бастионов.',
  invalid_biome: 'Выбран неизвестный биом арены.',
  invalid_campaign_level: 'Некорректный номер уровня кампании.',
};

function clampNumber(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, value));
}

function createEmptyCampaignProgress(): BastionCampaignProgress {
  return { completed: 0, stars: {} };
}

function sanitizeCampaignProgress(rawProgress: unknown): BastionCampaignProgress {
  if (!rawProgress || typeof rawProgress !== 'object') {
    return createEmptyCampaignProgress();
  }
  const candidate = rawProgress as { completed?: unknown; stars?: unknown };
  const completedValue =
    typeof candidate.completed === 'number' && Number.isFinite(candidate.completed)
      ? Math.max(0, Math.min(BASTION_CAMPAIGN_LEVELS, Math.floor(candidate.completed)))
      : 0;
  const sanitizedStars: Record<number, number> = {};
  if (candidate.stars && typeof candidate.stars === 'object') {
    for (const [levelKey, rawStarCount] of Object.entries(
      candidate.stars as Record<string, unknown>,
    )) {
      const levelNumber = Number(levelKey);
      const starCount = Number(rawStarCount);
      if (
        Number.isInteger(levelNumber) &&
        levelNumber >= 1 &&
        levelNumber <= BASTION_CAMPAIGN_LEVELS &&
        Number.isFinite(starCount) &&
        starCount >= 1
      ) {
        sanitizedStars[levelNumber] = Math.max(1, Math.min(3, Math.floor(starCount)));
      }
    }
  }
  return {
    completed: completedValue,
    stars: sanitizedStars,
  };
}

function readLocalCampaignProgress(): BastionCampaignProgress {
  if (typeof window === 'undefined') {
    return createEmptyCampaignProgress();
  }
  try {
    const rawValue = window.localStorage.getItem(LOCAL_CAMPAIGN_STORAGE_KEY);
    if (!rawValue) {
      return createEmptyCampaignProgress();
    }
    return sanitizeCampaignProgress(JSON.parse(rawValue));
  } catch {
    return createEmptyCampaignProgress();
  }
}

function writeLocalCampaignProgress(progress: BastionCampaignProgress): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_CAMPAIGN_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    return;
  }
}

function mergeCampaignProgress(
  primary: BastionCampaignProgress,
  secondary: BastionCampaignProgress,
): BastionCampaignProgress {
  const mergedStars: Record<number, number> = { ...primary.stars };
  for (const [levelKey, starValue] of Object.entries(secondary.stars)) {
    const levelNumber = Number(levelKey);
    const existingStars = mergedStars[levelNumber] ?? 0;
    mergedStars[levelNumber] = Math.max(existingStars, starValue);
  }
  return {
    completed: Math.max(primary.completed, secondary.completed),
    stars: mergedStars,
  };
}

function generateMatchSeed(): number {
  const randomBits = Math.floor(Math.random() * 0x7fffffff);
  return ((Date.now() ^ randomBits) >>> 0) || 1;
}

function createQuickMatchSetup(
  options: QuickMatchOptions,
  playerName: string,
): MatchSetupConfig {
  const normalizedName = playerName.trim() || 'Командир';
  let players: MatchSetupConfig['players'];

  if (options.format === 'hotseat_1v1') {
    players = [
      { slotIndex: 0, team: 0, label: 'Стражи (Игрок 1)', isBot: false, userId: null },
      { slotIndex: 1, team: 1, label: 'Осадники (Игрок 2)', isBot: false, userId: null },
    ];
  } else if (options.format === 'coop_2v2_ai') {
    players = [
      { slotIndex: 0, team: 0, label: normalizedName, isBot: false, userId: null },
      { slotIndex: 1, team: 1, label: 'Бастион врага I', isBot: true, userId: null },
      { slotIndex: 2, team: 0, label: 'Союзный канонир', isBot: true, userId: null },
      { slotIndex: 3, team: 1, label: 'Бастион врага II', isBot: true, userId: null },
    ];
  } else {
    players = [
      { slotIndex: 0, team: 0, label: normalizedName, isBot: false, userId: null },
      { slotIndex: 1, team: 1, label: 'Король-бот', isBot: true, userId: null },
    ];
  }

  return createCustomMatchSetup({
    mode: options.mode,
    topology: options.topology,
    arrangement: options.arrangement,
    biomeId: options.biomeId,
    seed: generateMatchSeed(),
    botDifficulty: options.botDifficulty,
    players,
  });
}

function createOnlineMatchSetup(onlineMatch: BastionOnlineMatch): MatchSetupConfig {
  const players: MatchSetupConfig['players'] = [...onlineMatch.seats]
    .sort((firstSeat, secondSeat) => firstSeat.slotIndex - secondSeat.slotIndex)
    .map((seat) => ({
      slotIndex: seat.slotIndex,
      team: seat.team,
      label: seat.name.trim() || (seat.isBot ? 'Бот-Канонир' : `Игрок ${seat.slotIndex + 1}`),
      isBot: seat.isBot,
      userId: seat.userId,
    }));

  if (onlineMatch.mode === 'campaign' && onlineMatch.campaignLevel !== null) {
    const levelSpec = getCampaignLevel(onlineMatch.campaignLevel);
    return {
      mode: 'campaign',
      topology: onlineMatch.topology,
      arrangement: onlineMatch.arrangement,
      biomeId: onlineMatch.biomeId,
      seed: onlineMatch.seed,
      campaignLevel: levelSpec.level,
      worldRules: [...levelSpec.worldRules],
      buildIntervalRounds: levelSpec.buildIntervalRounds,
      startingGold: levelSpec.startingGold,
      botDifficulty: levelSpec.enemyDifficulty,
      players,
      unlockedWeapons: getUnlockedWeaponsForLevel(levelSpec.level),
      unlockedFortifications: getUnlockedFortificationsForLevel(levelSpec.level),
      campaignSpec: levelSpec,
    };
  }

  return createCustomMatchSetup({
    mode: onlineMatch.mode,
    topology: onlineMatch.topology,
    arrangement: onlineMatch.arrangement,
    biomeId: onlineMatch.biomeId,
    seed: onlineMatch.seed,
    botDifficulty: 'engineer',
    players,
  });
}

function buildHudChangeKey(sim: BastionSimulation): string {
  const fortressPart = sim.fortresses
    .map(
      (fortress) =>
        `${fortress.id}:${Math.round(fortress.king.hp)}:${Math.round(fortress.king.aegisShield)}:${fortress.blocks.length}:${fortress.turrets.length}:${fortress.king.isAlive ? 1 : 0}`,
    )
    .join(',');
  const playersPart = sim.players
    .map(
      (player) =>
        `${player.slotIndex}:${Math.round(player.gold)}:${player.isEliminated ? 1 : 0}:${player.buildReady ? 1 : 0}:${player.buffs.damageMultiplier}:${player.buffs.shotCountMultiplier}:${player.buffs.relicWeaponId ?? ''}`,
    )
    .join(',');
  return `${sim.phase}|${sim.roundNumber}|${sim.activeSlotIndex}|${sim.winnerTeam ?? 'n'}|${sim.commandLog.length}|${Math.round(sim.wind * 10)}|${Math.round(sim.terrain.waterLevelY)}|${fortressPart}|${playersPart}`;
}

function computeCampaignStars(
  sim: BastionSimulation,
  localSlotIndex: number | null,
): number {
  const localPlayer =
    localSlotIndex !== null
      ? sim.players.find((candidate) => candidate.slotIndex === localSlotIndex)
      : sim.players.find((candidate) => candidate.team === 0);

  let chosenFortress = localPlayer
    ? sim.fortresses.find((fortress) => fortress.id === localPlayer.fortressId)
    : undefined;

  if (!chosenFortress || !chosenFortress.king.isAlive) {
    const teamZeroFortresses = sim.fortresses
      .filter((fortress) => fortress.team === 0 && fortress.king.isAlive)
      .sort(
        (first, second) =>
          second.king.hp / Math.max(1, second.king.maxHp) -
          first.king.hp / Math.max(1, first.king.maxHp),
      );
    chosenFortress = teamZeroFortresses[0];
  }

  if (!chosenFortress || chosenFortress.king.maxHp <= 0) {
    return 1;
  }
  const healthRatio = chosenFortress.king.hp / chosenFortress.king.maxHp;
  if (healthRatio >= 0.75) {
    return 3;
  }
  if (healthRatio >= 0.4) {
    return 2;
  }
  return 1;
}

function buildVirtualFortressWithPlacements(
  sourceFortress: FortressState,
  pendingPlacements: readonly BuildPlacementAction[],
): FortressState {
  const virtualBlocks: CastleBlock[] = sourceFortress.blocks.map((block) => ({ ...block }));
  let virtualBlockId = 950000;

  for (const placement of pendingPlacements) {
    if (placement.action === 'place' && placement.fortificationId) {
      const spec = getFortificationSpec(placement.fortificationId);
      virtualBlocks.push({
        id: virtualBlockId++,
        fortressId: sourceFortress.id,
        gx: placement.gx,
        gy: placement.gy,
        fortificationId: placement.fortificationId,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        burnRounds: 0,
        freezeRounds: 0,
        acidRounds: 0,
        empRounds: 0,
        runeShieldReady: spec.shieldChargesPerCycle > 0,
        runeRechargeLeft: 0,
        interceptsLeft: spec.interceptChargesPerRound,
        isCollapsedFalling: false,
        fallOffsetY: 0,
        fallVelocityY: 0,
      });
    } else if (placement.action === 'repair') {
      const targetBlock = virtualBlocks.find(
        (block) => block.hp > 0 && block.gx === placement.gx && block.gy === placement.gy,
      );
      if (targetBlock) {
        const healAmount = Math.max(1, Math.round(targetBlock.maxHp * 0.5));
        targetBlock.hp = Math.min(targetBlock.maxHp, targetBlock.hp + healAmount);
      }
    }
  }

  return {
    ...sourceFortress,
    blocks: virtualBlocks,
  };
}

function computeSpentBuildGold(
  pendingPlacements: readonly BuildPlacementAction[],
  allySupplyFortressId: number | null,
): number {
  let totalSpent = 0;
  for (const placement of pendingPlacements) {
    if (placement.action === 'place' && placement.fortificationId) {
      totalSpent += getFortificationSpec(placement.fortificationId).goldCost;
    } else if (placement.action === 'repair') {
      totalSpent += REPAIR_BLOCK_GOLD_COST;
    }
  }
  if (allySupplyFortressId !== null) {
    totalSpent += ALLY_SUPPLY_DROP_GOLD_COST;
  }
  return totalSpent;
}

function formatTurretLabel(turret: TurretMount, index: number): string {
  if (turret.isAuxiliary) {
    return `Бастионное орудие ${index + 1}`;
  }
  if (turret.id.endsWith('-upper')) {
    return 'Верхнее орудие';
  }
  if (turret.id.endsWith('-lower')) {
    return 'Нижнее орудие';
  }
  return 'Главное орудие';
}

function computeAimFromWorldCursor(
  turret: TurretMount,
  worldCursor: WorldPoint,
): { angleDeg: number; powerPercent: number } {
  const directionalDx = (worldCursor.x - turret.x) * turret.facingDir;
  const upwardDy = turret.y - worldCursor.y;
  let rawAngleDeg = (Math.atan2(upwardDy, directionalDx) * 180) / Math.PI;
  if (rawAngleDeg < -90) {
    rawAngleDeg += 360;
  }
  const clampedAngle = Math.round(normalizeAngleDeg(rawAngleDeg));
  const distancePx = Math.hypot(worldCursor.x - turret.x, worldCursor.y - turret.y);
  const powerPercent = clampNumber(
    Math.round((distancePx / DRAG_FULL_POWER_WORLD_PX) * MAX_POWER_PERCENT),
    MIN_POWER_PERCENT,
    MAX_POWER_PERCENT,
  );
  return { angleDeg: clampedAngle, powerPercent };
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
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

function isInteractiveButtonTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest('button, a, [role="button"], [role="tab"], [role="option"]'),
  );
}

function formatOnlineError(reason: unknown): string {
  const rawMessage =
    reason && typeof reason === 'object' && 'message' in reason
      ? String((reason as { message?: unknown }).message ?? '')
      : '';
  return ONLINE_ERROR_MESSAGES[rawMessage] ?? 'Не удалось выполнить сетевое действие. Попробуйте ещё раз.';
}

function resolveOnlineVictoryReasonText(match: BastionOnlineMatch | null): string {
  if (!match) {
    return '';
  }
  if (match.reason === 'resigned') {
    return 'Противник сдался.';
  }
  if (match.reason === 'timeout') {
    return 'Победа присуждена по истечению времени хода.';
  }
  return 'Королевский трон повержен.';
}

export function BastionGame() {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const currentUser = useAppSelector((state) => state.auth.user);
  const onlineMatch = useAppSelector((state) => state.bastion.match);
  const serverCampaign = useAppSelector((state) => state.bastion.campaign);

  const isAuthenticated = Boolean(accessToken);
  const currentUserId = currentUser?.id ?? null;
  const playerDisplayName = useMemo(() => {
    if (!currentUser) {
      return 'Командир';
    }
    const fullName = `${currentUser.lastname ?? ''} ${currentUser.firstname ?? ''}`.trim();
    return fullName || currentUser.respectname || currentUser.login || 'Командир';
  }, [currentUser]);

  const [screen, setScreen] = useState<BastionScreen>('lobby');
  const [localCampaignProgress, setLocalCampaignProgress] = useState<BastionCampaignProgress>(
    () => readLocalCampaignProgress(),
  );
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [campaignModalTab, setCampaignModalTab] = useState<CampaignModalTab>('map');

  const [hudSnapshot, setHudSnapshot] = useState<SimulationHudSnapshot | null>(null);
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchSetupConfig | null>(null);
  const [lastQuickMatchOptions, setLastQuickMatchOptions] = useState<QuickMatchOptions | null>(null);
  const [activeOnlineCode, setActiveOnlineCode] = useState<string | null>(null);
  const [turretsBySlot, setTurretsBySlot] = useState<Record<number, TurretMount[]>>({});
  const isOnlineBattle = activeOnlineCode !== null;
  const [isOnlineBusy, setIsOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [isResignConfirmOpen, setIsResignConfirmOpen] = useState(false);

  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponId>('iron_cannonball');
  const [selectedTurretId, setSelectedTurretId] = useState<string>('');
  const [aimAngleDeg, setAimAngleDeg] = useState<number>(45);
  const [aimPowerPercent, setAimPowerPercent] = useState<number>(65);
  const [fuseSec, setFuseSec] = useState<number>(3);
  const [targetPoint, setTargetPoint] = useState<WorldPoint | null>(null);
  const [isAimDragging, setIsAimDragging] = useState(false);

  const [buildToolMode, setBuildToolMode] = useState<BuildToolMode>('place');
  const [selectedFortificationId, setSelectedFortificationId] =
    useState<FortificationId | null>('wood_wall');
  const [pendingPlacements, setPendingPlacements] = useState<BuildPlacementAction[]>([]);
  const [allySupplyFortressId, setAllySupplyFortressId] = useState<number | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [dismissedBriefingLevel, setDismissedBriefingLevel] = useState<number | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [earnedCampaignStars, setEarnedCampaignStars] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<BastionSimulation | null>(null);
  const rendererRef = useRef<BastionRenderer | null>(null);
  const cameraRef = useRef<BastionCameraState | null>(null);
  const audioRef = useRef<BastionAudio | null>(null);
  const viewportRef = useRef({ width: 960, height: 540, dpr: 1 });
  const isReducedMotionRef = useRef(false);
  const pointerDragRef = useRef<ActivePointerDrag | null>(null);
  const buildHoverCellRef = useRef<{ gx: number; gy: number } | null>(null);
  const trajectoryCacheRef = useRef<CachedTrajectory>({ signature: '', points: [] });
  const hudChangeKeyRef = useRef<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const onlinePollRequestRef = useRef<ReturnType<ReturnType<typeof requestBastionMatch>> | null>(
    null,
  );
  const isOnlineMutationRef = useRef(false);
  const activeOnlineCodeRef = useRef<string | null>(null);
  const appliedOnlineCommandCountRef = useRef(0);
  const userLeftOnlineCodeRef = useRef<string | null>(null);
  const previousWaitingCodeRef = useRef<string | null>(null);
  const recordedVictoryKeyRef = useRef<string | null>(null);
  const refreshedLeaderboardMatchCodeRef = useRef<string | null>(null);
  const slotAimMemoryRef = useRef<Record<number, SlotAimMemory>>({});
  const currentAimSlotRef = useRef<number | null>(null);
  const liveAimValuesRef = useRef<SlotAimMemory>({
    angleDeg: 45,
    powerPercent: 65,
    weaponId: 'iron_cannonball',
    turretId: '',
    fuseSec: 3,
  });

  const overlayStateRef = useRef({
    viewerTeam: 0 as TeamSide,
    activeTurretId: null as string | null,
    aimAngleDeg: 45,
    aimPowerPercent: 65,
    selectedWeaponId: 'iron_cannonball' as WeaponId,
    targetPoint: null as WorldPoint | null,
    isAimDragging: false,
    buildFortressId: null as number | null,
    buildToolMode: 'place' as BuildToolMode,
    buildFortificationId: 'wood_wall' as FortificationId | null,
    pendingPlacements: [] as BuildPlacementAction[],
    availableGold: 0,
    canPreviewAim: false,
  });

  const campaignProgress = useMemo(
    () => mergeCampaignProgress(localCampaignProgress, serverCampaign),
    [localCampaignProgress, serverCampaign],
  );

  const showToast = useCallback((message: string) => {
    setStatusToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const syncHudFromSimulation = useCallback((forceUpdate = false) => {
    const sim = simRef.current;
    if (!sim) {
      return;
    }
    const nextKey = buildHudChangeKey(sim);
    if (!forceUpdate && nextKey === hudChangeKeyRef.current) {
      return;
    }
    hudChangeKeyRef.current = nextKey;
    const nextTurretsBySlot: Record<number, TurretMount[]> = {};
    for (const player of sim.players) {
      nextTurretsBySlot[player.slotIndex] = sim.getAvailableTurretsForSlot(player.slotIndex);
    }
    setTurretsBySlot(nextTurretsBySlot);
    setHudSnapshot(sim.getHudSnapshot());
  }, []);

  const ensureRendererInstance = useCallback((): BastionRenderer => {
    if (!rendererRef.current) {
      rendererRef.current = new BastionRenderer();
    }
    return rendererRef.current;
  }, []);

  const initializeBattleSimulation = useCallback(
    (
      config: MatchSetupConfig,
      onlineContext: { code: string; commands: readonly TurnCommand[] } | null,
    ) => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }

      const sim = new BastionSimulation(config);
      if (onlineContext && onlineContext.commands.length > 0) {
        sim.replayCommandsHeadless(onlineContext.commands);
      }

      simRef.current = sim;
      const renderer = ensureRendererInstance();
      renderer.resetTerrainCache();
      cameraRef.current = renderer.createInitialCamera(sim);
      trajectoryCacheRef.current = { signature: '', points: [] };
      buildHoverCellRef.current = null;
      pointerDragRef.current = null;
      recordedVictoryKeyRef.current = null;
      slotAimMemoryRef.current = {};
      currentAimSlotRef.current = null;

      activeOnlineCodeRef.current = onlineContext ? onlineContext.code : null;
      appliedOnlineCommandCountRef.current = onlineContext ? onlineContext.commands.length : 0;

      const initialWeapon =
        config.campaignSpec?.featuredWeapons[0] ??
        config.unlockedWeapons?.[0] ??
        'iron_cannonball';
      const initialFortification =
        config.campaignSpec?.featuredFortifications[0] ??
        config.unlockedFortifications?.[0] ??
        'wood_wall';

      setActiveMatchConfig(config);
      setActiveOnlineCode(onlineContext ? onlineContext.code : null);
      setSelectedWeaponId(initialWeapon);
      setSelectedFortificationId(initialFortification);
      setBuildToolMode('place');
      setPendingPlacements([]);
      setAllySupplyFortressId(null);
      setTargetPoint(null);
      setAimAngleDeg(45);
      setAimPowerPercent(65);
      setFuseSec(3);
      setIsAimDragging(false);
      setIsResignConfirmOpen(false);
      setDismissedBriefingLevel(null);
      setEarnedCampaignStars(null);

      const firstSlot = sim.players[0]?.slotIndex ?? 0;
      const initialTurrets = sim.getAvailableTurretsForSlot(firstSlot);
      setSelectedTurretId(initialTurrets[0]?.id ?? '');

      hudChangeKeyRef.current = '';
      syncHudFromSimulation(true);
      setScreen('battle');
    },
    [ensureRendererInstance, syncHudFromSimulation],
  );

  const pollOnlineMatch = useCallback(async () => {
    if (!isAuthenticated || isOnlineMutationRef.current || onlinePollRequestRef.current) {
      return;
    }
    const request = dispatch(requestBastionMatch());
    onlinePollRequestRef.current = request;
    try {
      await request;
    } finally {
      if (onlinePollRequestRef.current === request) {
        onlinePollRequestRef.current = null;
      }
    }
  }, [dispatch, isAuthenticated]);

  const executeOnlineAction = useCallback(
    async (
      action: BastionMatchAction,
      options?: { suppressConflictToast?: boolean },
    ): Promise<{
      succeeded: boolean;
      errorCode: string | null;
      match: BastionOnlineMatch | null;
    }> => {
      if (!isAuthenticated || isOnlineMutationRef.current) {
        return { succeeded: false, errorCode: 'busy', match: null };
      }
      isOnlineMutationRef.current = true;
      setIsOnlineBusy(true);
      setOnlineError(null);
      onlinePollRequestRef.current?.abort();
      onlinePollRequestRef.current = null;

      try {
        const result = await dispatch(requestBastionMatch(action)).unwrap();
        isOnlineMutationRef.current = false;
        if (action.action === 'cancel') {
          activeOnlineCodeRef.current = null;
          userLeftOnlineCodeRef.current = null;
          previousWaitingCodeRef.current = null;
          setActiveOnlineCode(null);
        }
        if (result.match?.status === 'active') {
          userLeftOnlineCodeRef.current = null;
          previousWaitingCodeRef.current = null;
        }
        if (result.match?.status === 'finished') {
          setIsResignConfirmOpen(false);
        }
        return { succeeded: true, errorCode: null, match: result.match };
      } catch (reason) {
        isOnlineMutationRef.current = false;
        const rawCode =
          reason && typeof reason === 'object' && 'message' in reason
            ? String((reason as { message?: unknown }).message ?? '')
            : '';
        if (!(options?.suppressConflictToast && rawCode === 'match_changed')) {
          const errorText = formatOnlineError(reason);
          setOnlineError(errorText);
          showToast(errorText);
        }
        if (rawCode === 'match_changed' && !options?.suppressConflictToast) {
          window.setTimeout(() => {
            void pollOnlineMatch();
          }, 120);
        }
        return { succeeded: false, errorCode: rawCode || 'network_error', match: null };
      } finally {
        isOnlineMutationRef.current = false;
        setIsOnlineBusy(false);
      }
    },
    [dispatch, isAuthenticated, pollOnlineMatch, showToast],
  );

  const submitOnlineCommand = useCallback(
    async (command: TurnCommand): Promise<boolean> => {
      if (!onlineMatch || onlineMatch.status !== 'active' || isOnlineMutationRef.current) {
        return false;
      }

      const prepareCommandAction = (
        sourceMatch: BastionOnlineMatch,
        candidateCommand: TurnCommand,
      ): BastionMatchAction | null => {
        const shadowConfig = createOnlineMatchSetup(sourceMatch);
        const shadowSim = new BastionSimulation(shadowConfig);
        shadowSim.replayCommandsHeadless(sourceMatch.commands);

        let normalizedCommand: TurnCommand = candidateCommand;
        if (candidateCommand.kind === 'build_commit') {
          const builder = shadowSim.players.find(
            (player) => player.slotIndex === candidateCommand.actorSlot,
          );
          const builderFortress = builder
            ? shadowSim.fortresses.find(
              (candidateFortress) => candidateFortress.id === builder.fortressId,
            )
            : undefined;
          if (builder && builderFortress && !builder.buildReady && shadowSim.phase === 'build') {
            const validatedPlacements: BuildPlacementAction[] = [];
            let virtualFortress: FortressState = {
              ...builderFortress,
              blocks: builderFortress.blocks.map((block) => ({ ...block })),
            };
            let remainingGold = builder.gold;
            for (const placement of candidateCommand.placements) {
              if (placement.action === 'place' && placement.fortificationId) {
                const spec = getFortificationSpec(placement.fortificationId);
                if (
                  remainingGold >= spec.goldCost &&
                  canPlaceFortification(virtualFortress, placement.gx, placement.gy)
                ) {
                  validatedPlacements.push(placement);
                  remainingGold -= spec.goldCost;
                  virtualFortress = buildVirtualFortressWithPlacements(virtualFortress, [
                    placement,
                  ]);
                }
              } else if (placement.action === 'repair') {
                const targetBlock = virtualFortress.blocks.find(
                  (block) =>
                    block.hp > 0 &&
                    block.hp < block.maxHp &&
                    block.gx === placement.gx &&
                    block.gy === placement.gy,
                );
                if (targetBlock && remainingGold >= REPAIR_BLOCK_GOLD_COST) {
                  validatedPlacements.push(placement);
                  remainingGold -= REPAIR_BLOCK_GOLD_COST;
                  virtualFortress = buildVirtualFortressWithPlacements(virtualFortress, [
                    placement,
                  ]);
                }
              }
            }
            const canKeepAllySupply =
              candidateCommand.allyRepairFortressId !== undefined &&
              remainingGold >= ALLY_SUPPLY_DROP_GOLD_COST;
            normalizedCommand = {
              kind: 'build_commit',
              actorSlot: candidateCommand.actorSlot,
              placements: validatedPlacements,
              ...(canKeepAllySupply
                ? { allyRepairFortressId: candidateCommand.allyRepairFortressId }
                : {}),
            };
          }
        }

        const submissionResult = shadowSim.submitCommand(normalizedCommand);
        if (!submissionResult.accepted) {
          return null;
        }
        shadowSim.runUntilIdle();

        const nextWinnerTeam: TeamSide | null = shadowSim.winnerTeam;
        const nextPhase: 'aim' | 'build' | 'finished' =
          nextWinnerTeam !== null || shadowSim.phase === 'victory'
            ? 'finished'
            : shadowSim.phase === 'build'
              ? 'build'
              : 'aim';

        return {
          action: 'command',
          code: sourceMatch.code,
          version: sourceMatch.version,
          command: normalizedCommand,
          nextActiveSlot: shadowSim.activeSlotIndex,
          nextPhase,
          nextRoundNumber: shadowSim.roundNumber,
          winnerTeam: nextWinnerTeam,
        };
      };

      const initialAction = prepareCommandAction(onlineMatch, command);
      if (!initialAction) {
        showToast('Ход недоступен в текущем состоянии боя.');
        void pollOnlineMatch();
        return false;
      }

      const isSimultaneousBuildCommit = command.kind === 'build_commit';
      const firstAttempt = await executeOnlineAction(initialAction, {
        suppressConflictToast: isSimultaneousBuildCommit,
      });

      if (firstAttempt.succeeded) {
        if (isSimultaneousBuildCommit && command.actorSlot === onlineMatch.mySlot) {
          setPendingPlacements([]);
          setAllySupplyFortressId(null);
        }
        return true;
      }

      if (isSimultaneousBuildCommit && firstAttempt.errorCode === 'match_changed') {
        try {
          const refreshed = await dispatch(requestBastionMatch()).unwrap();
          if (refreshed.match && refreshed.match.status === 'active') {
            const retryAction = prepareCommandAction(refreshed.match, command);
            if (retryAction) {
              const secondAttempt = await executeOnlineAction(retryAction);
              if (secondAttempt.succeeded && command.actorSlot === refreshed.match.mySlot) {
                setPendingPlacements([]);
                setAllySupplyFortressId(null);
              }
              return secondAttempt.succeeded;
            }
          }
        } catch {
          void pollOnlineMatch();
        }
      }

      return false;
    },
    [dispatch, executeOnlineAction, onlineMatch, pollOnlineMatch, showToast],
  );

  const submitTurnCommand = useCallback(
    (command: TurnCommand) => {
      audioRef.current?.unlock();
      if (isOnlineBattle && onlineMatch && activeOnlineCodeRef.current === onlineMatch.code) {
        void submitOnlineCommand(command);
        return;
      }
      const sim = simRef.current;
      if (!sim) {
        return;
      }
      const result = sim.submitCommand(command);
      if (!result.accepted) {
        showToast('Невозможно выполнить команду сейчас.');
        return;
      }
      syncHudFromSimulation(true);
    },
    [isOnlineBattle, onlineMatch, showToast, submitOnlineCommand, syncHudFromSimulation],
  );

  const startLocalCampaignLevel = useCallback(
    (level: number) => {
      const clampedLevel = Math.max(1, Math.min(BASTION_CAMPAIGN_LEVELS, Math.floor(level)));
      const config = createCampaignMatchSetup(clampedLevel, {
        playerName: playerDisplayName,
      });
      setLastQuickMatchOptions(null);
      initializeBattleSimulation(config, null);
    },
    [initializeBattleSimulation, playerDisplayName],
  );

  const startQuickMatch = useCallback(
    (options: QuickMatchOptions) => {
      setLastQuickMatchOptions(options);
      const config = createQuickMatchSetup(options, playerDisplayName);
      initializeBattleSimulation(config, null);
    },
    [initializeBattleSimulation, playerDisplayName],
  );

  const startOnlineCoopCampaign = useCallback(
    (level: number) => {
      const levelSpec = getCampaignLevel(level);
      setScreen('lobby');
      void executeOnlineAction({
        action: 'create',
        mode: 'campaign',
        topology: levelSpec.topology,
        arrangement: levelSpec.arrangement,
        biomeId: levelSpec.biomeId,
        campaignLevel: levelSpec.level,
      });
    },
    [executeOnlineAction],
  );

  const handleSelectCampaignModalLevel = useCallback(
    (level: number, coopOnline: boolean) => {
      setIsCampaignModalOpen(false);
      if (coopOnline) {
        startOnlineCoopCampaign(level);
        return;
      }
      startLocalCampaignLevel(level);
    },
    [startLocalCampaignLevel, startOnlineCoopCampaign],
  );

  const handleOpenLobby = useCallback(() => {
    if (isOnlineBattle && onlineMatch?.status === 'active') {
      userLeftOnlineCodeRef.current = onlineMatch.code;
    }
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    setIsResignConfirmOpen(false);
    setScreen('lobby');
  }, [isOnlineBattle, onlineMatch]);

  const handleResumeOnlineMatch = useCallback(() => {
    if (!onlineMatch || onlineMatch.status !== 'active') {
      return;
    }
    userLeftOnlineCodeRef.current = null;
    if (activeOnlineCodeRef.current === onlineMatch.code && simRef.current) {
      setScreen('battle');
      return;
    }
    initializeBattleSimulation(createOnlineMatchSetup(onlineMatch), {
      code: onlineMatch.code,
      commands: onlineMatch.commands,
    });
  }, [initializeBattleSimulation, onlineMatch]);

  useEffect(() => {
    const audio = new BastionAudio();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
      rendererRef.current?.dispose();
      rendererRef.current = null;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
      }
      onlinePollRequestRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setEnabled(!isMuted);
  }, [isMuted]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    isReducedMotionRef.current = mediaQuery.matches;
    const onPreferenceChange = (event: MediaQueryListEvent) => {
      isReducedMotionRef.current = event.matches;
    };
    mediaQuery.addEventListener('change', onPreferenceChange);
    return () => {
      mediaQuery.removeEventListener('change', onPreferenceChange);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    if (currentUserId !== null) {
      void dispatch(requestBastionCampaign({ accountId: currentUserId }));
    }
    void pollOnlineMatch();
    void dispatch(requestLeaderboard({ game: BASTION_GAME_KEY }));
  }, [currentUserId, dispatch, isAuthenticated, pollOnlineMatch]);

  useEffect(() => {
    if (serverCampaign.completed > 0 || Object.keys(serverCampaign.stars).length > 0) {
      setLocalCampaignProgress((previousProgress) => {
        const merged = mergeCampaignProgress(previousProgress, serverCampaign);
        writeLocalCampaignProgress(merged);
        return merged;
      });
    }
  }, [serverCampaign]);

  useEffect(() => {
    if (!onlineMatch) {
      if (previousWaitingCodeRef.current !== null) {
        previousWaitingCodeRef.current = null;
        showToast('Комната ожидания была закрыта.');
      }
      return;
    }

    if (onlineMatch.status === 'waiting') {
      previousWaitingCodeRef.current = onlineMatch.code;
      return;
    }

    if (
      previousWaitingCodeRef.current !== null &&
      previousWaitingCodeRef.current !== onlineMatch.code
    ) {
      previousWaitingCodeRef.current = null;
      showToast('Комната ожидания была закрыта.');
    } else {
      previousWaitingCodeRef.current = null;
    }

    if (onlineMatch.status === 'active') {
      if (activeOnlineCodeRef.current !== onlineMatch.code) {
        if (userLeftOnlineCodeRef.current === onlineMatch.code) {
          return;
        }
        initializeBattleSimulation(createOnlineMatchSetup(onlineMatch), {
          code: onlineMatch.code,
          commands: onlineMatch.commands,
        });
        return;
      }

      const sim = simRef.current;
      if (!sim) {
        return;
      }
      if (onlineMatch.commands.length > appliedOnlineCommandCountRef.current) {
        const incomingCommands = onlineMatch.commands.slice(
          appliedOnlineCommandCountRef.current,
        );
        if (incomingCommands.length === 1) {
          if (sim.phase === 'firing' || sim.phase === 'settling') {
            sim.runUntilIdle();
          }
          const singleCommand = incomingCommands[0];
          const applied = sim.submitCommand(singleCommand);
          if (!applied.accepted) {
            sim.replayCommandsHeadless(onlineMatch.commands);
            rendererRef.current?.resetTerrainCache();
          }
          if (
            singleCommand.kind === 'build_commit' &&
            singleCommand.actorSlot === onlineMatch.mySlot
          ) {
            setPendingPlacements([]);
            setAllySupplyFortressId(null);
          }
        } else {
          sim.replayCommandsHeadless(onlineMatch.commands);
          rendererRef.current?.resetTerrainCache();
          const didLocalSlotCommitBuild = incomingCommands.some(
            (incomingCommand) =>
              incomingCommand.kind === 'build_commit' &&
              incomingCommand.actorSlot === onlineMatch.mySlot,
          );
          if (sim.phase !== 'build' || didLocalSlotCommitBuild) {
            setPendingPlacements([]);
            setAllySupplyFortressId(null);
          }
        }
        appliedOnlineCommandCountRef.current = onlineMatch.commands.length;
        syncHudFromSimulation(true);
      }
      return;
    }

    if (
      onlineMatch.status === 'finished' &&
      activeOnlineCodeRef.current === onlineMatch.code
    ) {
      const sim = simRef.current;
      if (sim && onlineMatch.commands.length > appliedOnlineCommandCountRef.current) {
        const incomingCommands = onlineMatch.commands.slice(
          appliedOnlineCommandCountRef.current,
        );
        if (incomingCommands.length === 1) {
          if (sim.phase === 'firing' || sim.phase === 'settling') {
            sim.runUntilIdle();
          }
          const applied = sim.submitCommand(incomingCommands[0]);
          if (!applied.accepted) {
            sim.replayCommandsHeadless(onlineMatch.commands);
            rendererRef.current?.resetTerrainCache();
          }
        } else {
          sim.replayCommandsHeadless(onlineMatch.commands);
          rendererRef.current?.resetTerrainCache();
        }
        appliedOnlineCommandCountRef.current = onlineMatch.commands.length;
      }
      if (sim && onlineMatch.winnerTeam !== null && sim.phase !== 'victory') {
        sim.winnerTeam = onlineMatch.winnerTeam;
        sim.phase = 'victory';
      }
      if (sim) {
        syncHudFromSimulation(true);
      }

      if (
        (onlineMatch.mode === 'pvp_1v1' || onlineMatch.mode === 'pvp_2v2') &&
        refreshedLeaderboardMatchCodeRef.current !== onlineMatch.code
      ) {
        refreshedLeaderboardMatchCodeRef.current = onlineMatch.code;
        void dispatch(requestLeaderboard({ game: BASTION_GAME_KEY }));
      }
    }
  }, [dispatch, initializeBattleSimulation, onlineMatch, showToast, syncHudFromSimulation]);

  const shouldPollOnlineMatch =
    isAuthenticated &&
    (onlineMatch?.status === 'waiting' ||
      (onlineMatch?.status === 'active' &&
        (screen === 'lobby' || activeOnlineCode === onlineMatch.code)));

  useEffect(() => {
    if (!shouldPollOnlineMatch) {
      return;
    }
    const timerId = window.setInterval(() => {
      void pollOnlineMatch();
    }, ONLINE_POLL_INTERVAL_MS);
    return () => {
      window.clearInterval(timerId);
    };
  }, [pollOnlineMatch, shouldPollOnlineMatch]);

  const activeMercureCode =
    isAuthenticated && onlineMatch && onlineMatch.status !== 'finished'
      ? onlineMatch.code
      : null;

  useEffect(() => {
    if (!activeMercureCode) {
      return;
    }
    const unsubscribe = subscribeMercure(`bastion/match/${activeMercureCode}`, {
      onMessage: () => {
        void pollOnlineMatch();
      },
    });
    return () => {
      unsubscribe();
    };
  }, [activeMercureCode, pollOnlineMatch]);

  const isOnlineHost = useMemo(() => {
    if (!onlineMatch) {
      return false;
    }
    if (currentUserId !== null) {
      return onlineMatch.hostUserId === currentUserId;
    }
    return onlineMatch.mySlot === 0;
  }, [currentUserId, onlineMatch]);

  const effectiveWinnerTeam: TeamSide | null = useMemo(() => {
    if (hudSnapshot?.winnerTeam !== null && hudSnapshot?.winnerTeam !== undefined) {
      return hudSnapshot.winnerTeam;
    }
    if (
      isOnlineBattle &&
      onlineMatch &&
      activeOnlineCode === onlineMatch.code &&
      onlineMatch.status === 'finished'
    ) {
      return onlineMatch.winnerTeam;
    }
    return null;
  }, [activeOnlineCode, hudSnapshot, isOnlineBattle, onlineMatch]);

  const isMatchFinished =
    hudSnapshot?.phase === 'victory' || effectiveWinnerTeam !== null;

  const viewerSlotIndex: number | null = useMemo(() => {
    if (!hudSnapshot) {
      return null;
    }
    if (isOnlineBattle && onlineMatch && activeOnlineCode === onlineMatch.code) {
      return onlineMatch.mySlot;
    }
    if (activeMatchConfig?.mode === 'hotseat_1v1') {
      return hudSnapshot.activeSlotIndex;
    }
    const firstHuman = hudSnapshot.players.find((player) => !player.isBot);
    return firstHuman ? firstHuman.slotIndex : 0;
  }, [activeMatchConfig, activeOnlineCode, hudSnapshot, isOnlineBattle, onlineMatch]);

  const viewerTeam: TeamSide = useMemo(() => {
    if (isOnlineBattle && onlineMatch?.myTeam !== null && onlineMatch?.myTeam !== undefined) {
      return onlineMatch.myTeam;
    }
    if (viewerSlotIndex !== null && hudSnapshot) {
      const matchedPlayer = hudSnapshot.players.find(
        (player) => player.slotIndex === viewerSlotIndex,
      );
      if (matchedPlayer) {
        return matchedPlayer.team;
      }
    }
    return 0;
  }, [hudSnapshot, isOnlineBattle, onlineMatch, viewerSlotIndex]);

  const controlledAimPlayer = useMemo(() => {
    if (!hudSnapshot) {
      return null;
    }
    if (isOnlineBattle && onlineMatch && activeOnlineCode === onlineMatch.code) {
      if (onlineMatch.mySlot === null) {
        return null;
      }
      return (
        hudSnapshot.players.find((player) => player.slotIndex === onlineMatch.mySlot) ?? null
      );
    }
    const activePlayer = hudSnapshot.players.find(
      (player) => player.slotIndex === hudSnapshot.activeSlotIndex,
    );
    if (activePlayer && !activePlayer.isBot) {
      return activePlayer;
    }
    return hudSnapshot.players.find((player) => !player.isBot) ?? hudSnapshot.players[0] ?? null;
  }, [activeOnlineCode, hudSnapshot, isOnlineBattle, onlineMatch]);

  const localBuildPlayer = useMemo(() => {
    if (!hudSnapshot || hudSnapshot.phase !== 'build') {
      return null;
    }
    if (isOnlineBattle && onlineMatch && activeOnlineCode === onlineMatch.code) {
      if (onlineMatch.mySlot === null) {
        return null;
      }
      const myPlayer = hudSnapshot.players.find(
        (player) => player.slotIndex === onlineMatch.mySlot,
      );
      return myPlayer && !myPlayer.isEliminated ? myPlayer : null;
    }
    const activePlayer = hudSnapshot.players.find(
      (player) => player.slotIndex === hudSnapshot.activeSlotIndex,
    );
    if (activePlayer && !activePlayer.isBot && !activePlayer.isEliminated) {
      return activePlayer;
    }
    return (
      hudSnapshot.players.find(
        (player) => !player.isBot && !player.isEliminated && !player.buildReady,
      ) ?? null
    );
  }, [activeOnlineCode, hudSnapshot, isOnlineBattle, onlineMatch]);

  const isLocalTurnToAct = useMemo(() => {
    if (!hudSnapshot || hudSnapshot.phase !== 'aim' || isMatchFinished) {
      return false;
    }
    if (hudSnapshot.activeSlotIsBot) {
      return false;
    }
    if (isOnlineBattle && onlineMatch && activeOnlineCode === onlineMatch.code) {
      return (
        onlineMatch.status === 'active' &&
        onlineMatch.mySlot === hudSnapshot.activeSlotIndex &&
        !isOnlineBusy
      );
    }
    return true;
  }, [activeOnlineCode, hudSnapshot, isMatchFinished, isOnlineBattle, isOnlineBusy, onlineMatch]);

  const isEliminatedSupportTurn = useMemo(() => {
    if (
      !hudSnapshot ||
      activeMatchConfig?.topology !== 'four_bastions' ||
      !controlledAimPlayer?.isEliminated
    ) {
      return false;
    }
    return (
      hudSnapshot.phase === 'aim' &&
      hudSnapshot.activeSlotIndex === controlledAimPlayer.slotIndex &&
      !controlledAimPlayer.isBot &&
      !isMatchFinished
    );
  }, [activeMatchConfig, controlledAimPlayer, hudSnapshot, isMatchFinished]);

  const availableTurrets = useMemo<TurretMount[]>(() => {
    if (!controlledAimPlayer || controlledAimPlayer.isEliminated) {
      return [];
    }
    return turretsBySlot[controlledAimPlayer.slotIndex] ?? [];
  }, [controlledAimPlayer, turretsBySlot]);

  const turretOptions = useMemo<WeaponTurretOption[]>(
    () =>
      availableTurrets.map((turret, index) => ({
        id: turret.id,
        label: formatTurretLabel(turret, index),
        isAuxiliary: turret.isAuxiliary,
      })),
    [availableTurrets],
  );

  const activeTurret = useMemo<TurretMount | null>(() => {
    if (availableTurrets.length === 0) {
      return null;
    }
    return (
      availableTurrets.find((turret) => turret.id === selectedTurretId) ?? availableTurrets[0]
    );
  }, [availableTurrets, selectedTurretId]);

  const controlledAimSlotIndex = controlledAimPlayer?.slotIndex ?? null;

  useEffect(() => {
    const previousSlotIndex = currentAimSlotRef.current;
    if (previousSlotIndex !== null && previousSlotIndex !== controlledAimSlotIndex) {
      slotAimMemoryRef.current[previousSlotIndex] = { ...liveAimValuesRef.current };
    }
    currentAimSlotRef.current = controlledAimSlotIndex;
    if (controlledAimSlotIndex === null) {
      return;
    }
    const savedAim = slotAimMemoryRef.current[controlledAimSlotIndex];
    if (savedAim) {
      setAimAngleDeg(savedAim.angleDeg);
      setAimPowerPercent(savedAim.powerPercent);
      setSelectedWeaponId(savedAim.weaponId);
      setSelectedTurretId(savedAim.turretId);
      setFuseSec(savedAim.fuseSec);
      setTargetPoint(null);
      return;
    }
    const sim = simRef.current;
    const slotTurrets = sim ? sim.getAvailableTurretsForSlot(controlledAimSlotIndex) : [];
    const defaultWeapon =
      activeMatchConfig?.campaignSpec?.featuredWeapons[0] ??
      activeMatchConfig?.unlockedWeapons?.[0] ??
      'iron_cannonball';
    const initialAim: SlotAimMemory = {
      angleDeg: 45,
      powerPercent: 65,
      weaponId: defaultWeapon,
      turretId: slotTurrets[0]?.id ?? '',
      fuseSec: 3,
    };
    slotAimMemoryRef.current[controlledAimSlotIndex] = initialAim;
    setAimAngleDeg(initialAim.angleDeg);
    setAimPowerPercent(initialAim.powerPercent);
    setSelectedWeaponId(initialAim.weaponId);
    if (initialAim.turretId) {
      setSelectedTurretId(initialAim.turretId);
    }
    setFuseSec(initialAim.fuseSec);
    setTargetPoint(null);
  }, [activeMatchConfig, controlledAimSlotIndex]);

  useEffect(() => {
    liveAimValuesRef.current = {
      angleDeg: aimAngleDeg,
      powerPercent: aimPowerPercent,
      weaponId: selectedWeaponId,
      turretId: selectedTurretId,
      fuseSec,
    };
  }, [aimAngleDeg, aimPowerPercent, fuseSec, selectedTurretId, selectedWeaponId]);

  useEffect(() => {
    if (availableTurrets.length === 0) {
      return;
    }
    const stillValid = availableTurrets.some((turret) => turret.id === selectedTurretId);
    if (!stillValid) {
      setSelectedTurretId(availableTurrets[0].id);
    }
  }, [availableTurrets, selectedTurretId]);

  useEffect(() => {
    const sim = simRef.current;
    if (!sim || !controlledAimPlayer) {
      return;
    }
    if (!sim.canFireWeapon(controlledAimPlayer.slotIndex, selectedWeaponId)) {
      const readyWeapon =
        controlledAimPlayer.unlockedWeapons.find((weaponId) =>
          sim.canFireWeapon(controlledAimPlayer.slotIndex, weaponId),
        ) ?? 'iron_cannonball';
      setSelectedWeaponId(readyWeapon);
    }
  }, [controlledAimPlayer, hudSnapshot?.roundNumber, hudSnapshot?.activeSlotIndex, selectedWeaponId]);

  useEffect(() => {
    if (!localBuildPlayer) {
      setPendingPlacements([]);
      setAllySupplyFortressId(null);
      return;
    }
    if (
      !selectedFortificationId ||
      !localBuildPlayer.unlockedFortifications.includes(selectedFortificationId)
    ) {
      setSelectedFortificationId(localBuildPlayer.unlockedFortifications[0] ?? 'wood_wall');
    }
  }, [localBuildPlayer, selectedFortificationId]);

  useEffect(() => {
    setPendingPlacements([]);
    setAllySupplyFortressId(null);
  }, [hudSnapshot?.roundNumber, localBuildPlayer?.slotIndex]);

  const spentBuildGold = useMemo(
    () => computeSpentBuildGold(pendingPlacements, allySupplyFortressId),
    [allySupplyFortressId, pendingPlacements],
  );

  const availableBuildGold = useMemo(() => {
    if (!localBuildPlayer) {
      return 0;
    }
    return Math.max(0, Math.round(localBuildPlayer.gold - spentBuildGold));
  }, [localBuildPlayer, spentBuildGold]);

  const allyBuildOptions = useMemo<BuildAllyOption[]>(() => {
    if (!hudSnapshot || !localBuildPlayer) {
      return [];
    }
    return hudSnapshot.fortresses
      .filter(
        (fortress) =>
          fortress.team === localBuildPlayer.team &&
          fortress.id !== localBuildPlayer.fortressId,
      )
      .map((fortress) => ({
        fortressId: fortress.id,
        name: fortress.name,
        kingHp: fortress.kingHp,
        kingMaxHp: fortress.kingMaxHp,
        isAlive: fortress.isAlive,
      }));
  }, [hudSnapshot, localBuildPlayer]);

  const livingAllyFortressesForDrone = useMemo(() => {
    if (!hudSnapshot || !controlledAimPlayer) {
      return [];
    }
    return hudSnapshot.fortresses
      .filter(
        (fortress) =>
          fortress.team === controlledAimPlayer.team &&
          fortress.isAlive,
      )
      .sort(
        (first, second) =>
          first.kingHp / Math.max(1, first.kingMaxHp) -
          second.kingHp / Math.max(1, second.kingMaxHp),
      );
  }, [controlledAimPlayer, hudSnapshot]);

  const livingEnemyFortressesForDrone = useMemo(() => {
    if (!hudSnapshot || !controlledAimPlayer) {
      return [];
    }
    return hudSnapshot.fortresses.filter(
      (fortress) => fortress.team !== controlledAimPlayer.team && fortress.isAlive,
    );
  }, [controlledAimPlayer, hudSnapshot]);

  useEffect(() => {
    const canPreviewAim = Boolean(
      isLocalTurnToAct && controlledAimPlayer && !controlledAimPlayer.isEliminated && activeTurret,
    );
    const activeTurnTurretId =
      hudSnapshot?.phase === 'aim'
        ? canPreviewAim
          ? activeTurret?.id ?? null
          : turretsBySlot[hudSnapshot.activeSlotIndex]?.[0]?.id ?? null
        : null;

    overlayStateRef.current = {
      viewerTeam,
      activeTurretId: activeTurnTurretId,
      aimAngleDeg: canPreviewAim ? aimAngleDeg : 32,
      aimPowerPercent,
      selectedWeaponId,
      targetPoint,
      isAimDragging,
      buildFortressId: localBuildPlayer?.fortressId ?? null,
      buildToolMode,
      buildFortificationId: selectedFortificationId,
      pendingPlacements,
      availableGold: availableBuildGold,
      canPreviewAim,
    };
  }, [
    activeTurret,
    aimAngleDeg,
    aimPowerPercent,
    availableBuildGold,
    buildToolMode,
    controlledAimPlayer,
    hudSnapshot?.activeSlotIndex,
    hudSnapshot?.phase,
    isAimDragging,
    isLocalTurnToAct,
    localBuildPlayer?.fortressId,
    pendingPlacements,
    selectedFortificationId,
    selectedWeaponId,
    targetPoint,
    turretsBySlot,
    viewerTeam,
  ]);

  useEffect(() => {
    if (screen !== 'battle' || !hudSnapshot || isMatchFinished) {
      return;
    }
    const sim = simRef.current;
    if (!sim) {
      return;
    }

    if (isOnlineBattle) {
      if (
        !onlineMatch ||
        activeOnlineCodeRef.current !== onlineMatch.code ||
        onlineMatch.status !== 'active' ||
        !isOnlineHost ||
        isOnlineBusy ||
        isOnlineMutationRef.current ||
        appliedOnlineCommandCountRef.current !== onlineMatch.commands.length
      ) {
        return;
      }

      if (sim.phase === 'aim') {
        const activePlayer = sim.getActivePlayer();
        if (!activePlayer?.isBot) {
          return;
        }
        const scheduledSlot = activePlayer.slotIndex;
        const scheduledVersion = onlineMatch.version;
        botTimerRef.current = window.setTimeout(() => {
          botTimerRef.current = null;
          const liveSim = simRef.current;
          if (
            !liveSim ||
            liveSim.phase !== 'aim' ||
            liveSim.activeSlotIndex !== scheduledSlot ||
            onlineMatch.version !== scheduledVersion
          ) {
            return;
          }
          const botCommand = computeAiTurnCommand(liveSim, scheduledSlot);
          void submitOnlineCommand(botCommand);
        }, BOT_TURN_DELAY_MS);
        return () => {
          if (botTimerRef.current !== null) {
            window.clearTimeout(botTimerRef.current);
            botTimerRef.current = null;
          }
        };
      }

      if (sim.phase === 'build') {
        const unreadyBot = sim.players.find(
          (player) => player.isBot && !player.isEliminated && !player.buildReady,
        );
        if (!unreadyBot) {
          return;
        }
        const botSlot = unreadyBot.slotIndex;
        const scheduledVersion = onlineMatch.version;
        botTimerRef.current = window.setTimeout(() => {
          botTimerRef.current = null;
          const liveSim = simRef.current;
          if (
            !liveSim ||
            liveSim.phase !== 'build' ||
            onlineMatch.version !== scheduledVersion
          ) {
            return;
          }
          const botBuild = computeAiBuildCommand(liveSim, botSlot);
          void submitOnlineCommand(botBuild);
        }, BOT_BUILD_DELAY_MS);
        return () => {
          if (botTimerRef.current !== null) {
            window.clearTimeout(botTimerRef.current);
            botTimerRef.current = null;
          }
        };
      }
      return;
    }

    if (sim.phase === 'aim') {
      const activePlayer = sim.getActivePlayer();
      if (!activePlayer?.isBot) {
        return;
      }
      const scheduledSlot = activePlayer.slotIndex;
      const scheduledCommandCount = sim.commandLog.length;
      botTimerRef.current = window.setTimeout(() => {
        botTimerRef.current = null;
        const liveSim = simRef.current;
        if (
          !liveSim ||
          liveSim.phase !== 'aim' ||
          liveSim.activeSlotIndex !== scheduledSlot ||
          liveSim.commandLog.length !== scheduledCommandCount
        ) {
          return;
        }
        const botCommand = computeAiTurnCommand(liveSim, scheduledSlot);
        liveSim.submitCommand(botCommand);
        syncHudFromSimulation(true);
      }, BOT_TURN_DELAY_MS);
      return () => {
        if (botTimerRef.current !== null) {
          window.clearTimeout(botTimerRef.current);
          botTimerRef.current = null;
        }
      };
    }

    if (sim.phase === 'build') {
      const unreadyBot = sim.players.find(
        (player) => player.isBot && !player.isEliminated && !player.buildReady,
      );
      if (!unreadyBot) {
        return;
      }
      const botSlot = unreadyBot.slotIndex;
      botTimerRef.current = window.setTimeout(() => {
        botTimerRef.current = null;
        const liveSim = simRef.current;
        if (!liveSim || liveSim.phase !== 'build') {
          return;
        }
        const botPlayer = liveSim.players.find((player) => player.slotIndex === botSlot);
        if (!botPlayer || botPlayer.buildReady || botPlayer.isEliminated) {
          return;
        }
        const botBuild = computeAiBuildCommand(liveSim, botSlot);
        liveSim.submitCommand(botBuild);
        syncHudFromSimulation(true);
      }, BOT_BUILD_DELAY_MS);
      return () => {
        if (botTimerRef.current !== null) {
          window.clearTimeout(botTimerRef.current);
          botTimerRef.current = null;
        }
      };
    }
  }, [
    hudSnapshot,
    isMatchFinished,
    isOnlineBattle,
    isOnlineBusy,
    isOnlineHost,
    onlineMatch,
    screen,
    submitOnlineCommand,
    syncHudFromSimulation,
  ]);

  useEffect(() => {
    if (!isMatchFinished || !activeMatchConfig || !simRef.current) {
      return;
    }
    if (
      activeMatchConfig.mode !== 'campaign' ||
      activeMatchConfig.campaignLevel === null ||
      effectiveWinnerTeam !== 0
    ) {
      return;
    }
    const levelNumber = activeMatchConfig.campaignLevel;
    const victoryKey = `${levelNumber}:${activeMatchConfig.seed}:${hudSnapshot?.commandCount ?? 0}`;
    if (recordedVictoryKeyRef.current === victoryKey) {
      return;
    }
    recordedVictoryKeyRef.current = victoryKey;

    const stars = computeCampaignStars(simRef.current, viewerSlotIndex);
    setEarnedCampaignStars(stars);

    const updatedProgress = mergeCampaignProgress(campaignProgress, {
      completed: Math.max(campaignProgress.completed, levelNumber),
      stars: { [levelNumber]: stars },
    });
    setLocalCampaignProgress(updatedProgress);
    writeLocalCampaignProgress(updatedProgress);

    if (isAuthenticated && currentUserId !== null) {
      void dispatch(
        requestBastionCampaign({
          accountId: currentUserId,
          completed: updatedProgress.completed,
          level: levelNumber,
          stars,
        }),
      );
    }
  }, [
    activeMatchConfig,
    campaignProgress,
    currentUserId,
    dispatch,
    effectiveWinnerTeam,
    hudSnapshot?.commandCount,
    isAuthenticated,
    isMatchFinished,
    viewerSlotIndex,
  ]);

  useEffect(() => {
    if (screen !== 'battle') {
      return;
    }
    const wrapElement = canvasWrapRef.current;
    const canvasElement = canvasRef.current;
    if (!wrapElement || !canvasElement) {
      return;
    }

    const updateCanvasDimensions = () => {
      const rect = wrapElement.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.floor(rect.width));
      const maxViewportHeight = Math.round(window.innerHeight * 0.68);
      const cssHeight = Math.max(
        CANVAS_MIN_HEIGHT_PX,
        Math.min(maxViewportHeight, Math.round(cssWidth * CANVAS_ASPECT_RATIO)),
      );
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewportRef.current = { width: cssWidth, height: cssHeight, dpr };
      canvasElement.style.width = `${cssWidth}px`;
      canvasElement.style.height = `${cssHeight}px`;
      const targetPixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      const targetPixelHeight = Math.max(1, Math.round(cssHeight * dpr));
      if (canvasElement.width !== targetPixelWidth) {
        canvasElement.width = targetPixelWidth;
      }
      if (canvasElement.height !== targetPixelHeight) {
        canvasElement.height = targetPixelHeight;
      }
    };

    updateCanvasDimensions();
    const observer = new ResizeObserver(updateCanvasDimensions);
    observer.observe(wrapElement);
    window.addEventListener('resize', updateCanvasDimensions);

    let frameHandle = 0;
    let lastTimestamp = performance.now();

    const renderFrame = (timestamp: number) => {
      const dtSec = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
      lastTimestamp = timestamp;

      const sim = simRef.current;
      const renderer = ensureRendererInstance();
      const ctx = canvasElement.getContext('2d');

      if (sim && ctx) {
        sim.step(dtSec);
        const soundEvents = sim.consumeSoundEvents();
        if (soundEvents.length > 0) {
          audioRef.current?.playEvents(soundEvents);
        }

        if (!cameraRef.current) {
          cameraRef.current = renderer.createInitialCamera(sim);
        }
        const { width, height, dpr } = viewportRef.current;
        const overlayInput = overlayStateRef.current;
        renderer.updateCamera(
          cameraRef.current,
          sim,
          width,
          height,
          dtSec,
          sim.phase === 'build' ? overlayInput.buildFortressId : null,
        );

        let trajectoryPoints: ReadonlyArray<WorldPoint> = [];

        if (sim.phase === 'aim' && overlayInput.canPreviewAim && overlayInput.activeTurretId) {
          const weaponSpec = getWeaponSpec(overlayInput.selectedWeaponId);
          const shouldComputeBallisticPreview =
            !weaponSpec.requiresTargetPoint || weaponSpec.delivery === 'homing_hawk';
          if (shouldComputeBallisticPreview) {
            const activePlayer = sim.getActivePlayer();
            const turrets = sim.getAvailableTurretsForSlot(activePlayer.slotIndex);
            const turret =
              turrets.find((candidate) => candidate.id === overlayInput.activeTurretId) ??
              turrets[0];
            if (turret) {
              const fullArc = activePlayer.buffs.hasSpyglassArc;
              const signature = `${sim.commandLog.length}:${sim.roundNumber}:${Math.round(sim.wind * 10)}:${turret.id}:${overlayInput.selectedWeaponId}:${overlayInput.aimAngleDeg}:${overlayInput.aimPowerPercent}:${fullArc ? 1 : 0}`;
              if (trajectoryCacheRef.current.signature !== signature) {
                trajectoryCacheRef.current = {
                  signature,
                  points: sim.previewTrajectory(
                    turret,
                    overlayInput.selectedWeaponId,
                    overlayInput.aimAngleDeg,
                    overlayInput.aimPowerPercent / 100,
                    fullArc,
                  ),
                };
              }
              trajectoryPoints = trajectoryCacheRef.current.points;
            }
          }
        }

        const renderOverlay: BastionRenderOverlay = {
          viewerTeam: overlayInput.viewerTeam,
          activeTurretId: overlayInput.activeTurretId,
          aimAngleDeg: overlayInput.aimAngleDeg,
          aimPower: overlayInput.aimPowerPercent / 100,
          selectedWeaponId: overlayInput.selectedWeaponId,
          targetPoint: overlayInput.targetPoint,
          trajectoryPoints,
          isAimDragging: overlayInput.isAimDragging,
          buildFortressId: sim.phase === 'build' ? overlayInput.buildFortressId : null,
          buildToolMode: overlayInput.buildToolMode,
          buildFortificationId: overlayInput.buildFortificationId,
          buildHoverCell: sim.phase === 'build' ? buildHoverCellRef.current : null,
          pendingPlacements: sim.phase === 'build' ? overlayInput.pendingPlacements : [],
          availableGold: overlayInput.availableGold,
          isReducedMotion: isReducedMotionRef.current,
        };

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderer.render(ctx, width, height, sim, cameraRef.current, renderOverlay);
        syncHudFromSimulation(false);
      }

      frameHandle = window.requestAnimationFrame(renderFrame);
    };

    frameHandle = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(frameHandle);
      observer.disconnect();
      window.removeEventListener('resize', updateCanvasDimensions);
    };
  }, [ensureRendererInstance, screen, syncHudFromSimulation]);

  const handleFireShot = useCallback(() => {
    const sim = simRef.current;
    if (!sim || !isLocalTurnToAct || !controlledAimPlayer || !activeTurret) {
      return;
    }
    if (!sim.canFireWeapon(controlledAimPlayer.slotIndex, selectedWeaponId)) {
      showToast('Выбранный снаряд находится на перезарядке.');
      return;
    }

    const weaponSpec = getWeaponSpec(selectedWeaponId);
    if (weaponSpec.requiresTargetPoint && !targetPoint) {
      showToast('Кликните по полю боя, чтобы указать точку удара.');
      return;
    }

    const shotCommand: ShotCommand = {
      kind: 'shot',
      actorSlot: controlledAimPlayer.slotIndex,
      weaponId: selectedWeaponId,
      turretId: activeTurret.id,
      angleDeg: aimAngleDeg,
      power: aimPowerPercent / 100,
      ...(weaponSpec.requiresTargetPoint && targetPoint
        ? { targetX: targetPoint.x, targetY: targetPoint.y }
        : {}),
      ...(weaponSpec.supportsFuseSelection ? { fuseSec } : {}),
    };

    setTargetPoint(null);
    submitTurnCommand(shotCommand);
  }, [
    activeTurret,
    aimAngleDeg,
    aimPowerPercent,
    controlledAimPlayer,
    fuseSec,
    isLocalTurnToAct,
    selectedWeaponId,
    showToast,
    submitTurnCommand,
    targetPoint,
  ]);

  const handleSupportDroneAction = useCallback(
    (mode: 'repair' | 'scout') => {
      if (!isEliminatedSupportTurn || !controlledAimPlayer) {
        return;
      }
      const targetFortress =
        mode === 'repair'
          ? livingAllyFortressesForDrone[0]
          : livingEnemyFortressesForDrone[0];
      if (!targetFortress) {
        showToast('Нет доступной цели для дрона поддержки.');
        return;
      }
      const command: SupportDroneCommand = {
        kind: 'support_drone',
        actorSlot: controlledAimPlayer.slotIndex,
        targetFortressId: targetFortress.id,
        mode,
      };
      submitTurnCommand(command);
    },
    [
      controlledAimPlayer,
      isEliminatedSupportTurn,
      livingAllyFortressesForDrone,
      livingEnemyFortressesForDrone,
      showToast,
      submitTurnCommand,
    ],
  );

  const handleBuildCanvasClick = useCallback(
    (worldPoint: WorldPoint) => {
      const sim = simRef.current;
      if (!sim || !localBuildPlayer || localBuildPlayer.buildReady) {
        return;
      }
      const fortress = sim.fortresses.find(
        (candidate) => candidate.id === localBuildPlayer.fortressId,
      );
      if (!fortress || !fortress.king.isAlive) {
        return;
      }

      if (buildToolMode === 'ally_supply') {
        const clickedAlly = sim.fortresses.find((candidate) => {
          if (
            candidate.team !== localBuildPlayer.team ||
            candidate.id === localBuildPlayer.fortressId ||
            !candidate.king.isAlive
          ) {
            return false;
          }
          const fortressWidth = candidate.gridCols * candidate.cellSize;
          const fortressHeight = candidate.gridRows * candidate.cellSize;
          return (
            worldPoint.x >= candidate.originX - 8 &&
            worldPoint.x <= candidate.originX + fortressWidth + 8 &&
            worldPoint.y >= candidate.originY - 8 &&
            worldPoint.y <= candidate.originY + fortressHeight + 8
          );
        });
        if (!clickedAlly) {
          return;
        }
        if (allySupplyFortressId === clickedAlly.id) {
          setAllySupplyFortressId(null);
          return;
        }
        if (
          allySupplyFortressId === null &&
          availableBuildGold < ALLY_SUPPLY_DROP_GOLD_COST
        ) {
          showToast(`Недостаточно золота для снабжения (${ALLY_SUPPLY_DROP_GOLD_COST} з.).`);
          return;
        }
        setAllySupplyFortressId(clickedAlly.id);
        audioRef.current?.play({ type: 'build_place', intensity: 0.65 });
        return;
      }

      const gridCell = worldToBlockGrid(fortress, worldPoint.x, worldPoint.y);
      if (!gridCell) {
        return;
      }

      const virtualFortress = buildVirtualFortressWithPlacements(
        fortress,
        pendingPlacements,
      );

      if (buildToolMode === 'place') {
        if (!selectedFortificationId) {
          return;
        }
        const spec = getFortificationSpec(selectedFortificationId);
        if (availableBuildGold < spec.goldCost) {
          showToast(`Недостаточно золота: нужно ${spec.goldCost} з.`);
          return;
        }
        if (!canPlaceFortification(virtualFortress, gridCell.gx, gridCell.gy)) {
          showToast('Блок можно ставить только на основание или рядом с другой стеной.');
          return;
        }
        setPendingPlacements((previous) => [
          ...previous,
          {
            gx: gridCell.gx,
            gy: gridCell.gy,
            action: 'place',
            fortificationId: selectedFortificationId,
          },
        ]);
        audioRef.current?.play({ type: 'build_place', intensity: 0.65 });
        return;
      }

      if (buildToolMode === 'repair') {
        if (availableBuildGold < REPAIR_BLOCK_GOLD_COST) {
          showToast(`Недостаточно золота для ремонта (${REPAIR_BLOCK_GOLD_COST} з.).`);
          return;
        }
        const damagedBlock = virtualFortress.blocks.find(
          (block) =>
            block.hp > 0 &&
            block.hp < block.maxHp &&
            block.gx === gridCell.gx &&
            block.gy === gridCell.gy,
        );
        if (!damagedBlock) {
          showToast('Выберите повреждённый блок вашей крепости.');
          return;
        }
        setPendingPlacements((previous) => [
          ...previous,
          {
            gx: gridCell.gx,
            gy: gridCell.gy,
            action: 'repair',
          },
        ]);
        audioRef.current?.play({ type: 'build_place', intensity: 0.55 });
      }
    },
    [
      allySupplyFortressId,
      availableBuildGold,
      buildToolMode,
      localBuildPlayer,
      pendingPlacements,
      selectedFortificationId,
      showToast,
    ],
  );

  const handleCommitBuild = useCallback(() => {
    if (!localBuildPlayer || localBuildPlayer.buildReady) {
      return;
    }
    const buildCommand: BuildCommitCommand = {
      kind: 'build_commit',
      actorSlot: localBuildPlayer.slotIndex,
      placements: pendingPlacements.map((placement) => ({ ...placement })),
      ...(allySupplyFortressId !== null
        ? { allyRepairFortressId: allySupplyFortressId }
        : {}),
    };
    if (isOnlineBattle && onlineMatch && activeOnlineCodeRef.current === onlineMatch.code) {
      void submitOnlineCommand(buildCommand);
      return;
    }
    setPendingPlacements([]);
    setAllySupplyFortressId(null);
    submitTurnCommand(buildCommand);
  }, [
    allySupplyFortressId,
    isOnlineBattle,
    localBuildPlayer,
    onlineMatch,
    pendingPlacements,
    submitOnlineCommand,
    submitTurnCommand,
  ]);

  const handleUndoBuildPlacement = useCallback(() => {
    setPendingPlacements((previous) => previous.slice(0, -1));
  }, []);

  const handleCanvasPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      audioRef.current?.unlock();
      const canvas = canvasRef.current;
      const sim = simRef.current;
      const renderer = rendererRef.current;
      const camera = cameraRef.current;
      if (!canvas || !sim || !renderer || !camera) {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const screenX = event.clientX - rect.left;
      const screenY = event.clientY - rect.top;
      const worldPoint = renderer.screenToWorld(
        camera,
        screenX,
        screenY,
        viewportRef.current.width,
        viewportRef.current.height,
      );

      const isPanGesture = event.button === 2 || event.button === 1 || event.shiftKey;
      if (isPanGesture) {
        event.preventDefault();
        camera.isManualPan = true;
        pointerDragRef.current = {
          pointerId: event.pointerId,
          mode: 'pan',
          lastScreenX: screenX,
          lastScreenY: screenY,
        };
        canvas.setPointerCapture(event.pointerId);
        return;
      }

      if (event.button !== 0) {
        return;
      }

      if (sim.phase === 'build') {
        handleBuildCanvasClick(worldPoint);
        return;
      }

      if (!isLocalTurnToAct || !activeTurret || isEliminatedSupportTurn) {
        return;
      }

      const weaponSpec = getWeaponSpec(selectedWeaponId);
      if (weaponSpec.requiresTargetPoint) {
        const clampedPoint: WorldPoint = {
          x: clampNumber(worldPoint.x, 20, sim.terrain.width - 20),
          y: clampNumber(worldPoint.y, 20, sim.terrain.height - 20),
        };
        setTargetPoint(clampedPoint);
        pointerDragRef.current = {
          pointerId: event.pointerId,
          mode: 'target',
          lastScreenX: screenX,
          lastScreenY: screenY,
        };
        canvas.setPointerCapture(event.pointerId);
        return;
      }

      const nextAim = computeAimFromWorldCursor(activeTurret, worldPoint);
      setAimAngleDeg(nextAim.angleDeg);
      setAimPowerPercent(nextAim.powerPercent);
      setIsAimDragging(true);
      pointerDragRef.current = {
        pointerId: event.pointerId,
        mode: 'aim',
        lastScreenX: screenX,
        lastScreenY: screenY,
      };
      canvas.setPointerCapture(event.pointerId);
    },
    [
      activeTurret,
      handleBuildCanvasClick,
      isEliminatedSupportTurn,
      isLocalTurnToAct,
      selectedWeaponId,
    ],
  );

  const handleCanvasPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      const sim = simRef.current;
      const renderer = rendererRef.current;
      const camera = cameraRef.current;
      if (!canvas || !sim || !renderer || !camera) {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const screenX = event.clientX - rect.left;
      const screenY = event.clientY - rect.top;
      const drag = pointerDragRef.current;

      if (drag && drag.pointerId === event.pointerId) {
        if (drag.mode === 'pan') {
          const deltaScreenX = screenX - drag.lastScreenX;
          const deltaScreenY = screenY - drag.lastScreenY;
          const safeZoom = Math.max(0.2, camera.zoom);
          camera.isManualPan = true;
          camera.targetCenterX = clampNumber(
            camera.targetCenterX - deltaScreenX / safeZoom,
            0,
            sim.terrain.width,
          );
          camera.targetCenterY = clampNumber(
            camera.targetCenterY - deltaScreenY / safeZoom,
            0,
            sim.terrain.height,
          );
          camera.centerX = camera.targetCenterX;
          camera.centerY = camera.targetCenterY;
          drag.lastScreenX = screenX;
          drag.lastScreenY = screenY;
          return;
        }

        const worldPoint = renderer.screenToWorld(
          camera,
          screenX,
          screenY,
          viewportRef.current.width,
          viewportRef.current.height,
        );

        if (drag.mode === 'target') {
          setTargetPoint({
            x: clampNumber(worldPoint.x, 20, sim.terrain.width - 20),
            y: clampNumber(worldPoint.y, 20, sim.terrain.height - 20),
          });
          return;
        }

        if (drag.mode === 'aim' && activeTurret) {
          const nextAim = computeAimFromWorldCursor(activeTurret, worldPoint);
          setAimAngleDeg(nextAim.angleDeg);
          setAimPowerPercent(nextAim.powerPercent);
          return;
        }
      }

      if (sim.phase === 'build' && localBuildPlayer) {
        const buildFortress = sim.fortresses.find(
          (candidate) => candidate.id === localBuildPlayer.fortressId,
        );
        if (buildFortress) {
          const worldPoint = renderer.screenToWorld(
            camera,
            screenX,
            screenY,
            viewportRef.current.width,
            viewportRef.current.height,
          );
          buildHoverCellRef.current = worldToBlockGrid(
            buildFortress,
            worldPoint.x,
            worldPoint.y,
          );
        } else {
          buildHoverCellRef.current = null;
        }
      }
    },
    [activeTurret, localBuildPlayer],
  );

  const handleCanvasPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }
      pointerDragRef.current = null;
      if (drag.mode === 'aim') {
        setIsAimDragging(false);
      }
      const canvas = canvasRef.current;
      if (canvas?.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );

  const handleCanvasPointerLeave = useCallback(() => {
    buildHoverCellRef.current = null;
  }, []);

  const handleFocusFortress = useCallback((worldX: number) => {
    const sim = simRef.current;
    const camera = cameraRef.current;
    if (!sim || !camera) {
      return;
    }
    const { width, height } = viewportRef.current;
    const fitZoom =
      width > 0 && height > 0
        ? Math.min(width / sim.terrain.width, height / sim.terrain.height)
        : camera.zoom;
    camera.isManualPan = true;
    camera.targetZoom = Math.max(camera.targetZoom, fitZoom * 1.35);
    camera.targetCenterX = clampNumber(worldX, 0, sim.terrain.width);
    camera.targetCenterY = sim.terrain.height * 0.48;
  }, []);

  const handleResetCamera = useCallback(() => {
    const sim = simRef.current;
    const renderer = rendererRef.current;
    if (!sim || !renderer) {
      return;
    }
    cameraRef.current = renderer.createInitialCamera(sim);
  }, []);

  useEffect(() => {
    if (screen !== 'battle' || isCampaignModalOpen || isMatchFinished) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableKeyboardTarget(event.target)) {
        return;
      }
      if (hudSnapshot?.phase !== 'aim' || isEliminatedSupportTurn) {
        return;
      }

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const delta = (event.shiftKey ? 5 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
        setAimAngleDeg((previous) =>
          Math.round(normalizeAngleDeg(previous + delta)),
        );
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const delta = (event.shiftKey ? 10 : 2) * (event.key === 'ArrowRight' ? 1 : -1);
        setAimPowerPercent((previous) =>
          clampNumber(Math.round(previous + delta), MIN_POWER_PERCENT, MAX_POWER_PERCENT),
        );
        return;
      }

      if (event.key >= '1' && event.key <= '5') {
        const weaponSpec = getWeaponSpec(selectedWeaponId);
        if (weaponSpec.supportsFuseSelection) {
          setFuseSec(Number(event.key));
        }
        return;
      }

      if (event.code === 'KeyQ' && availableTurrets.length > 1) {
        event.preventDefault();
        const currentIndex = availableTurrets.findIndex(
          (turret) => turret.id === activeTurret?.id,
        );
        const nextIndex = (currentIndex + 1) % availableTurrets.length;
        setSelectedTurretId(availableTurrets[nextIndex].id);
        return;
      }

      if (event.key === 'Enter' || event.code === 'Space') {
        if (
          isResignConfirmOpen ||
          !isLocalTurnToAct ||
          isInteractiveButtonTarget(event.target)
        ) {
          return;
        }
        event.preventDefault();
        if (!event.repeat) {
          handleFireShot();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    activeTurret?.id,
    availableTurrets,
    handleFireShot,
    hudSnapshot?.phase,
    isCampaignModalOpen,
    isEliminatedSupportTurn,
    isLocalTurnToAct,
    isMatchFinished,
    isResignConfirmOpen,
    screen,
    selectedWeaponId,
  ]);

  const campaignLevelSpec = useMemo(() => {
    if (!activeMatchConfig || activeMatchConfig.campaignLevel === null) {
      return null;
    }
    return activeMatchConfig.campaignSpec ?? getCampaignLevel(activeMatchConfig.campaignLevel);
  }, [activeMatchConfig]);

  const isBriefingVisible = Boolean(
    campaignLevelSpec && dismissedBriefingLevel !== campaignLevelSpec.level,
  );

  const selectedWeaponSpec = useMemo(
    () => getWeaponSpec(selectedWeaponId),
    [selectedWeaponId],
  );

  const fireDisabledReason = useMemo(() => {
    if (!hudSnapshot) {
      return null;
    }
    if (isOnlineBattle && isOnlineBusy) {
      return 'Отправка хода на сервер...';
    }
    if (hudSnapshot.phase === 'firing' || hudSnapshot.phase === 'settling') {
      return 'Снаряд в полёте...';
    }
    if (hudSnapshot.activeSlotIsBot) {
      return 'Ход бота...';
    }
    if (
      isOnlineBattle &&
      onlineMatch &&
      onlineMatch.mySlot !== hudSnapshot.activeSlotIndex
    ) {
      return onlineMatch.myTeam === hudSnapshot.activeTeam
        ? 'Ход союзника...'
        : 'Ожидание хода соперника...';
    }
    return null;
  }, [hudSnapshot, isOnlineBattle, isOnlineBusy, onlineMatch]);

  const handleSelectWeapon = useCallback((weaponId: WeaponId) => {
    setSelectedWeaponId(weaponId);
    const nextSpec = getWeaponSpec(weaponId);
    if (!nextSpec.requiresTargetPoint) {
      setTargetPoint(null);
    }
  }, []);

  const handleReplayCurrentMatch = useCallback(() => {
    if (!activeMatchConfig) {
      return;
    }
    if (activeMatchConfig.mode === 'campaign' && activeMatchConfig.campaignLevel !== null) {
      startLocalCampaignLevel(activeMatchConfig.campaignLevel);
      return;
    }
    if (lastQuickMatchOptions) {
      startQuickMatch(lastQuickMatchOptions);
      return;
    }
    initializeBattleSimulation(
      { ...activeMatchConfig, seed: generateMatchSeed() },
      null,
    );
  }, [
    activeMatchConfig,
    initializeBattleSimulation,
    lastQuickMatchOptions,
    startLocalCampaignLevel,
    startQuickMatch,
  ]);

  const didLocalPlayerWin =
    effectiveWinnerTeam !== null && effectiveWinnerTeam === viewerTeam;

  const canAdvanceCampaignLevel = Boolean(
    !isOnlineBattle &&
      campaignLevelSpec &&
      effectiveWinnerTeam === 0 &&
      campaignLevelSpec.level < BASTION_CAMPAIGN_LEVELS,
  );

  const handleClaimOnlineTimeout = useCallback(() => {
    if (!onlineMatch || onlineMatch.status !== 'active' || !onlineMatch.canClaimTimeout) {
      return;
    }
    void executeOnlineAction({
      action: 'timeout',
      code: onlineMatch.code,
      version: onlineMatch.version,
    });
  }, [executeOnlineAction, onlineMatch]);

  const handleConfirmOnlineResign = useCallback(() => {
    if (!onlineMatch || onlineMatch.status !== 'active') {
      return;
    }
    setIsResignConfirmOpen(false);
    void executeOnlineAction({
      action: 'resign',
      code: onlineMatch.code,
      version: onlineMatch.version,
    });
  }, [executeOnlineAction, onlineMatch]);

  const activeBiomeName = hudSnapshot ? getBiomeSpec(hudSnapshot.biomeId).name : undefined;
  const showTimeoutClaimBanner = Boolean(
    isOnlineBattle && onlineMatch?.status === 'active' && onlineMatch.canClaimTimeout,
  );
  const showSupportDroneBar = Boolean(
    controlledAimPlayer?.isEliminated && activeMatchConfig?.topology === 'four_bastions',
  );
  const onlineRatingDeltaSuffix =
    onlineMatch?.ratingDelta !== null && onlineMatch?.ratingDelta !== undefined
      ? ` Изменение рейтинга: ${onlineMatch.ratingDelta >= 0 ? '+' : ''}${onlineMatch.ratingDelta}.`
      : '';
  const onlineVictorySubtitle = `${resolveOnlineVictoryReasonText(onlineMatch)}${onlineRatingDeltaSuffix}`;

  return (
    <section className={styles.shell}>
      {screen === 'lobby' ? (
        <>
          {onlineMatch?.status === 'active' && (
            <div className={styles.briefingBanner} role="status">
              <div className={styles.briefingContent}>
                <h3 className={styles.briefingTitle}>
                  Активный сетевой матч ({onlineMatch.code}) продолжается
                </h3>
                <p className={styles.briefingText}>
                  Раунд {onlineMatch.roundNumber} · Вы можете вернуться на поле боя в любой момент.
                </p>
              </div>
              <Button size="sm" onPress={handleResumeOnlineMatch}>
                <Play aria-hidden />
                Вернуться в бой
              </Button>
            </div>
          )}

          <MultiplayerLobby
            campaignProgress={campaignProgress}
            match={onlineMatch}
            currentUserId={currentUserId}
            isAuthenticated={isAuthenticated}
            isOnlineBusy={isOnlineBusy}
            onlineError={onlineError}
            onContinueCampaign={startLocalCampaignLevel}
            onOpenCampaignMap={() => {
              setCampaignModalTab('map');
              setIsCampaignModalOpen(true);
            }}
            onOpenEncyclopedia={() => {
              setCampaignModalTab('encyclopedia');
              setIsCampaignModalOpen(true);
            }}
            onStartCoopCampaign={startOnlineCoopCampaign}
            onStartQuickMatch={startQuickMatch}
            onOnlineAction={(action) => {
              void executeOnlineAction(action);
            }}
          />
        </>
      ) : (
        hudSnapshot && (
          <>
            <BastionHud
              snapshot={hudSnapshot}
              viewerSlotIndex={viewerSlotIndex}
              viewerTeam={viewerTeam}
              biomeName={activeBiomeName}
              campaignTitle={campaignLevelSpec?.title ?? null}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((previous) => !previous)}
              onOpenLobby={handleOpenLobby}
              onOpenCampaign={() => {
                setCampaignModalTab('map');
                setIsCampaignModalOpen(true);
              }}
              onFocusFortress={handleFocusFortress}
              onResetCamera={handleResetCamera}
              onResign={
                isOnlineBattle && onlineMatch?.status === 'active'
                  ? () => setIsResignConfirmOpen(true)
                  : undefined
              }
            />

            {isResignConfirmOpen && isOnlineBattle && onlineMatch?.status === 'active' && (
              <div className={styles.briefingBanner} role="alert">
                <div className={styles.briefingContent}>
                  <h3 className={styles.briefingTitle}>Подтвердить сдачу в сетевом матче?</h3>
                  <p className={styles.briefingText}>
                    Команде соперника будет сразу засчитана победа.
                  </p>
                </div>
                <div className={styles.buildFooterActions}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => setIsResignConfirmOpen(false)}
                  >
                    Отмена
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    isDisabled={isOnlineBusy}
                    onPress={handleConfirmOnlineResign}
                  >
                    Сдаться
                  </Button>
                </div>
              </div>
            )}

            {showTimeoutClaimBanner && (
              <div className={styles.briefingBanner} role="status">
                <div className={styles.briefingContent}>
                  <h3 className={styles.briefingTitle}>
                    <Clock aria-hidden /> Время хода соперника истекло
                  </h3>
                  <p className={styles.briefingText}>
                    Вы можете дождаться хода или засчитать победу по тайм-ауту.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  isDisabled={isOnlineBusy}
                  onPress={handleClaimOnlineTimeout}
                >
                  Засчитать победу
                </Button>
              </div>
            )}

            {isBriefingVisible && campaignLevelSpec && (
              <div className={styles.briefingBanner}>
                <div className={styles.briefingContent}>
                  <h3 className={styles.briefingTitle}>
                    Уровень {campaignLevelSpec.level}: {campaignLevelSpec.title} · Новая механика:{' '}
                    {campaignLevelSpec.mechanicTitle}
                  </h3>
                  <p className={styles.briefingText}>{campaignLevelSpec.briefingText}</p>
                  <p className={styles.briefingText}>
                    <strong>Совет:</strong> {campaignLevelSpec.tacticalTip}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Скрыть брифинг уровня"
                  onPress={() => setDismissedBriefingLevel(campaignLevelSpec.level)}
                >
                  <Xmark aria-hidden />
                  Скрыть
                </Button>
              </div>
            )}

            <div className={styles.stageFrame}>
              <div ref={canvasWrapRef} className={styles.canvasWrap}>
                <canvas
                  ref={canvasRef}
                  className={styles.canvasElement}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerEnd}
                  onPointerCancel={handleCanvasPointerEnd}
                  onPointerLeave={handleCanvasPointerLeave}
                  onContextMenu={(event) => event.preventDefault()}
                />

                {statusToast && (
                  <div className={styles.statusToast} role="status">
                    {statusToast}
                  </div>
                )}

                {isMatchFinished && (
                  <div className={styles.victoryOverlay} role="dialog" aria-modal="true">
                    <div className={styles.victoryCard}>
                      <h3 className={styles.victoryTitle}>
                        {activeMatchConfig?.mode === 'hotseat_1v1'
                          ? effectiveWinnerTeam === 0
                            ? 'Победа Стражей!'
                            : 'Победа Осадников!'
                          : didLocalPlayerWin
                            ? 'Победа!'
                            : 'Поражение'}
                      </h3>

                      {campaignLevelSpec && effectiveWinnerTeam === 0 && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            gap: '0.45rem',
                          }}
                          aria-label={`Оценка уровня: ${earnedCampaignStars ?? 1} из 3 звёзд`}
                        >
                          {[1, 2, 3].map((starIndex) => {
                            const isEarned = starIndex <= (earnedCampaignStars ?? 1);
                            return isEarned ? (
                              <StarFill
                                key={starIndex}
                                width={28}
                                height={28}
                                style={{ color: 'var(--bastion-gold)' }}
                                aria-hidden
                              />
                            ) : (
                              <Star
                                key={starIndex}
                                width={28}
                                height={28}
                                style={{ color: 'var(--muted)' }}
                                aria-hidden
                              />
                            );
                          })}
                        </div>
                      )}

                      <p className={styles.victorySubtitle}>
                        {campaignLevelSpec
                          ? effectiveWinnerTeam === 0
                            ? `Уровень ${campaignLevelSpec.level} «${campaignLevelSpec.title}» пройден за ${hudSnapshot.roundNumber} р.`
                            : `Цитадель пала на раунде ${hudSnapshot.roundNumber}. Попробуйте другую тактику и укрепления.`
                          : isOnlineBattle
                            ? onlineVictorySubtitle
                            : `Осада завершена на раунде ${hudSnapshot.roundNumber}.`}
                      </p>

                      <div className={styles.victoryActions}>
                        {canAdvanceCampaignLevel && campaignLevelSpec && (
                          <Button
                            onPress={() => startLocalCampaignLevel(campaignLevelSpec.level + 1)}
                          >
                            <Play aria-hidden />
                            Следующий уровень
                          </Button>
                        )}

                        {!isOnlineBattle && (
                          <Button variant="secondary" onPress={handleReplayCurrentMatch}>
                            <ArrowRotateLeft aria-hidden />
                            Повторить
                          </Button>
                        )}

                        <Button variant="outline" onPress={handleOpenLobby}>
                          <House aria-hidden />
                          В лобби
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {hudSnapshot.phase === 'build' && localBuildPlayer && !isMatchFinished && (
                <BuildPhaseOverlay
                  isOpen
                  roundNumber={hudSnapshot.roundNumber}
                  availableGold={availableBuildGold}
                  unlockedFortifications={localBuildPlayer.unlockedFortifications}
                  toolMode={buildToolMode}
                  selectedFortificationId={selectedFortificationId}
                  pendingPlacementsCount={pendingPlacements.length}
                  allySupplyFortressId={allySupplyFortressId}
                  allyFortresses={allyBuildOptions}
                  isFourBastionsMode={activeMatchConfig?.topology === 'four_bastions'}
                  isCommitted={localBuildPlayer.buildReady || (isOnlineBattle && isOnlineBusy)}
                  onSelectToolMode={setBuildToolMode}
                  onSelectFortification={setSelectedFortificationId}
                  onToggleAllySupply={setAllySupplyFortressId}
                  onUndoPlacement={handleUndoBuildPlacement}
                  onCommitBuild={handleCommitBuild}
                />
              )}

              {hudSnapshot.phase !== 'build' && !isMatchFinished && (
                <>
                  {showSupportDroneBar ? (
                    <section className={styles.controlsDock} aria-label="Дрон поддержки">
                      <div className={styles.buildModeInfoBox}>
                        <div className={styles.buildTitleGroup}>
                          <h3 className={styles.buildTitle}>
                            <Shield aria-hidden />
                            Дрон поддержки павшего бастиона
                          </h3>
                          <p className={styles.buildInstruction}>
                            {isEliminatedSupportTurn
                              ? 'Ваш ход: почините союзную крепость или раскройте укрытия врага.'
                              : 'Ваш бастион пал. В свой ход дрон поддержки сможет починить союзника или провести разведку.'}
                          </p>
                        </div>

                        <div className={styles.buildFooterActions}>
                          <Button
                            className={styles.buildModeButton}
                            size="sm"
                            variant="primary"
                            isDisabled={
                              !isEliminatedSupportTurn ||
                              livingAllyFortressesForDrone.length === 0 ||
                              (isOnlineBattle && isOnlineBusy)
                            }
                            onPress={() => handleSupportDroneAction('repair')}
                          >
                            <Wrench aria-hidden />
                            Ремонт союзника
                          </Button>
                          <Button
                            className={styles.buildModeButton}
                            size="sm"
                            variant="secondary"
                            isDisabled={
                              !isEliminatedSupportTurn ||
                              livingEnemyFortressesForDrone.length === 0 ||
                              (isOnlineBattle && isOnlineBusy)
                            }
                            onPress={() => handleSupportDroneAction('scout')}
                          >
                            <Compass aria-hidden />
                            Разведка врага
                          </Button>
                        </div>
                      </div>
                    </section>
                  ) : (
                    controlledAimPlayer && (
                      <WeaponArsenalDrawer
                        unlockedWeapons={controlledAimPlayer.unlockedWeapons}
                        selectedWeaponId={selectedWeaponId}
                        cooldowns={controlledAimPlayer.cooldowns}
                        relicWeaponId={controlledAimPlayer.buffs.relicWeaponId}
                        angleDeg={aimAngleDeg}
                        minAngleDeg={BASTION_MIN_ANGLE_DEG}
                        maxAngleDeg={BASTION_MAX_ANGLE_DEG}
                        power={aimPowerPercent}
                        fuseSec={fuseSec}
                        turrets={turretOptions}
                        selectedTurretId={activeTurret?.id}
                        hasTargetPoint={
                          selectedWeaponSpec.requiresTargetPoint ? targetPoint !== null : true
                        }
                        canFire={isLocalTurnToAct && Boolean(activeTurret)}
                        isFiring={
                          hudSnapshot.phase === 'firing' || hudSnapshot.phase === 'settling'
                        }
                        disabledReason={fireDisabledReason}
                        onSelectWeapon={handleSelectWeapon}
                        onChangeAngle={setAimAngleDeg}
                        onChangePower={setAimPowerPercent}
                        onChangeFuseSec={setFuseSec}
                        onSwitchTurret={setSelectedTurretId}
                        onFire={handleFireShot}
                      />
                    )
                  )}
                </>
              )}
            </div>
          </>
        )
      )}

      <CampaignMapModal
        isOpen={isCampaignModalOpen}
        progress={campaignProgress}
        currentLevel={campaignLevelSpec?.level}
        initialTab={campaignModalTab}
        isOnlineAvailable={isAuthenticated}
        onClose={() => setIsCampaignModalOpen(false)}
        onSelectLevel={handleSelectCampaignModalLevel}
      />
    </section>
  );
}
