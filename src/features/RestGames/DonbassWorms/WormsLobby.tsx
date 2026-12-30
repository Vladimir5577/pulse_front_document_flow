'use client';

import { type FormEvent, useRef, useState } from 'react';
import Image from 'next/image';
import { Button } from '@heroui/react';
import {
  ArrowsRotateLeft,
  Check,
  Copy,
  Cpu,
  CrownDiamond,
  Flame,
  Globe,
  Person,
  Play,
  Plus,
  Xmark,
} from '@gravity-ui/icons';
import { Leaderboard } from '../Leaderboard';
import { IT_CHARACTER_CLASSES, getTeamPalette } from './characters';
import { DONBASS_MAPS, getDonbassMapSpec } from './maps';
import {
  DONBASS_WORMS_GAME_KEY,
  DONBASS_WORMS_TITLE,
  type BotDifficulty,
  type DonbassMapId,
  type OpenRoomSummary,
  type WormsLocalMode,
  type WormsOnlineAction,
  type WormsOnlineMatch,
  type WormsOnlineMode,
  type WormsSchemeId,
} from './types';
import { WORMS_SCHEMES, getWormsSchemeSpec } from './weapons';
import styles from './DonbassWorms.module.css';

export interface LocalWormsLaunchOptions {
  localMode: WormsLocalMode;
  mapId: DonbassMapId;
  schemeId: WormsSchemeId;
  botDifficulty: BotDifficulty;
}

export interface WormsLobbyProps {
  match: WormsOnlineMatch | null;
  openRooms: OpenRoomSummary[];
  currentUserId: number | null;
  isAuthenticated: boolean;
  isOnlineBusy: boolean;
  isLoadingRooms: boolean;
  onlineError: string | null;
  onStartLocalMatch: (options: LocalWormsLaunchOptions) => void;
  onOnlineAction: (action: WormsOnlineAction) => void;
  onRefreshRooms: () => void;
}

const ONLINE_MODES: ReadonlyArray<{ id: WormsOnlineMode; title: string; hint: string }> = [
  { id: 'pvp_1v1', title: '1 на 1 (2 игрока)', hint: 'Классическая дуэль двух отрядов' },
  { id: 'pvp_3p', title: '3 игрока (FFA)', hint: 'Три IT-команды каждый сам за себя' },
  { id: 'pvp_4p', title: '4 игрока (FFA)', hint: 'Четыре отряда на одной карте ДНР' },
  { id: 'pvp_2v2', title: '2 на 2 (Команды)', hint: 'Две союзные пары против друг друга' },
];

const LOCAL_MODES: ReadonlyArray<{ id: WormsLocalMode; title: string; hint: string }> = [
  { id: 'bot_1v1', title: '1 на 1 против ИИ', hint: 'Отряд IT-отдела против ИИ-соперника' },
  { id: 'bot_4p', title: '4 команды (Вы + 3 ИИ)', hint: 'Большая битва на карте ДНР' },
  { id: 'hotseat_2p', title: 'Hotseat 2 игрока', hint: 'Передавайте ход за одним экраном' },
  { id: 'hotseat_4p', title: 'Hotseat 4 игрока', hint: 'Четыре команды за одним экраном' },
];

const DIFFICULTIES: ReadonlyArray<{ id: BotDifficulty; label: string; hint: string }> = [
  { id: 'intern', label: 'Стажёр', hint: 'Учебная баллистика' },
  { id: 'middle', label: 'Мидл', hint: 'Уверенные выстрелы' },
  { id: 'senior', label: 'Сеньор', hint: 'Точный расчёт ветра' },
  { id: 'architect', label: 'Архитектор', hint: 'Снайпер ДСК' },
];

const ONLINE_MODE_LABELS: Record<WormsOnlineMode, string> = {
  pvp_1v1: '1×1',
  pvp_3p: '3 игрока FFA',
  pvp_4p: '4 игрока FFA',
  pvp_2v2: '2×2 Команды',
};

