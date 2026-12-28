'use client';

import { type FormEvent, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import {
  BookOpen,
  Check,
  Compass,
  Copy,
  Cpu,
  CrownDiamond,
  Cup,
  Flame,
  Globe,
  Person,
  Persons,
  Play,
  Plus,
  Shield,
  StarFill,
  TargetDart,
  Xmark,
} from '@gravity-ui/icons';
import { Leaderboard } from '../Leaderboard';
import { BIOMES, getBiomeSpec } from './biomes';
import { CAMPAIGN_ACTS, getCampaignLevel } from './campaign';
import {
  BASTION_CAMPAIGN_LEVELS,
  BASTION_TITLE,
  type BastionCampaignProgress,
  type BastionMatchAction,
  type BastionOnlineMatch,
  type BastionOnlineSeat,
  type BattleTopology,
  type BiomeId,
  type BotDifficulty,
  type FourBastionArrangement,
  type GameMode,
  type TeamSide,
} from './types';
import styles from './BastionPanels.module.css';

export type QuickBattleFormat = 'bot_1v1' | 'hotseat_1v1' | 'coop_2v2_ai';

export type OnlineBattleMode = 'pvp_1v1' | 'pvp_2v2' | 'pve_2v2';

export interface QuickMatchOptions {
  format: QuickBattleFormat;
  mode: GameMode;
  topology: BattleTopology;
  arrangement: FourBastionArrangement;
  biomeId: BiomeId;
  botDifficulty: BotDifficulty;
  isAllyBot: boolean;
}

export interface MultiplayerLobbyProps {
  campaignProgress: BastionCampaignProgress;
  match: BastionOnlineMatch | null;
  currentUserId?: number | null;
  isAuthenticated?: boolean;
  isOnlineBusy?: boolean;
  onlineError?: string | null;
  onContinueCampaign: (level: number) => void;
  onOpenCampaignMap: () => void;
  onOpenEncyclopedia?: () => void;
  onStartCoopCampaign?: (level: number) => void;
  onStartQuickMatch: (options: QuickMatchOptions) => void;
  onOnlineAction: (action: BastionMatchAction) => void;
}

const QUICK_FORMATS: ReadonlyArray<{
  id: QuickBattleFormat;
  title: string;
  hint: string;
}> = [
  {
    id: 'bot_1v1',
    title: '1 на 1 против ИИ',
    hint: 'Дуэль двух цитаделей против компьютерного командира',
  },
  {
    id: 'hotseat_1v1',
    title: '1 на 1 на одном экране',
    hint: 'Пошаговая осада вдвоём за одним устройством',
  },
  {
    id: 'coop_2v2_ai',
    title: '2 на 2 Кооп (Вы + ИИ против 2 ИИ)',
    hint: 'Командный бой с союзным ИИ-артиллеристом',
  },
];

const ONLINE_MODES: ReadonlyArray<{
  id: OnlineBattleMode;
  title: string;
  hint: string;
}> = [
  {
    id: 'pvp_1v1',
    title: '1 на 1 (PvP)',
    hint: 'Рейтинговая или приватная дуэль двух игроков',
  },
  {
    id: 'pvp_2v2',
    title: '2 на 2 (PvP)',
    hint: 'Две команды по два игрока в общей цитадели или 4 бастионах',
  },
  {
    id: 'pve_2v2',
    title: '2 на 2 Кооп против ИИ (PvE)',
    hint: 'Два игрока объединяются против двух бастионов ИИ',
  },
];

const BOT_DIFFICULTIES: ReadonlyArray<{
  id: BotDifficulty;
  label: string;
  hint: string;
}> = [
  { id: 'squire', label: 'Оруженосец', hint: 'Учебный расчёт' },
  { id: 'cannoneer', label: 'Канонир', hint: 'Уверенный огонь' },
  { id: 'engineer', label: 'Инженер', hint: 'Тактика и ремонт' },
  { id: 'king', label: 'Король', hint: 'Точная баллистика' },
];

const ONLINE_MODE_LABELS: Record<BastionOnlineMatch['mode'], string> = {
  pvp_1v1: '1 на 1 (PvP)',
  pvp_2v2: '2 на 2 (PvP)',
  pve_2v2: '2 на 2 Кооп против ИИ (PvE)',
  campaign: 'Кооп-кампания (2 игрока)',
};

const TOPOLOGY_LABELS: Record<BattleTopology, string> = {
  two_citadels: 'Две цитадели',
  four_bastions: 'Четыре бастиона',
};

const ARRANGEMENT_LABELS: Record<FourBastionArrangement, string> = {
  echelon: 'Эшелон',
  crossfire: 'Перекрёсток',
};

function computeTotalCampaignStars(starsByLevel: Record<number, number>): number {
  let totalStars = 0;
  for (let level = 1; level <= BASTION_CAMPAIGN_LEVELS; level += 1) {
    totalStars += Math.max(0, Math.min(3, Math.floor(starsByLevel[level] ?? 0)));
  }
  return totalStars;
}

function buildBiomeSwatchGradient(biomeId: BiomeId): string {
  const biome = getBiomeSpec(biomeId);
  return `linear-gradient(90deg, ${biome.skyTopColor} 0%, ${biome.skyBottomColor} 42%, ${biome.terrainSurfaceColor} 72%, ${biome.terrainSoilColor} 100%)`;
}

function resolveWaitingRoomSeats(match: BastionOnlineMatch): BastionOnlineSeat[] {
  const expectedCount = match.mode === 'pvp_1v1' ? 2 : 4;
  if (match.seats.length >= expectedCount) {
    return match.seats;
  }
  const bySlot = new Map<number, BastionOnlineSeat>();
  for (const seat of match.seats) {
    bySlot.set(seat.slotIndex, seat);
  }
  const normalizedSeats: BastionOnlineSeat[] = [];
  for (let slotIndex = 0; slotIndex < expectedCount; slotIndex += 1) {
    const existingSeat = bySlot.get(slotIndex);
    if (existingSeat) {
      normalizedSeats.push(existingSeat);
    } else {
      const team: TeamSide = slotIndex % 2 === 0 ? 0 : 1;
      normalizedSeats.push({
        slotIndex,
        team,
        userId: null,
        name: '',
        isBot: false,
      });
    }
  }
  return normalizedSeats;
}

function TwoCitadelsDiagram() {
  return (
    <svg className={styles.topologyDiagram} viewBox="0 0 220 54" aria-hidden="true">
      <path d="M0 44 Q55 38 110 46 Q165 38 220 44 L220 54 L0 54 Z" fill="#1e293b" />
      <rect x="86" y="45" width="48" height="9" fill="#0369a1" opacity="0.65" />
      <g fill="#38bdf8" stroke="#bae6fd" strokeWidth="1">
        <rect x="18" y="20" width="48" height="24" rx="2" />
        <rect x="18" y="14" width="11" height="8" />
        <rect x="37" y="12" width="10" height="10" />
        <rect x="55" y="14" width="11" height="8" />
        <circle cx="42" cy="31" r="4" fill="#fde047" stroke="none" />
      </g>
      <g fill="#f97316" stroke="#fed7aa" strokeWidth="1">
        <rect x="154" y="20" width="48" height="24" rx="2" />
        <rect x="154" y="14" width="11" height="8" />
        <rect x="173" y="12" width="10" height="10" />
        <rect x="191" y="14" width="11" height="8" />
        <circle cx="178" cy="31" r="4" fill="#fde047" stroke="none" />
      </g>
    </svg>
  );
}

function FourBastionsDiagram({ arrangement }: { arrangement: FourBastionArrangement }) {
  const colors: [string, string, string, string] = arrangement === 'crossfire'
    ? ['#38bdf8', '#f97316', '#38bdf8', '#f97316']
    : ['#38bdf8', '#38bdf8', '#f97316', '#f97316'];
  const xPositions = [14, 62, 128, 176];

  return (
    <svg className={styles.topologyDiagram} viewBox="0 0 220 54" aria-hidden="true">
      <path d="M0 44 Q55 40 110 46 Q165 40 220 44 L220 54 L0 54 Z" fill="#1e293b" />
      {xPositions.map((xPos, index) => (
        <g key={xPos} fill={colors[index]} stroke="#f8fafc" strokeOpacity="0.6" strokeWidth="0.9">
          <rect x={xPos} y="23" width="30" height="21" rx="2" />
          <rect x={xPos} y="17" width="8" height="7" />
          <rect x={xPos + 22} y="17" width="8" height="7" />
          <circle cx={xPos + 15} cy="33" r="3" fill="#fde047" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

interface TopologySelectorProps {
  topology: BattleTopology;
  arrangement: FourBastionArrangement;
  onChangeTopology: (topology: BattleTopology) => void;
  onChangeArrangement: (arrangement: FourBastionArrangement) => void;
  groupLabel: string;
}

function TopologySelector({
  topology,
  arrangement,
  onChangeTopology,
  onChangeArrangement,
  groupLabel,
}: TopologySelectorProps) {
  return (
    <div className={styles.fieldGroup}>
      <span className={styles.fieldLabel}>{groupLabel}</span>
      <div className={styles.topologyGrid} role="group" aria-label={groupLabel}>
        <button
          type="button"
          className={`${styles.topologyCard} ${topology === 'two_citadels' ? styles.topologyCardActive : ''}`}
          aria-pressed={topology === 'two_citadels'}
          onClick={() => onChangeTopology('two_citadels')}
        >
          <TwoCitadelsDiagram />
          <span className={styles.topologyCardTitle}>Две цитадели</span>
          <span className={styles.topologyCardSubtitle}>
            2 крепости, общий замок: союзники делят казну, стены и два орудия на одной крепости
          </span>
        </button>

        <button
          type="button"
          className={`${styles.topologyCard} ${topology === 'four_bastions' ? styles.topologyCardActive : ''}`}
          aria-pressed={topology === 'four_bastions'}
          onClick={() => onChangeTopology('four_bastions')}
        >
          <FourBastionsDiagram arrangement={arrangement} />
          <span className={styles.topologyCardTitle}>Четыре бастиона</span>
          <span className={styles.topologyCardSubtitle}>
            4 крепости: у каждого участника собственный замок, король и сектор обстрела
          </span>
        </button>
      </div>

      {topology === 'four_bastions' && (
        <div className={styles.arrangementRow} role="group" aria-label="Расстановка четырёх бастионов">
          <button
            type="button"
            className={`${styles.formatCard} ${arrangement === 'echelon' ? styles.formatCardActive : ''}`}
            aria-pressed={arrangement === 'echelon'}
            onClick={() => onChangeArrangement('echelon')}
          >
            <span className={styles.formatTitle}>Эшелон</span>
            <span className={styles.formatHint}>Два бастиона Стражей слева против двух Осадников справа</span>
          </button>
          <button
            type="button"
            className={`${styles.formatCard} ${arrangement === 'crossfire' ? styles.formatCardActive : ''}`}
            aria-pressed={arrangement === 'crossfire'}
            onClick={() => onChangeArrangement('crossfire')}
          >
            <span className={styles.formatTitle}>Перекрёсток</span>
            <span className={styles.formatHint}>Бастионы команд чередуются по карте для перекрёстного огня</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface BiomeSelectorProps {
  selectedBiomeId: BiomeId;
  onSelectBiome: (biomeId: BiomeId) => void;
  label: string;
}

function BiomeSelector({ selectedBiomeId, onSelectBiome, label }: BiomeSelectorProps) {
  return (
    <div className={styles.fieldGroup}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.biomeGrid} role="group" aria-label={label}>
        {BIOMES.map((biome) => {
          const isSelected = biome.id === selectedBiomeId;
          return (
            <button
              key={biome.id}
              type="button"
              className={`${styles.biomeChip} ${isSelected ? styles.biomeChipActive : ''}`}
              aria-pressed={isSelected}
              onClick={() => onSelectBiome(biome.id)}
            >
              <span
                className={styles.biomeSwatchBar}
                style={{ background: buildBiomeSwatchGradient(biome.id) }}
                aria-hidden="true"
              />
              <span className={styles.biomeChipName}>{biome.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MultiplayerLobby({
  campaignProgress,
  match,
  currentUserId = null,
  isAuthenticated = true,
  isOnlineBusy = false,
  onlineError = null,
  onContinueCampaign,
  onOpenCampaignMap,
  onOpenEncyclopedia,
  onStartCoopCampaign,
  onStartQuickMatch,
  onOnlineAction,
}: MultiplayerLobbyProps) {
  const [quickFormat, setQuickFormat] = useState<QuickBattleFormat>('bot_1v1');
  const [quickTopology, setQuickTopology] = useState<BattleTopology>('two_citadels');
  const [quickArrangement, setQuickArrangement] = useState<FourBastionArrangement>('echelon');
  const [quickBiomeId, setQuickBiomeId] = useState<BiomeId>('emerald_cliffs');
  const [quickDifficulty, setQuickDifficulty] = useState<BotDifficulty>('cannoneer');

  const [onlineMode, setOnlineMode] = useState<OnlineBattleMode>('pvp_1v1');
  const [onlineTopology, setOnlineTopology] = useState<BattleTopology>('two_citadels');
  const [onlineArrangement, setOnlineArrangement] = useState<FourBastionArrangement>('echelon');
  const [onlineBiomeId, setOnlineBiomeId] = useState<BiomeId>('emerald_cliffs');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [hasCopiedCode, setHasCopiedCode] = useState(false);
  const [copyFallbackHint, setCopyFallbackHint] = useState('');
  const roomCodeInputRef = useRef<HTMLInputElement>(null);

  const clampedCompleted = Math.max(0, Math.min(BASTION_CAMPAIGN_LEVELS, campaignProgress.completed));
  const nextCampaignLevel = Math.min(BASTION_CAMPAIGN_LEVELS, clampedCompleted + 1);
  const nextLevelSpec = useMemo(() => getCampaignLevel(nextCampaignLevel), [nextCampaignLevel]);
  const nextActSpec = CAMPAIGN_ACTS[nextLevelSpec.actNumber - 1] ?? CAMPAIGN_ACTS[0];
  const totalStars = useMemo(
    () => computeTotalCampaignStars(campaignProgress.stars),
    [campaignProgress.stars],
  );
  const campaignProgressPercent = Math.round((clampedCompleted / BASTION_CAMPAIGN_LEVELS) * 100);

  const isWaitingRoom = match?.status === 'waiting';
  const isQueueWaitingRoom = isWaitingRoom && match?.lobby === 'queue';
  const hasActiveOnlineMatch = match?.status === 'active';
  const waitingSeats = useMemo(
    () => (match && isWaitingRoom ? resolveWaitingRoomSeats(match) : []),
    [isWaitingRoom, match],
  );
  const hasEmptySeat = waitingSeats.some(
    (seat) => !seat.isBot && seat.userId === null && seat.name.trim().length === 0,
  );
  const isRoomHost = Boolean(
    match && (
      (currentUserId !== null && match.hostUserId === currentUserId)
      || (currentUserId === null && match.mySlot === 0)
    ),
  );

  const normalizedJoinCode = joinCodeInput.toUpperCase().replace(/[^0-9A-F]/g, '');
  const isOnlineDisabled = !isAuthenticated || isOnlineBusy || hasActiveOnlineMatch;
  const effectiveOnlineTopology: BattleTopology = onlineMode === 'pvp_1v1' ? 'two_citadels' : onlineTopology;
  const effectiveQuickTopology: BattleTopology = quickFormat === 'coop_2v2_ai' ? quickTopology : 'two_citadels';

  const handleLaunchCoopCampaign = () => {
    if (onStartCoopCampaign) {
      onStartCoopCampaign(nextCampaignLevel);
      return;
    }
    onOnlineAction({
      action: 'create',
      mode: 'campaign',
      topology: nextLevelSpec.topology,
      arrangement: nextLevelSpec.arrangement,
      biomeId: nextLevelSpec.biomeId,
      campaignLevel: nextCampaignLevel,
    });
  };

  const handleStartQuickBattle = () => {
    const modeByFormat: Record<QuickBattleFormat, GameMode> = {
      bot_1v1: 'bot_1v1',
      hotseat_1v1: 'hotseat_1v1',
      coop_2v2_ai: 'pve_2v2',
    };
    onStartQuickMatch({
      format: quickFormat,
      mode: modeByFormat[quickFormat],
      topology: effectiveQuickTopology,
      arrangement: effectiveQuickTopology === 'four_bastions' ? quickArrangement : 'echelon',
      biomeId: quickBiomeId,
      botDifficulty: quickDifficulty,
      isAllyBot: quickFormat === 'coop_2v2_ai',
    });
  };

  const handleOnlineCreateOrQueue = (actionType: 'queue' | 'create') => {
    onOnlineAction({
      action: actionType,
      mode: onlineMode,
      topology: effectiveOnlineTopology,
      arrangement: effectiveOnlineTopology === 'four_bastions' ? onlineArrangement : 'echelon',
      biomeId: onlineBiomeId,
    });
  };

  const handleJoinRoomSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isOnlineDisabled || normalizedJoinCode.length !== 8) {
      return;
    }
    onOnlineAction({ action: 'join', code: normalizedJoinCode });
  };

  const handleCopyRoomCode = async () => {
    if (!match) {
      return;
    }
    setCopyFallbackHint('');
    try {
      await navigator.clipboard.writeText(match.code);
      setHasCopiedCode(true);
      window.setTimeout(() => setHasCopiedCode(false), 2400);
    } catch {
      roomCodeInputRef.current?.focus();
      roomCodeInputRef.current?.select();
      setCopyFallbackHint('Выделите и скопируйте код вручную.');
    }
  };

  const selectedQuickBiome = getBiomeSpec(quickBiomeId);
  const selectedQuickDifficultyLabel = BOT_DIFFICULTIES.find(
    (entry) => entry.id === quickDifficulty,
  )?.label ?? 'Канонир';

  return (
    <div className={styles.lobbyRoot}>
      <section className={styles.campaignHeroCard} aria-label="Кампания на 100 уровней">
        <div className={styles.campaignHeroTop}>
          <div className={styles.brandBlock}>
            <span className={styles.brandEyebrow}>
              <CrownDiamond width={14} height={14} aria-hidden />
              Артиллерийская осада крепостей
            </span>
            <h1 className={styles.brandTitle}>{BASTION_TITLE}</h1>
            <p className={styles.brandSubtitle}>
              10 актов, 100 уникальных механик, разрушаемые замки, быстрые дуэли 1 на 1 и сетевые сражения 2 на 2.
            </p>
          </div>
          <div className={styles.campaignProgressStats}>
            <span className={styles.metricPill}>
              Кампания: {clampedCompleted} / {BASTION_CAMPAIGN_LEVELS}
            </span>
            <span className={`${styles.metricPill} ${styles.metricPillGold}`}>
              <StarFill width={14} height={14} aria-hidden />
              {totalStars} / {BASTION_CAMPAIGN_LEVELS * 3}
            </span>
          </div>
        </div>

        <div className={styles.campaignMissionStrip}>
          <div className={styles.missionInfo}>
            <div className={styles.missionMetaRow}>
              <span className={styles.levelNumberBadge}>Уровень {nextLevelSpec.level}</span>
              <span className={styles.actProgressMeta}>
                Акт {nextActSpec.actNumber}: {nextActSpec.title}
              </span>
              <span
                className={styles.actSwatch}
                style={{ background: buildBiomeSwatchGradient(nextLevelSpec.biomeId) }}
                aria-hidden="true"
              />
              <span className={styles.mechanicBadge}>
                Механика: {nextLevelSpec.mechanicTitle}
              </span>
            </div>
            <h2 className={styles.missionTitle}>{nextLevelSpec.title}</h2>
            <p className={styles.missionBriefing}>{nextLevelSpec.briefingText}</p>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="Прогресс кампании"
              aria-valuenow={clampedCompleted}
              aria-valuemin={0}
              aria-valuemax={BASTION_CAMPAIGN_LEVELS}
            >
              <div className={styles.progressFill} style={{ width: `${campaignProgressPercent}%` }} />
            </div>
          </div>

          <div className={styles.campaignActions}>
            <Button onPress={() => onContinueCampaign(nextCampaignLevel)}>
              <Play aria-hidden />
              {clampedCompleted === 0
                ? 'Начать кампанию (ур. 1)'
                : clampedCompleted >= BASTION_CAMPAIGN_LEVELS
                  ? 'Сыграть ур. 100'
                  : `Продолжить: ур. ${nextCampaignLevel}`}
            </Button>
            <Button variant="secondary" onPress={onOpenCampaignMap}>
              <Compass aria-hidden />
              Карта кампании (100)
            </Button>
            <Button
              variant="secondary"
              isDisabled={isOnlineDisabled}
              onPress={handleLaunchCoopCampaign}
            >
              <Persons aria-hidden />
              Кооп-кампания (2 игрока)
            </Button>
            {onOpenEncyclopedia && (
              <Button variant="ghost" onPress={onOpenEncyclopedia}>
                <BookOpen aria-hidden />
                Энциклопедия (100)
              </Button>
            )}
          </div>
        </div>
      </section>

      <div className={styles.lobbyMainGrid}>
        <div className={styles.lobbyPrimaryColumn}>
          {isWaitingRoom && match && (
            <section
              className={`${styles.sectionCard} ${styles.sectionCardWaiting}`}
              aria-label="Комната ожидания онлайн-матча"
            >
              <div className={styles.sectionHeader}>
                <div className={styles.sectionTitleGroup}>
                  <Globe className={styles.sectionIcon} width={18} height={18} aria-hidden />
                  <h2 className={styles.sectionTitle}>
                    {isQueueWaitingRoom ? 'Поиск соперников в очереди' : 'Комната ожидания'}
                  </h2>
                </div>
                <div className={styles.waitingMetaStrip}>
                  <span className={styles.levelNumberBadge}>
                    {ONLINE_MODE_LABELS[match.mode]}
                    {match.campaignLevel !== null ? ` · Ур. ${match.campaignLevel}` : ''}
                  </span>
                  <span className={styles.metricPill}>
                    {TOPOLOGY_LABELS[match.topology]}
                    {match.topology === 'four_bastions' ? ` · ${ARRANGEMENT_LABELS[match.arrangement]}` : ''}
                  </span>
                  <span className={styles.metricPill}>
                    {getBiomeSpec(match.biomeId).name}
                  </span>
                </div>
              </div>

              {isQueueWaitingRoom ? (
                <div className={styles.infoBanner}>
                  Идёт автоматический подбор игроков в очереди. Вы можете дождаться соперников или запустить бой с ботами без изменения рейтинга.
                </div>
              ) : (
                <div className={styles.roomCodeRow}>
                  <span className={styles.roomCodeLabel}>Код комнаты:</span>
                  <input
                    ref={roomCodeInputRef}
                    readOnly
                    aria-label="Код комнаты для приглашения"
                    className={styles.codeInput}
                    value={match.code}
                    onFocus={(event) => event.target.select()}
                  />
                  <Button size="sm" variant="secondary" onPress={() => void handleCopyRoomCode()}>
                    {hasCopiedCode ? <Check aria-hidden /> : <Copy aria-hidden />}
                    {hasCopiedCode ? 'Код скопирован' : 'Копировать код'}
                  </Button>
                  {copyFallbackHint && <span className={styles.summaryHint}>{copyFallbackHint}</span>}
                </div>
              )}

              <div className={styles.seatGrid}>
                {waitingSeats.map((seat) => {
                  const isGuardian = seat.team === 0;
                  const isOccupiedHuman = !seat.isBot && (seat.userId !== null || seat.name.trim().length > 0);
                  const isSelf = match.mySlot === seat.slotIndex;
                  const isSeatHost = !seat.isBot && seat.userId !== null && seat.userId === match.hostUserId;

                  return (
                    <div
                      key={seat.slotIndex}
                      className={`${styles.seatCard} ${isGuardian ? styles.seatCardGuardians : styles.seatCardSiegers}`}
                    >
                      <div className={styles.seatTopRow}>
                        <span className={isGuardian ? styles.teamBadgeGuardians : styles.teamBadgeSiegers}>
                          {isGuardian ? 'Стражи' : 'Осадники'}
                        </span>
                        <span className={styles.seatSlotIndex}>Позиция {seat.slotIndex + 1}</span>
                      </div>

                      {seat.isBot ? (
                        <div className={styles.seatOccupantRow}>
                          <Cpu width={15} height={15} aria-hidden />
                          <span>{seat.name || 'Командир ИИ'}</span>
                          <span className={styles.botSeatBadge}>ИИ-бот</span>
                        </div>
                      ) : isOccupiedHuman ? (
                        <div className={styles.seatOccupantRow}>
                          <Person width={15} height={15} aria-hidden />
                          <span>{seat.name || `Игрок ${seat.slotIndex + 1}`}</span>
                          {isSelf && <span className={styles.selfSeatBadge}>Вы</span>}
                          {isSeatHost && <span className={styles.hostSeatBadge}>Хост</span>}
                        </div>
                      ) : (
                        <div className={styles.seatEmptyText}>
                          <span className={styles.waitingPulseDot} aria-hidden="true" />
                          Ожидание игрока...
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {onlineError && (
                <div className={styles.errorBanner} role="alert">
                  {onlineError}
                </div>
              )}

              <div className={styles.actionFooter}>
                {isRoomHost ? (
                  <div className={styles.onlineActionsRow}>
                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={isOnlineBusy || !hasEmptySeat}
                      onPress={() => onOnlineAction({ action: 'add_bot', code: match.code, version: match.version })}
                    >
                      <Plus aria-hidden />
                      Добавить бота
                    </Button>
                    <Button
                      size="sm"
                      isDisabled={isOnlineBusy}
                      onPress={() => onOnlineAction({ action: 'start', code: match.code, version: match.version })}
                    >
                      <Play aria-hidden />
                      {hasEmptySeat ? 'Начать с ботами' : 'Начать матч'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      isDisabled={isOnlineBusy}
                      onPress={() => onOnlineAction({ action: 'cancel', code: match.code, version: match.version })}
                    >
                      <Xmark aria-hidden />
                      Отменить комнату
                    </Button>
                  </div>
                ) : (
                  <>
                    <span className={styles.summaryHint}>
                      Ожидание запуска матча от создателя комнаты…
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      isDisabled={isOnlineBusy}
                      onPress={() => onOnlineAction({ action: 'cancel', code: match.code, version: match.version })}
                    >
                      Покинуть комнату
                    </Button>
                  </>
                )}
              </div>
            </section>
          )}

          <section className={styles.sectionCard} aria-label="Быстрый бой">
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitleGroup}>
                <Flame className={styles.sectionIcon} width={18} height={18} aria-hidden />
                <h2 className={styles.sectionTitle}>Быстрый бой (локально и против ИИ)</h2>
              </div>
              <p className={styles.sectionDescription}>
                Весь арсенал из 36 орудий и 20 укреплений открыт сразу
              </p>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Формат сражения</span>
              <div className={styles.formatGrid} role="group" aria-label="Формат быстрого боя">
                {QUICK_FORMATS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.formatCard} ${quickFormat === item.id ? styles.formatCardActive : ''}`}
                    aria-pressed={quickFormat === item.id}
                    onClick={() => setQuickFormat(item.id)}
                  >
                    <span className={styles.formatTitle}>{item.title}</span>
                    <span className={styles.formatHint}>{item.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {quickFormat === 'coop_2v2_ai' && (
              <TopologySelector
                topology={quickTopology}
                arrangement={quickArrangement}
                onChangeTopology={setQuickTopology}
                onChangeArrangement={setQuickArrangement}
                groupLabel="Топология поля 2 на 2"
              />
            )}

            <BiomeSelector
              selectedBiomeId={quickBiomeId}
              onSelectBiome={setQuickBiomeId}
              label="Биом арены (10 локаций)"
            />

            {quickFormat !== 'hotseat_1v1' ? (
              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Сложность ИИ</span>
                <div className={styles.difficultyRow} role="group" aria-label="Сложность ботов">
                  {BOT_DIFFICULTIES.map((difficulty) => (
                    <button
                      key={difficulty.id}
                      type="button"
                      className={`${styles.difficultyButton} ${quickDifficulty === difficulty.id ? styles.difficultyButtonActive : ''}`}
                      aria-pressed={quickDifficulty === difficulty.id}
                      onClick={() => setQuickDifficulty(difficulty.id)}
                    >
                      <span className={styles.difficultyName}>{difficulty.label}</span>
                      <span className={styles.difficultyHint}>{difficulty.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className={styles.infoBanner}>
                Режим на одном экране: игроки «Стражи» и «Осадники» передают ход по очереди за одним устройством.
              </div>
            )}

            <div className={styles.actionFooter}>
              <span className={styles.summaryHint}>
                {selectedQuickBiome.name}
                {quickFormat === 'coop_2v2_ai'
                  ? ` · ${TOPOLOGY_LABELS[effectiveQuickTopology]}${effectiveQuickTopology === 'four_bastions' ? ` (${ARRANGEMENT_LABELS[quickArrangement]})` : ''}`
                  : ' · Две цитадели'}
                {quickFormat !== 'hotseat_1v1' ? ` · ИИ: ${selectedQuickDifficultyLabel}` : ''}
              </span>
              <Button onPress={handleStartQuickBattle}>
                <TargetDart aria-hidden />
                Начать быстрый бой
              </Button>
            </div>
          </section>

          {!isWaitingRoom && (
            <section className={styles.sectionCard} aria-label="Онлайн-матч по сети">
              <div className={styles.sectionHeader}>
                <div className={styles.sectionTitleGroup}>
                  <Globe className={styles.sectionIcon} width={18} height={18} aria-hidden />
                  <h2 className={styles.sectionTitle}>Онлайн-матч по сети</h2>
                </div>
                <p className={styles.sectionDescription}>
                  Очередь подбора или приватная комната по коду с коллегами
                </p>
              </div>

              {!isAuthenticated && (
                <div className={styles.infoBanner}>
                  Авторизуйтесь на портале, чтобы искать онлайн-матчи и создавать сетевые комнаты.
                </div>
              )}

              {isAuthenticated && hasActiveOnlineMatch && (
                <div className={styles.infoBanner}>
                  Завершите текущий активный сетевой матч или вернитесь в бой по кнопке выше, прежде чем начинать новый.
                </div>
              )}

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Сетевой режим</span>
                <div className={styles.formatGrid} role="group" aria-label="Сетевой режим">
                  {ONLINE_MODES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.formatCard} ${onlineMode === item.id ? styles.formatCardActive : ''}`}
                      aria-pressed={onlineMode === item.id}
                      onClick={() => setOnlineMode(item.id)}
                    >
                      <span className={styles.formatTitle}>{item.title}</span>
                      <span className={styles.formatHint}>{item.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {onlineMode !== 'pvp_1v1' ? (
                <TopologySelector
                  topology={onlineTopology}
                  arrangement={onlineArrangement}
                  onChangeTopology={setOnlineTopology}
                  onChangeArrangement={setOnlineArrangement}
                  groupLabel="Топология сетевого матча 2 на 2"
                />
              ) : (
                <div className={styles.infoBanner}>
                  В сетевой дуэли 1 на 1 сражаются две полноценные цитадели на выбранном биоме.
                </div>
              )}

              <BiomeSelector
                selectedBiomeId={onlineBiomeId}
                onSelectBiome={setOnlineBiomeId}
                label="Биом сетевого боя"
              />

              {onlineError && (
                <div className={styles.errorBanner} role="alert">
                  {onlineError}
                </div>
              )}

              <div className={styles.onlineActionsRow}>
                <Button
                  isDisabled={isOnlineDisabled}
                  onPress={() => handleOnlineCreateOrQueue('queue')}
                >
                  <Shield aria-hidden />
                  Найти матч (очередь)
                </Button>
                <Button
                  variant="secondary"
                  isDisabled={isOnlineDisabled}
                  onPress={() => handleOnlineCreateOrQueue('create')}
                >
                  <Plus aria-hidden />
                  Создать приватную комнату
                </Button>
              </div>

              <form className={styles.joinRoomForm} onSubmit={handleJoinRoomSubmit}>
                <input
                  type="text"
                  className={styles.codeInput}
                  aria-label="Код приватной комнаты"
                  placeholder="Код (8 символов)"
                  autoComplete="off"
                  maxLength={8}
                  value={joinCodeInput}
                  onChange={(event) => setJoinCodeInput(event.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''))}
                />
                <Button
                  type="submit"
                  variant="secondary"
                  isDisabled={isOnlineDisabled || normalizedJoinCode.length !== 8}
                >
                  Войти по коду
                </Button>
              </form>
            </section>
          )}
        </div>

        <div className={styles.leaderboardColumn}>
          <section
            className={styles.leaderboardCard}
            aria-label="Рейтинг «ГУП ДНР Бастион»"
          >
            <div className={styles.leaderboardHeadingRow}>
              <Cup className={styles.sectionIcon} width={18} height={18} aria-hidden />
              <span>Рейтинг «{BASTION_TITLE}»</span>
            </div>
            <Leaderboard game="bastion" />
            <p className={styles.leaderboardNote}>
              Рейтинг Elo (база 1200) рассчитывается сервером по итогам сетевых матчей 1×1 и 2×2 из очереди подбора.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
