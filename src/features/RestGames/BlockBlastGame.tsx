'use client';

import { type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { ArrowRotateLeft, Flame, Rocket } from '@gravity-ui/icons';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from './Leaderboard';
import { useCampaignProgress } from './useCampaignProgress';
import {
  BOARD_SIZE, LINES_PER_LEVEL, blastLevel, firstPlacement, pieceFits, placeBlock, startBlockBlast,
  type BlastPiece, type BlastState,
} from './blockBlast';
import {
  CAMPAIGN_LEVELS, applyCampaignBonus, bonusCells, placeCampaign, startCampaign,
  type BlastBonus, type CampaignState,
} from './blockBlastCampaign';
import shared from './RestGames.module.css';
import styles from './BlockBlastGame.module.css';

type Anchor = { column: number; row: number };
type Drag = {
  slot: number;
  anchor: Anchor | null;
  left: number;
  top: number;
  tile: number;
  gap: number;
};
type Save = 'pending' | 'saved' | 'record' | 'error' | null;
type RoundState = BlastState | CampaignState;
const bonuses = [
  { id: 'bomb', count: 'bombs', title: 'Бомба', label: 'Бомба, взрыв 3 на 3', icon: Flame },
  { id: 'rocket', count: 'rockets', title: 'Ракета', label: 'Ракета, очистка ряда', icon: Rocket },
] as const;

const showcase = [
  null, null, 'mint', null, null, null, null, null,
  null, 'mint', 'mint', null, null, 'violet', 'violet', null,
  null, null, null, null, null, 'violet', 'violet', null,
  'blue', null, null, null, null, null, null, null,
  'blue', null, null, null, null, null, null, 'gold',
  'blue', null, null, null, null, null, null, 'gold',
  null, null, 'lime', 'lime', 'lime', null, null, 'gold',
  null, null, 'lime', 'lime', 'lime', null, null, null,
];
const showcasePieces = startBlockBlast(1).pieces;

const coordinates = (index: number): Anchor => ({ column: index % BOARD_SIZE, row: Math.floor(index / BOARD_SIZE) });
const format = (score: number) => score.toLocaleString('ru-RU');

function Piece({ piece, drag }: { piece: BlastPiece; drag?: Drag }) {
  return (
    <span aria-hidden="true" className={drag ? styles.flyingPiece : styles.piece} style={{
      '--columns': piece.width,
      '--rows': piece.height,
      ...(drag && { left: drag.left, top: drag.top, '--tile': `${drag.tile}px`, '--gap': `${drag.gap}px` }),
    } as CSSProperties}>
      {piece.cells.map(([x, y]) => (
        <i key={`${x}:${y}`} data-color={piece.color} style={{ gridColumn: x + 1, gridRow: y + 1 }} />
      ))}
    </span>
  );
}

function dragPosition(event: PointerEvent, slot: number, piece: BlastPiece, board: HTMLDivElement): Drag {
  const rect = board.getBoundingClientRect();
  const tile = board.firstElementChild!.getBoundingClientRect().width;
  const pitch = (rect.width - tile) / (BOARD_SIZE - 1);
  const gap = pitch - tile;
  const touchLift = event.pointerType === 'touch' ? (piece.height * 0.5 + 1) * pitch : 0;
  const left = event.clientX - (pitch * piece.width - gap) / 2;
  const top = event.clientY - (pitch * piece.height - gap) / 2 - touchLift;
  const centerX = event.clientX;
  const centerY = top + (pitch * piece.height - gap) / 2;
  const overBoard = centerX >= rect.left - tile / 2 && centerX <= rect.right + tile / 2
    && centerY >= rect.top - tile / 2 && centerY <= rect.bottom + tile / 2;

  return {
    slot, left, top, tile, gap,
    anchor: overBoard ? {
      column: Math.max(0, Math.min(BOARD_SIZE - piece.width, Math.round((left - rect.left) / pitch))),
      row: Math.max(0, Math.min(BOARD_SIZE - piece.height, Math.round((top - rect.top) / pitch))),
    } : null,
  };
}

function BlockBlastRound({ storageKey, accountId, visible }: { storageKey?: string; accountId?: number; visible?: boolean }) {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(state => Boolean(state.auth.accessToken));
  const [state, setState] = useState<RoundState | null>(null);
  const { completed, status: progressStatus, sync } = useCampaignProgress(storageKey, accountId, visible);
  const unlocked = Math.min(CAMPAIGN_LEVELS, completed + 1);
  const [chosenLevel, setLevelChoice] = useState<number | null>(null);
  const levelChoice = chosenLevel ?? unlocked;
  const loadingProgress = progressStatus === 'loading';
  const [bonus, setBonus] = useState<BlastBonus | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [target, setTarget] = useState<Anchor | null>(null);
  const [focused, setFocused] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [save, setSave] = useState<Save>(null);
  const board = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const dragListeners = useRef<AbortController | null>(null);
  const dragged = useRef(false);
  const active = state !== null && !state.over;
  const campaign = state && 'level' in state ? state : null;
  const isCampaign = storageKey !== undefined;
  const prepared = useMemo(() => isCampaign ? startCampaign(levelChoice) : null, [isCampaign, levelChoice]);
  const level = blastLevel(state?.lines ?? 0);
  const progress = (state?.lines ?? 0) % LINES_PER_LEVEL;
  const slot = drag?.slot ?? selected;
  const piece = state && slot !== null ? state.pieces[slot] : null;
  const anchor = drag ? drag.anchor : target;
  const blastPreview = bonus && campaign && target ? bonusCells(campaign, bonus, target.column, target.row) : [];
  const valid = !!(state && piece && anchor && pieceFits(state.board, piece, anchor.column, anchor.row));
  const preview = new Set(piece && anchor ? piece.cells
    .map(([x, y]) => [anchor.column + x, anchor.row + y])
    .filter(([x, y]) => x < BOARD_SIZE && y < BOARD_SIZE)
    .map(([x, y]) => y * BOARD_SIZE + x) : []);

  useEffect(() => () => dragListeners.current?.abort(), []);

  function focusCell(index: number) {
    setFocused(index);
    (board.current?.children[index] as HTMLButtonElement | undefined)?.focus();
  }

  function focusTray(index: number) {
    requestAnimationFrame(() => (tray.current?.children[index] as HTMLButtonElement | undefined)?.focus());
  }

  function start(chosen = levelChoice) {
    if (save === 'pending' || loadingProgress) return;
    dragListeners.current?.abort();
    dragListeners.current = null;
    setDrag(null);
    const next = prepared ? (chosen === levelChoice ? prepared : startCampaign(chosen))
      : startBlockBlast(crypto.getRandomValues(new Uint32Array(1))[0]);
    setLevelChoice(chosen);
    setState(next);
    setSelected(null);
    setTarget(null);
    setBonus(null);
    setFocused(0);
    setSave(null);
    focusTray(next.pieces.findIndex(piece => piece && firstPlacement(next.board, piece) !== -1));
  }

  async function submit(score: number) {
    if (!isAuthenticated || score <= 0) {
      setSave(null);
      return;
    }
    setSave('pending');
    try {
      const result = await dispatch(requestLeaderboard({ game: 'block-blast', score })).unwrap();
      setSave(result.newRecord ? 'record' : 'saved');
    } catch {
      setSave('error');
    }
  }

  function commit(next: RoundState, keyboard: boolean) {
    if (next === state) return;
    setState(next);
    setSelected(null);
    setBonus(null);
    setTarget(null);
    if (next.over) {
      if ('level' in next) {
        if (next.won) void sync(next.level);
      } else {
        void submit(next.score);
      }
      requestAnimationFrame(() => play.current?.focus());
    } else if (keyboard) {
      focusTray(next.pieces.findIndex(piece => piece && firstPlacement(next.board, piece) !== -1));
    }
  }

  function place(slot: number, anchor: Anchor, keyboard = false) {
    if (!state) return;
    commit(campaign ? placeCampaign(campaign, slot, anchor.column, anchor.row)
      : placeBlock(state, slot, anchor.column, anchor.row), keyboard);
  }

  function activateCell(cell: Anchor, keyboard: boolean) {
    if (dragListeners.current) return;
    if (bonus && campaign) {
      commit(applyCampaignBonus(campaign, bonus, cell.column, cell.row), keyboard);
    } else if (selected !== null) {
      place(selected, cell, keyboard);
    }
  }

  function chooseBonus(next: BlastBonus, keyboard: boolean) {
    if (!campaign || dragListeners.current) return;
    setSelected(null);
    setTarget(null);
    setBonus(bonus === next ? null : next);
    if (keyboard && bonus !== next) {
      const index = campaign.board.findIndex(Boolean);
      if (index >= 0) {
        focusCell(index);
        setTarget(coordinates(index));
      }
    }
  }

  function select(slot: number, keyboard: boolean) {
    if (dragListeners.current || !active || !state.pieces[slot]) return;
    const piece = state.pieces[slot];
    const next = selected === slot && !keyboard ? null : slot;
    setSelected(next);
    setBonus(null);
    setTarget(null);
    if (keyboard) {
      const index = firstPlacement(state.board, piece);
      focusCell(index === -1 ? focused : index);
      setTarget(coordinates(index === -1 ? focused : index));
    }
  }

  function cancelSelection(restoreFocus: boolean) {
    if (selected === null && !bonus && !dragListeners.current) return false;
    dragListeners.current?.abort();
    dragListeners.current = null;
    setDrag(null);
    setSelected(null);
    setBonus(null);
    setTarget(null);
    if (restoreFocus) {
      if (selected !== null) focusTray(selected);
      else if (bonus) board.current?.closest('[data-blast-controls]')?.querySelector<HTMLButtonElement>(
        `[data-blast-bonus="${bonus}"]`,
      )?.focus();
    }
    return true;
  }

  function onConsoleKey(event: KeyboardEvent<HTMLElement>) {
    if (!active || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape' && cancelSelection(true)) {
      event.preventDefault();
    } else if (/^[1-3]$/.test(event.key)) {
      event.preventDefault();
      if (!event.repeat) select(Number(event.key) - 1, true);
    }
  }

  function onFieldKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const { column, row } = coordinates(index);
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) activateCell({ column, row }, true);
      return;
    }
    const moves: Record<string, number> = {
      ArrowLeft: column > 0 ? index - 1 : index,
      ArrowRight: column < BOARD_SIZE - 1 ? index + 1 : index,
      ArrowUp: row > 0 ? index - BOARD_SIZE : index,
      ArrowDown: row < BOARD_SIZE - 1 ? index + BOARD_SIZE : index,
    };
    if (event.key in moves) {
      event.preventDefault();
      focusCell(moves[event.key]);
    }
  }

  function beginDrag(event: ReactPointerEvent<HTMLButtonElement>, slot: number, piece: BlastPiece) {
    if (!event.isPrimary || event.button !== 0 || dragListeners.current) return;
    const { pointerId, clientX, clientY } = event;
    const listeners = new AbortController();
    dragListeners.current = listeners;
    dragged.current = false;

    const finish = () => {
      listeners.abort();
      dragListeners.current = null;
      if (dragged.current) {
        setDrag(null);
        setTarget(null);
      }
    };
    const options = { signal: listeners.signal };
    window.addEventListener('pointermove', move => {
      if (move.pointerId !== pointerId || !board.current) return;
      if (move.pointerType === 'mouse' && move.buttons === 0) { finish(); return; }
      if (!dragged.current) {
        if (Math.hypot(move.clientX - clientX, move.clientY - clientY) < 6) return;
        dragged.current = true;
        setSelected(slot);
        setBonus(null);
      }
      setDrag(dragPosition(move, slot, piece, board.current));
    }, options);
    window.addEventListener('pointerup', up => {
      if (up.pointerId !== pointerId) return;
      finish();
      if (dragged.current && board.current) {
        const { anchor } = dragPosition(up, slot, piece, board.current);
        if (anchor) place(slot, anchor);
      }
    }, options);
    window.addEventListener('pointercancel', cancel => {
      if (cancel.pointerId === pointerId) finish();
    }, options);
    window.addEventListener('blur', finish, options);
  }

  return (
    <div className={isCampaign ? styles.campaignLayout : styles.layout}>
      <div className={styles.game} data-blast-controls onKeyDown={event => {
        if (!(event.target instanceof HTMLSelectElement)) onConsoleKey(event);
      }}>
        {isCampaign ? (
          <div className={styles.campaignStats}>
            <label className={styles.levelPicker}>
              <span>Уровень</span>
              <select aria-label="Уровень кампании" disabled={loadingProgress} value={levelChoice} onChange={event => {
                setLevelChoice(Number(event.target.value));
                setState(null);
                setSelected(null);
                setBonus(null);
                setTarget(null);
              }}>
                {Array.from({ length: unlocked }, (_, index) => (
                  <option key={index} value={index + 1}>{index + 1} / {CAMPAIGN_LEVELS}</option>
                ))}
              </select>
            </label>
            <dl className={styles.stats}>
              <div><dt>Линии</dt><dd>{campaign?.lines ?? 0} / {prepared?.goal}</dd></div>
              <div><dt>Фигуры</dt><dd>{campaign?.remainingPieces ?? prepared?.remainingPieces}</dd></div>
            </dl>
          </div>
        ) : <dl className={styles.stats}>
          <div><dt>Очки</dt><dd>{format(state?.score ?? 0)}</dd></div>
          <div className={styles.level}>
            <dt>Уровень</dt>
            <dd>
              {level}
              <span role="progressbar" aria-label="Линии до следующего уровня" aria-valuemin={0}
                aria-valuemax={LINES_PER_LEVEL} aria-valuenow={progress} aria-valuetext={`${progress} из ${LINES_PER_LEVEL}`}>
                {Array.from({ length: LINES_PER_LEVEL }, (_, i) => <i key={i} data-filled={i < progress} />)}
              </span>
            </dd>
          </div>
        </dl>}
        <div className={styles.console} onContextMenu={event => {
          if (active && cancelSelection(false)) event.preventDefault();
        }}>
          <div className={styles.field}>
            <div ref={board} className={styles.board} role="group" aria-label="Игровое поле 8 на 8" aria-hidden={!active}
              onPointerLeave={() => setTarget(null)} onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setTarget(null);
              }}>
              {(state?.board ?? prepared?.board ?? showcase).map((color, i) => {
                const cell = coordinates(i);
                const highlighted = preview.has(i);
                return (
                  <button type="button" className={styles.cell} key={i} tabIndex={active && focused === i ? 0 : -1}
                    disabled={!active} data-color={color ?? undefined} data-preview={highlighted ? (valid ? 'valid' : 'invalid') : undefined}
                    data-bonus={blastPreview.includes(i) ? bonus : undefined}
                    aria-label={`Ряд ${cell.row + 1}, столбец ${cell.column + 1}${color ? ', занят' : ''}`}
                    onFocus={() => { setFocused(i); setTarget(cell); }}
                    onPointerEnter={event => { if ((selected !== null || bonus) && event.pointerType === 'mouse') setTarget(cell); }}
                    onKeyDown={event => onFieldKey(event, i)}
                    onClick={event => activateCell(cell, event.detail === 0)}
                    style={highlighted && piece ? { '--preview': `var(--${piece.color})` } as CSSProperties : undefined}>
                    {state?.cleared.includes(i) && <i className={styles.flash} key={state.move} data-effect={campaign?.lastBonus ?? undefined} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            {active && state.combo > 1 && <span key={state.move} className={styles.combo} aria-hidden="true">Комбо ×{state.combo}</span>}
            {!active && (
              <div className={styles.overlay}>
                {campaign ? <h2>{campaign.won ? (campaign.level === CAMPAIGN_LEVELS ? 'Кампания пройдена' : 'Уровень пройден') : 'Цель не достигнута'}</h2>
                  : state && <><h2>Ходов больше нет</h2><p>{format(state.score)} очков · Уровень {level}</p></>}
                <Button ref={play} className={styles.play} isDisabled={loadingProgress} onPress={() => start(campaign?.won && campaign.level < CAMPAIGN_LEVELS ? campaign.level + 1 : levelChoice)} aria-disabled={save === 'pending' || loadingProgress}>
                  {loadingProgress ? 'Загрузка прогресса…' : campaign?.won && campaign.level < CAMPAIGN_LEVELS ? 'Следующий уровень' : state ? 'Играть снова' : 'Играть'}
                </Button>
                {save === 'error' && (
                  <Button size="sm" variant="secondary" onPress={() => state && void submit(state.score)}>Повторить отправку</Button>
                )}
                <span role="status">
                  {progressStatus === 'saving' ? 'Сохраняем прогресс…' : save === 'pending' ? 'Сохраняем результат…' : save === 'error' ? 'Результат не сохранился' :
                    save === 'record' ? 'Личный рекорд!' : ''}
                </span>
              </div>
            )}
          </div>
          <div ref={tray} className={styles.tray} role="group" aria-label="Фигуры" aria-hidden={!active}>
            {(state?.pieces ?? prepared?.pieces ?? showcasePieces).map((piece, i) => (
              <button type="button" key={i} disabled={!active || !piece} className={styles.slot} aria-pressed={selected === i}
                aria-label={piece ? `Фигура ${i + 1}: ${piece.width} на ${piece.height}, клеток ${piece.cells.length}` : `Место ${i + 1} пусто`}
                data-dragging={drag?.slot === i}
                onClick={event => {
                  if (event.detail === 0 || !dragged.current) select(i, event.detail === 0);
                  dragged.current = false;
                }}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (!event.repeat) select(i, true);
                  }
                }}
                onPointerDown={event => { if (piece) beginDrag(event, i, piece); }}>
                {piece && <Piece piece={piece} />}
              </button>
            ))}
          </div>
          {drag && piece && <Piece piece={piece} drag={drag} />}
        </div>
        {campaign && <div className={styles.boosters} role="group" aria-label="Бонусы">
          {bonuses.map(({ id, count, title, label, icon: Icon }) => {
            const resolvedLabel = id === 'rocket' && campaign.rocketAxis === 'column'
              ? 'Ракета, очистка столбца'
              : label;
            return (
              <Button key={id} variant={bonus === id ? 'primary' : 'secondary'} aria-pressed={bonus === id} data-blast-bonus={id}
                isDisabled={!active || campaign[count] === 0 || (id === 'bomb' && campaign.remainingPieces === 0)}
                aria-label={`${resolvedLabel}, зарядов: ${campaign[count]}`}
                onPress={event => chooseBonus(id, event.pointerType === 'keyboard')}>
                <Icon aria-hidden />{title}<span className={styles.charges}>×{campaign[count]}</span>
              </Button>
            );
          })}
          <Button className={styles.retry} isIconOnly variant="ghost" isDisabled={!active || state.move === 0}
            aria-label="Начать уровень заново" onPress={() => start()}><ArrowRotateLeft aria-hidden /></Button>
        </div>}
        <p className={styles.hint}>
          {bonus === 'bomb' ? 'Укажите центр взрыва.' : bonus === 'rocket'
            ? (campaign?.rocketAxis === 'column' ? 'Укажите столбец для очистки.' : 'Укажите ряд для очистки.')
            : 'Перетащите фигуру или выберите её клавишами 1–3.'}
          {active && (selected !== null || bonus) && ' Стрелки и Enter — поставить, Esc или правая кнопка — отменить.'}
        </p>
        {progressStatus === 'error' && <div className={styles.syncError}>
          <p role="status">Не удалось синхронизировать прогресс.</p>
          <Button size="sm" variant="secondary" onPress={() => void sync()}>Повторить</Button>
        </div>}
        <p className="sr-only" role="status">
          {active && state.move > 0 && (campaign ? `Линий: ${campaign.lines} из ${campaign.goal}. Фигур: ${campaign.remainingPieces}.`
            : `${format(state.score)} очков. Уровень ${level}. Линий до следующего уровня: ${LINES_PER_LEVEL - progress}.`)}
        </p>
      </div>
      {!isCampaign && <Leaderboard game="block-blast" />}
    </div>
  );
}

export function BlockBlastGame() {
  const [mode, setMode] = useState<'classic' | 'campaign'>('classic');
  const player = useAppSelector(state => state.auth.user?.id);
  const storageKey = `pulse:block-blast:campaign:${player ?? 'guest'}`;
  return (
    <section className={`${shared.shell} ${styles.shell}`}>
      <header className={`${shared.heading} ${styles.heading}`}>
        <h1>Block Blast</h1>
        <div className={styles.modes} role="group" aria-label="Режим игры">
          <button type="button" aria-pressed={mode === 'classic'} onClick={() => setMode('classic')}>Классика</button>
          <button type="button" aria-pressed={mode === 'campaign'} onClick={() => setMode('campaign')}>Кампания</button>
        </div>
      </header>
      <div hidden={mode !== 'classic'}><BlockBlastRound /></div>
      <div hidden={mode !== 'campaign'}>
        <BlockBlastRound key={storageKey} storageKey={storageKey} accountId={player} visible={mode === 'campaign'} />
      </div>
    </section>
  );
}