export function WormsLobby({
  match,
  openRooms,
  currentUserId,
  isAuthenticated,
  isOnlineBusy,
  isLoadingRooms,
  onlineError,
  onStartLocalMatch,
  onOnlineAction,
  onRefreshRooms,
}: WormsLobbyProps) {
  const [onlineMode, setOnlineMode] = useState<WormsOnlineMode>('pvp_1v1');
  const [onlineMapId, setOnlineMapId] = useState<DonbassMapId>('donetsk_city');
  const [onlineSchemeId, setOnlineSchemeId] = useState<WormsSchemeId>('classic');
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [hasCopiedCode, setHasCopiedCode] = useState(false);

  const [localMode, setLocalMode] = useState<WormsLocalMode>('bot_1v1');
  const [localMapId, setLocalMapId] = useState<DonbassMapId>('donbass_arena');
  const [localSchemeId, setLocalSchemeId] = useState<WormsSchemeId>('classic');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('middle');

  const codeInputRef = useRef<HTMLInputElement>(null);

  const isWaitingRoom = match?.status === 'waiting';
  const hasActiveMatch = match?.status === 'active';
  const isOnlineDisabled = !isAuthenticated || isOnlineBusy || hasActiveMatch;
  const isRoomHost = Boolean(
    match
      && ((currentUserId !== null && match.hostUserId === currentUserId)
        || (currentUserId === null && match.mySlot === 0)),
  );
  const hasEmptySeat = Boolean(
    match?.seats.some((seat) => !seat.isBot && seat.userId === null),
  );
  const hasBotSeat = Boolean(match?.seats.some((seat) => seat.isBot));
  const normalizedJoinCode = joinCode.toUpperCase().replace(/[^0-9A-F]/g, '');

  const submitJoinByCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isOnlineDisabled || normalizedJoinCode.length !== 8) {
      return;
    }
    onOnlineAction({ action: 'join', code: normalizedJoinCode });
  };

  const copyRoomCodeToClipboard = async () => {
    if (!match) {
      return;
    }
    try {
      await navigator.clipboard.writeText(match.code);
      setHasCopiedCode(true);
      window.setTimeout(() => setHasCopiedCode(false), 2200);
    } catch {
      codeInputRef.current?.select();
    }
  };

  return (
    <div className={styles.lobbyRoot}>
      <section className={styles.heroCard} aria-label={DONBASS_WORMS_TITLE}>
        <div className={styles.heroContent}>
          <span className={styles.heroEyebrow}>
            <CrownDiamond width={14} height={14} aria-hidden />
            ГУП ДНР «Донснабкомплект» · HD Pixel Art
          </span>
          <div>
            <h1 className={styles.heroTitle}>{DONBASS_WORMS_TITLE}</h1>
            <p className={styles.heroSubtitle}>
              Пошаговая 2D-артиллерия с разрушаемыми локациями ДНР, арсеналом из 22 видов оружия,
              оригинальным импактом и мультиплеерными комнатами до 4 игроков.
            </p>
          </div>
          <div className={styles.squadShowcase}>
            {IT_CHARACTER_CLASSES.map((cls) => (
              <span key={cls.id} className={styles.squadChip}>
                <Image
                  src={cls.spritePath}
                  alt={cls.roleTitle}
                  className={styles.squadAvatar}
                  width={28}
                  height={28}
                  unoptimized
                />
                {cls.roleTitle}
              </span>
            ))}
          </div>
        </div>
        <div className={styles.heroArtWrap} aria-hidden="true">
          <Image
            src="/games/donbass-worms/sprites/hero_banner.webp"
            alt=""
            width={640}
            height={360}
            unoptimized
            className={styles.heroArtImage}
          />
          <div className={styles.heroArtScrim} />
        </div>
      </section>

      <div className={styles.lobbyGrid}>
        <div className={styles.primaryColumn}>
          {isWaitingRoom && match && (
            <section className={`${styles.card} ${styles.cardWaiting}`} aria-label="Комната ожидания">
              <div className={styles.cardHeader}>
                <div className={styles.cardTitleRow}>
                  <Globe width={18} height={18} aria-hidden />
                  <h2 className={styles.cardTitle}>
                    Комната ожидания · {ONLINE_MODE_LABELS[match.mode]}
                  </h2>
                </div>
                <span className={styles.badgePill}>
                  {getDonbassMapSpec(match.mapId).name} · {getWormsSchemeSpec(match.schemeId).name}
                </span>
              </div>

              <div className={styles.roomCodeRow}>
                <span>Код комнаты:</span>
                <input
                  ref={codeInputRef}
                  readOnly
                  className={styles.codeInput}
                  value={match.code}
                  aria-label="Код комнаты"
                  onFocus={(event) => event.target.select()}
                />
                <Button size="sm" variant="secondary" onPress={() => void copyRoomCodeToClipboard()}>
                  {hasCopiedCode ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {hasCopiedCode ? 'Скопировано' : 'Копировать код'}
                </Button>
                <span className={styles.cardHint}>
                  {match.lobby === 'public'
                    ? 'Комната видна коллегам в списке ниже и доступна по коду.'
                    : match.lobby === 'queue'
                      ? 'Автоподбор соперников в очереди.'
                      : 'Приватная комната — вход только по коду.'}
                </span>
              </div>

              {isRoomHost && (
                <div className={styles.fieldGroup}>
                  <span className={styles.fieldLabel}>Карта и схема комнаты (можно сменить до старта)</span>
                  <div className={styles.mapGrid}>
                    {DONBASS_MAPS.map((mapSpec) => (
                      <button
                        key={mapSpec.id}
                        type="button"
                        disabled={isOnlineBusy}
                        className={`${styles.mapCard} ${match.mapId === mapSpec.id ? styles.mapCardActive : ''}`}
                        onClick={() =>
                          onOnlineAction({
                            action: 'update_room',
                            code: match.code,
                            version: match.version,
                            mapId: mapSpec.id,
                            schemeId: match.schemeId,
                          })
                        }
                      >
                        <Image src={mapSpec.backgroundPath} alt={mapSpec.name} width={320} height={180} unoptimized className={styles.mapPreview} />
                        <div className={styles.mapMeta}>
                          <span className={styles.mapName}>{mapSpec.name}</span>
                          <span className={styles.mapCity}>{mapSpec.city}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className={styles.optionGrid}>
                    {WORMS_SCHEMES.map((schemeSpec) => (
                      <button
                        key={schemeSpec.id}
                        type="button"
                        disabled={isOnlineBusy}
                        className={`${styles.optionButton} ${match.schemeId === schemeSpec.id ? styles.optionButtonActive : ''}`}
                        onClick={() =>
                          onOnlineAction({
                            action: 'update_room',
                            code: match.code,
                            version: match.version,
                            mapId: match.mapId,
                            schemeId: schemeSpec.id,
                          })
                        }
                      >
                        <span className={styles.optionTitle}>{schemeSpec.name}</span>
                        <span className={styles.optionHint}>{schemeSpec.description}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.seatGrid}>
                {match.seats.map((seat) => {
                  const palette = getTeamPalette(seat.team);
                  const isSelf = match.mySlot === seat.slotIndex;
                  const isOccupiedHuman = !seat.isBot && seat.userId !== null;
                  return (
                    <div
                      key={seat.slotIndex}
                      className={styles.seatCard}
                      style={{ borderColor: palette.borderColor }}
                    >
                      <div className={styles.seatHeader}>
                        <span style={{ color: palette.primaryColor }}>
                          {seat.teamName || palette.defaultName}
                        </span>
                        <span>Слот {seat.slotIndex + 1}</span>
                      </div>
                      <div className={styles.seatNameRow}>
                        {seat.isBot ? (
                          <>
                            <Cpu width={15} height={15} aria-hidden />
                            <span>{seat.name || 'Отряд ИИ'}</span>
                            <span className={styles.badgePill}>Бот</span>
                          </>
                        ) : isOccupiedHuman ? (
                          <>
                            <Person width={15} height={15} aria-hidden />
                            <span>{seat.name}</span>
                            {isSelf && <span className={styles.badgePill}>Вы</span>}
                          </>
                        ) : (
                          <span className={styles.cardHint}>Ожидание коллеги...</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {onlineError && (
                <div className={styles.errorBanner} role="alert">
                  {onlineError}
                </div>
              )}

              <div className={styles.actionRow}>
                {isRoomHost ? (
                  <div className={styles.buttonGroup}>
                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={isOnlineBusy || !hasEmptySeat}
                      onPress={() => onOnlineAction({ action: 'add_bot', code: match.code, version: match.version })}
                    >
                      <Plus aria-hidden />
                      Добавить бота
                    </Button>
                    {hasBotSeat && (
                      <Button
                        size="sm"
                        variant="ghost"
                        isDisabled={isOnlineBusy}
                        onPress={() => onOnlineAction({ action: 'remove_bot', code: match.code, version: match.version })}
                      >
                        Убрать бота
                      </Button>
                    )}
                    <Button
                      size="sm"
                      isDisabled={isOnlineBusy}
                      onPress={() => onOnlineAction({ action: 'start', code: match.code, version: match.version })}
                    >
                      <Play aria-hidden />
                      {hasEmptySeat ? 'Начать (добрать ботами)' : 'Начать битву'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      isDisabled={isOnlineBusy}
                      onPress={() => onOnlineAction({ action: 'cancel', code: match.code, version: match.version })}
                    >
                      <Xmark aria-hidden />
                      Закрыть комнату
                    </Button>
                  </div>
                ) : (
                  <>
                    <span className={styles.cardHint}>Ждём, пока хост запустит матч...</span>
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

          {!isWaitingRoom && (
            <section className={styles.card} aria-label="Сетевые комнаты мультиплеера">
              <div className={styles.cardHeader}>
                <div className={styles.cardTitleRow}>
                  <Globe width={18} height={18} aria-hidden />
                  <h2 className={styles.cardTitle}>Мультиплеер через комнаты</h2>
                </div>
                <Button size="sm" variant="ghost" isDisabled={isLoadingRooms || !isAuthenticated} onPress={onRefreshRooms}>
                  <ArrowsRotateLeft aria-hidden />
                  Обновить комнаты
                </Button>
              </div>

              {!isAuthenticated && (
                <div className={styles.infoBanner}>
                  Авторизуйтесь на портале, чтобы создавать сетевые комнаты и участвовать в рейтинге.
                </div>
              )}

              {onlineError && (
                <div className={styles.errorBanner} role="alert">
                  {onlineError}
                </div>
              )}

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Открытые комнаты коллег ({openRooms.length})</span>
                {openRooms.length === 0 ? (
                  <div className={styles.infoBanner}>
                    Сейчас нет открытых комнат. Создайте свою комнату ниже или введите код приглашения.
                  </div>
                ) : (
                  <div className={styles.roomsList}>
                    {openRooms.map((room) => (
                      <div key={room.code} className={styles.roomItem}>
                        <div className={styles.roomItemInfo}>
                          <span className={styles.roomItemTitle}>
                            {getDonbassMapSpec(room.mapId).name} · {ONLINE_MODE_LABELS[room.mode]} ({room.occupiedSlots}/{room.maxSlots})
                          </span>
                          <span className={styles.roomItemMeta}>
                            Хост: {room.hostName || 'Коллега'} · Схема: {getWormsSchemeSpec(room.schemeId).name} · Код: {room.code}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          isDisabled={isOnlineDisabled}
                          onPress={() => onOnlineAction({ action: 'join', code: room.code })}
                        >
                          Войти
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Формат комнаты (2–4 игрока)</span>
                <div className={styles.optionGrid}>
                  {ONLINE_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`${styles.optionButton} ${onlineMode === mode.id ? styles.optionButtonActive : ''}`}
                      onClick={() => setOnlineMode(mode.id)}
                    >
                      <span className={styles.optionTitle}>{mode.title}</span>
                      <span className={styles.optionHint}>{mode.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Локация ДНР</span>
                <div className={styles.mapGrid}>
                  {DONBASS_MAPS.map((mapSpec) => (
                    <button
                      key={mapSpec.id}
                      type="button"
                      className={`${styles.mapCard} ${onlineMapId === mapSpec.id ? styles.mapCardActive : ''}`}
                      onClick={() => setOnlineMapId(mapSpec.id)}
                    >
                      <Image src={mapSpec.backgroundPath} alt={mapSpec.name} width={320} height={180} unoptimized className={styles.mapPreview} />
                      <div className={styles.mapMeta}>
                        <span className={styles.mapName}>{mapSpec.name}</span>
                        <span className={styles.mapCity}>{mapSpec.city}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Схема арсенала</span>
                <div className={styles.optionGrid}>
                  {WORMS_SCHEMES.map((scheme) => (
                    <button
                      key={scheme.id}
                      type="button"
                      className={`${styles.optionButton} ${onlineSchemeId === scheme.id ? styles.optionButtonActive : ''}`}
                      onClick={() => setOnlineSchemeId(scheme.id)}
                    >
                      <span className={styles.optionTitle}>{scheme.name}</span>
                      <span className={styles.optionHint}>{scheme.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.actionRow}>
                <div className={styles.buttonGroup}>
                  <Button
                    isDisabled={isOnlineDisabled}
                    onPress={() =>
                      onOnlineAction({
                        action: 'create',
                        mode: onlineMode,
                        mapId: onlineMapId,
                        schemeId: onlineSchemeId,
                        isPublic: isPublicRoom,
                      })
                    }
                  >
                    <Plus aria-hidden />
                    {isPublicRoom ? 'Создать открытую комнату' : 'Создать приватную комнату'}
                  </Button>
                  <Button
                    variant="secondary"
                    isDisabled={isOnlineDisabled}
                    onPress={() =>
                      onOnlineAction({
                        action: 'queue',
                        mode: onlineMode,
                        mapId: onlineMapId,
                        schemeId: onlineSchemeId,
                      })
                    }
                  >
                    Автоподбор
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => setIsPublicRoom((prev) => !prev)}
                  >
                    {isPublicRoom ? 'Видимость: Открытая' : 'Видимость: По коду'}
                  </Button>
                </div>

                <form className={styles.joinForm} onSubmit={submitJoinByCode}>
                  <input
                    className={styles.codeInput}
                    placeholder="КОД 8 СИМВ"
                    maxLength={8}
                    value={joinCode}
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                    aria-label="Код комнаты для входа"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    isDisabled={isOnlineDisabled || normalizedJoinCode.length !== 8}
                  >
                    Войти по коду
                  </Button>
                </form>
              </div>
            </section>
          )}

          <section className={styles.card} aria-label="Быстрый бой локально и против ИИ">
            <div className={styles.cardHeader}>
              <div className={styles.cardTitleRow}>
                <Flame width={18} height={18} aria-hidden />
                <h2 className={styles.cardTitle}>Быстрая битва (против ИИ или Hotseat)</h2>
              </div>
              <p className={styles.cardHint}>Запуск сразу без ожидания комнаты</p>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Режим</span>
              <div className={styles.optionGrid}>
                {LOCAL_MODES.map((modeOption) => (
                  <button
                    key={modeOption.id}
                    type="button"
                    className={`${styles.optionButton} ${localMode === modeOption.id ? styles.optionButtonActive : ''}`}
                    onClick={() => setLocalMode(modeOption.id)}
                  >
                    <span className={styles.optionTitle}>{modeOption.title}</span>
                    <span className={styles.optionHint}>{modeOption.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Локация ДНР</span>
              <div className={styles.mapGrid}>
                {DONBASS_MAPS.map((mapSpec) => (
                  <button
                    key={mapSpec.id}
                    type="button"
                    className={`${styles.mapCard} ${localMapId === mapSpec.id ? styles.mapCardActive : ''}`}
                    onClick={() => setLocalMapId(mapSpec.id)}
                  >
                    <Image src={mapSpec.backgroundPath} alt={mapSpec.name} width={320} height={180} unoptimized className={styles.mapPreview} />
                    <div className={styles.mapMeta}>
                      <span className={styles.mapName}>{mapSpec.name}</span>
                      <span className={styles.mapCity}>{mapSpec.city}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Схема и сложность ИИ</span>
              <div className={styles.optionGrid}>
                {WORMS_SCHEMES.map((scheme) => (
                  <button
                    key={scheme.id}
                    type="button"
                    className={`${styles.optionButton} ${localSchemeId === scheme.id ? styles.optionButtonActive : ''}`}
                    onClick={() => setLocalSchemeId(scheme.id)}
                  >
                    <span className={styles.optionTitle}>{scheme.name}</span>
                    <span className={styles.optionHint}>{scheme.turnTimeSec} сек · {scheme.fightersPerTeam} бойца</span>
                  </button>
                ))}
              </div>
              {(localMode === 'bot_1v1' || localMode === 'bot_4p') && (
                <div className={styles.optionGrid}>
                  {DIFFICULTIES.map((diff) => (
                    <button
                      key={diff.id}
                      type="button"
                      className={`${styles.optionButton} ${botDifficulty === diff.id ? styles.optionButtonActive : ''}`}
                      onClick={() => setBotDifficulty(diff.id)}
                    >
                      <span className={styles.optionTitle}>{diff.label}</span>
                      <span className={styles.optionHint}>{diff.hint}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.actionRow}>
              <span className={styles.cardHint}>
                {getDonbassMapSpec(localMapId).landmark}
              </span>
              <Button
                onPress={() =>
                  onStartLocalMatch({
                    localMode,
                    mapId: localMapId,
                    schemeId: localSchemeId,
                    botDifficulty,
                  })
                }
              >
                <Play aria-hidden />
                Начать локальную битву
              </Button>
            </div>
          </section>
        </div>

        <aside className={styles.sideColumn}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Управление боем</h2>
            <ul className={styles.controlsList}>
              <li className={styles.controlItem}>
                <span>Ходьба / раскачка на патч-корде</span>
                <span className={styles.kbd}>← → / A D</span>
              </li>
              <li className={styles.controlItem}>
                <span>Прицел / смотка кабеля</span>
                <span className={styles.kbd}>↑ ↓ / Мышь</span>
              </li>
              <li className={styles.controlItem}>
                <span>Прыжок вперёд / Сальто назад</span>
                <span className={styles.kbd}>Enter / Backspace</span>
              </li>
              <li className={styles.controlItem}>
                <span>Зарядка и выстрел (или подрыв Овцы)</span>
                <span className={styles.kbd}>Удержать Пробел</span>
              </li>
              <li className={styles.controlItem}>
                <span>Открыть арсенал (22 оружия)</span>
                <span className={styles.kbd}>ПКМ / Tab</span>
              </li>
              <li className={styles.controlItem}>
                <span>Таймер гранаты (1–5 сек)</span>
                <span className={styles.kbd}>1 2 3 4 5</span>
              </li>
              <li className={styles.controlItem}>
                <span>Выбор цели (авиаудар / балка / телепорт)</span>
                <span className={styles.kbd}>ЛКМ на карте</span>
              </li>
              <li className={styles.controlItem}>
                <span>Поворот стальной балки</span>
                <span className={styles.kbd}>Q / E</span>
              </li>
              <li className={styles.controlItem}>
                <span>Обзор карты и зум</span>
                <span className={styles.kbd}>Колёсико / Зажать ЛКМ</span>
              </li>
            </ul>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Рейтинг IT-Отрядов ДСК</h2>
            <Leaderboard game={DONBASS_WORMS_GAME_KEY} />
          </section>
        </aside>
      </div>
    </div>
  );
}
