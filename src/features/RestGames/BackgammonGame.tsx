'use client';

import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { Copy, Dice5, Person, Persons } from '@gravity-ui/icons';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard, requestNarde } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from './Leaderboard';
import {
  applyLocalNardeMove,
  computeLocalLegalMoves,
  createLocalBotNardeState,
  rollLocalNardeDice,
  runLocalComputerTurn,
  toLocalNardeMatchView,
  type LocalNardeInternalState,
} from './longNardeEngine';
import type { Move, NardeAction, NardeMatch } from './types';
import shared from './RestGames.module.css';
import styles from './BackgammonGame.module.css';

const errors: Record<string, string> = {
  room_unavailable: 'Комната закрыта или код введён неверно.',
  active_match_exists: 'У вас уже есть партия. Завершите её или выйдите из ожидания.',
  match_changed: 'Партия обновилась. Повторите действие.',
  not_your_turn: 'Сейчас ход соперника.',
  illegal_move: 'Этот ход уже недоступен.',
  timeout_unavailable: 'Время соперника ещё не истекло.',
};
const dicePips = [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];

function Die({ value }: { value: number }) {
  const pips = dicePips[value - 1] ?? [];
  return (
    <span className={styles.die} role="img" aria-label={String(value)}>
      {pips.map(cell => <i key={cell} style={{ gridArea: `${Math.ceil(cell / 3)} / ${(cell - 1) % 3 + 1}` }} />)}
    </span>
  );
}

function PointFace({ count, number }: { count: number; number: number }) {
  const total = Math.abs(count);
  return (
    <>
      <span className={styles.pointNumber} aria-hidden="true">{number}</span>
      {total > 0 && (
        <span className={styles.checkers} aria-hidden="true">
          {Array.from({ length: Math.min(total, 5) }, (_, i) => (
            <i className={styles.checker} key={i} style={{ '--stack': i } as CSSProperties}>
              {i === 4 && total > 5 ? total : ''}
            </i>
          ))}
        </span>
      )}
    </>
  );
}

function Table({ point, dice, label }: { point: (index: number) => ReactNode; dice?: ReactNode; label?: string }) {
  return (
    <div className={styles.frame} aria-hidden={label ? undefined : true} data-narde-table={label ? '' : undefined}>
      <div className={styles.board} role={label ? 'group' : undefined} aria-label={label}>
        <div className={styles.topPoints}>{Array.from({ length: 12 }, (_, i) => point(11 - i))}</div>
        {dice}
        <div className={styles.bottomPoints}>{Array.from({ length: 12 }, (_, i) => point(12 + i))}</div>
      </div>
    </div>
  );
}

function PreviewTable() {
  return (
    <Table point={index => {
      const count = index === 0 ? 15 : index === 12 ? -15 : 0;
      return (
        <div key={index} className={styles.point} data-side={count < 0 ? 'dark' : 'light'}>
          <PointFace count={count} number={24 - index} />
        </div>
      );
    }} dice={(
      <span className={`${styles.tableDice} ${styles.previewDice}`}>
        <Die value={6} /><Die value={4} />
      </span>
    )} />
  );
}

function Board({ match, pending, onMove, onRoll }: {
  match: NardeMatch;
  pending: boolean;
  onMove: (move: Move) => void;
  onRoll: () => void;
}) {
  const [selection, setSelection] = useState<{ version: number; from: number; to?: number }>();
  const [cursor, setCursor] = useState<number>();
  const pointButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ pointer: number; from: number; version: number; x: number; y: number; moved: boolean } | null>(null);
  const ignoreClick = useRef(false);
  const selected = selection?.version === match.version ? selection : undefined;
  const legal = pending ? [] : match.legal;
  const options = legal.filter(move => move.from === selected?.from);
  const destinations = new Set(options.map(move => move.to));
  const origins = new Set(legal.map(move => move.from));
  const lastMove = match.lastMoves.at(-1);
  const opponent = 1 - match.side;
  const dice = match.dice.length ? match.dice : match.rolled;
  const needsRoll = match.status === 'active' && match.turn === match.side && !match.dice.length;
  const relativeToSide = (index: number) => (index - match.side * 12 + 24) % 24;
  const firstOrigin = legal[0] ? relativeToSide(legal[0].from) : 0;
  const currentPoint = cursor ?? firstOrigin;

  const focusPoint = (relative: number) => pointButtons.current[relative]?.focus();
  const cancelSelection = () => {
    if (!selected) return;
    if (drag.current?.moved) ignoreClick.current = true;
    drag.current = null;
    setSelection(undefined);
    focusPoint(relativeToSide(selected.from));
  };
  const roll = () => {
    if (!needsRoll || pending) return;
    focusPoint(currentPoint);
    onRoll();
  };
  const onPointKey = (event: KeyboardEvent<HTMLButtonElement>, relative: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const top = relative < 12;
    const column = top ? 11 - relative : relative - 12;
    const steps: Record<string, number> = {
      ArrowLeft: column > 0 ? relative + (top ? 1 : -1) : relative,
      ArrowRight: column < 11 ? relative + (top ? -1 : 1) : relative,
      ArrowUp: top ? relative : 23 - relative,
      ArrowDown: top ? 23 - relative : relative,
      Home: firstOrigin,
    };
    if (Object.hasOwn(steps, event.key)) {
      event.preventDefault();
      focusPoint(steps[event.key]);
    } else if (event.code === 'Space' && needsRoll) {
      event.preventDefault();
      if (!event.repeat) roll();
    }
  };

  const chooseDestination = (from: number, to: number) => {
    const choices = legal.filter(move => move.from === from && move.to === to);
    if (choices.length === 1) onMove(choices[0]);
    else if (choices.length > 1) setSelection({ version: match.version, from, to });
    return choices.length > 0;
  };
  const choose = (index: number) => {
    if (selected && chooseDestination(selected.from, index)) return;
    if (origins.has(index)) {
      setSelection(selected?.from === index ? undefined : { version: match.version, from: index });
    }
  };
  const beginDrag = (event: PointerEvent<HTMLButtonElement>, from: number) => {
    if (!event.isPrimary || event.pointerType !== 'mouse' || event.button !== 0) return;
    ignoreClick.current = false;
    if (!origins.has(from)) return;
    drag.current = { pointer: event.pointerId, from, version: match.version, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const attempt = drag.current;
    if (!attempt || attempt.pointer !== event.pointerId || attempt.moved || attempt.version !== match.version || pending) return;
    if (Math.hypot(event.clientX - attempt.x, event.clientY - attempt.y) < 6) return;
    attempt.moved = true;
    setSelection({ version: attempt.version, from: attempt.from });
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const attempt = drag.current;
    if (!attempt || attempt.pointer !== event.pointerId) return;
    drag.current = null;
    if (!attempt.moved) return;
    ignoreClick.current = true;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-narde-point], [data-narde-off]');
    if (event.type === 'pointerup' && attempt.version === match.version && target && event.currentTarget.contains(target)
      && chooseDestination(attempt.from, Number(target.dataset.nardePoint ?? -1))) return;
    setSelection(undefined);
  };

  const point = (relative: number) => {
    const index = (relative + match.side * 12) % 24;
    const count = match.points[index];
    const number = 24 - relative;
    const destination = destinations.has(index);
    const origin = origins.has(index);
    return (
      <button
        type="button" key={index} className={styles.point}
        ref={element => { pointButtons.current[relative] = element; }}
        tabIndex={currentPoint === relative ? 0 : -1}
        data-side={count < 0 ? 'dark' : 'light'}
        data-origin={origin || undefined}
        data-destination={destination || undefined}
        data-narde-point={index}
        data-last={lastMove?.to === index || undefined}
        aria-pressed={selected?.from === index}
        aria-label={`Пункт ${number}${count ? `, шашек: ${Math.abs(count)}, ${count > 0 ? 'белые' : 'чёрные'}` : ''}${destination ? ', доступный ход' : ''}`}
        aria-disabled={!origin && !destination}
        onFocus={() => setCursor(relative)}
        onKeyDown={event => onPointKey(event, relative)}
        onPointerDown={event => beginDrag(event, index)}
        onClick={event => {
          if (event.detail && ignoreClick.current) {
            ignoreClick.current = false;
            return;
          }
          choose(index);
        }}
      >
        <PointFace count={count} number={number} />
        {destination && <span className={styles.targetMark} aria-hidden="true" />}
      </button>
    );
  };

  return (
    <div className={styles.boardArea}
      onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
      onKeyDown={event => {
        if (event.key === 'Escape' && selected) {
          event.preventDefault();
          cancelSelection();
        }
      }}
      onContextMenu={event => {
        if (selected && event.target instanceof Element && event.target.closest('[data-narde-table]')) {
          event.preventDefault();
          cancelSelection();
        }
      }}>
      <div className={styles.playerLine} data-turn={match.turn === opponent && match.status === 'active'}>
        <span className={styles.sideMarker} data-side={opponent === 1 ? 'dark' : 'light'} aria-hidden="true" />
        <strong>{match.opponent || 'Соперник'}</strong>
        <span className={styles.offCount}><span className="sr-only">Снято шашек </span>{match.off[opponent]}/15</span>
      </div>
      <Table point={point} label="Доска для длинных нард" dice={dice.length > 0 && (
        <span className={styles.tableDice} data-spent={!match.dice.length || undefined}
          role="group" aria-label={match.dice.length ? 'Оставшиеся кости' : 'Последний бросок'}
          key={match.version - match.lastMoves.length}>
          {dice.map((value, i) => <Die key={i} value={value} />)}
        </span>
      )} />
      <div className={styles.playerLine} data-turn={match.turn === match.side && match.status === 'active'}>
        <span className={styles.sideMarker} data-side={match.side === 1 ? 'dark' : 'light'} aria-hidden="true" />
        <strong>Вы</strong>
        {needsRoll && <Button size="sm" className={styles.bearOff} isDisabled={pending}
          onPress={roll}><Dice5 aria-hidden />Бросить кости</Button>}
        {destinations.has(-1) && <Button size="sm" className={styles.bearOff} data-narde-off onPress={() => choose(-1)}>Снять шашку</Button>}
        <span className={styles.offCount}><span className="sr-only">Снято шашек </span>{match.off[match.side]}/15</span>
      </div>
      {selected?.to !== undefined && (
        <div className={styles.actions} aria-label="Выберите кость">
          {options.filter(move => move.to === selected.to).map(move => (
            <Button key={move.die} variant="secondary" onPress={() => {
              focusPoint(currentPoint);
              onMove(move);
            }}>Сыграть {move.die}</Button>
          ))}
        </div>
      )}
      {match.status === 'active' && match.turn === match.side && (
        <p className={styles.boardHint}>
          {needsRoll ? 'Пробел — бросить кости' : 'Стрелки — выбрать пункт · Enter — ход'}
          {selected && ' · Esc или правая кнопка — отменить выбор'}
        </p>
      )}
    </div>
  );
}

export function BackgammonGame() {
  const dispatch = useAppDispatch();
  const serverMatch = useAppSelector(state => state.restGames.match);
  const isAuthenticated = useAppSelector(state => Boolean(state.auth.accessToken));
  const [localBotState, setLocalBotState] = useState<LocalNardeInternalState | null>(null);
  const [ready, setReady] = useState(!isAuthenticated);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [connectionLost, setConnectionLost] = useState(false);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [dismissed, setDismissed] = useState<string>();
  const roomInput = useRef<HTMLInputElement>(null);
  const polling = useRef<ReturnType<ReturnType<typeof requestNarde>> | undefined>(undefined);
  const command = useRef(false);
  const localMatch = localBotState ? toLocalNardeMatchView(localBotState) : null;
  const match = localMatch ?? serverMatch;
  const shouldPollServer =
    isAuthenticated &&
    !localBotState &&
    (!ready ||
      serverMatch?.status === 'waiting' ||
      (serverMatch?.status === 'active' && serverMatch.mode !== 'bot'));
  const ratedFinish = serverMatch?.status === 'finished' && serverMatch.mode === 'queue' ? serverMatch.code : undefined;

  useEffect(() => {
    if (!isAuthenticated) {
      setReady(true);
      setConnectionLost(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (ratedFinish && isAuthenticated) {
      void dispatch(requestLeaderboard({ game: 'backgammon' }));
    }
  }, [dispatch, isAuthenticated, ratedFinish]);

  useEffect(() => {
    if (!shouldPollServer) return;
    let mounted = true;
    const load = async () => {
      if (command.current || polling.current) return;
      const request = dispatch(requestNarde(undefined));
      polling.current = request;
      const result = await request;
      if (polling.current === request) polling.current = undefined;
      if (!mounted) return;
      if (requestNarde.fulfilled.match(result)) {
        setReady(true);
        setConnectionLost(false);
      } else if (!result.meta.aborted) {
        setReady(true);
        setConnectionLost(true);
      }
    };
    const onVisibilityChange = () => {
      if (!document.hidden) void load();
    };
    if (!document.hidden) void load();
    const isQueueWaiting = serverMatch?.status === 'waiting' && serverMatch.mode === 'queue';
    const pollIntervalMs = serverMatch?.status === 'active' && serverMatch.turn === serverMatch.side ? 4200 : 1800;
    const timer = window.setInterval(() => {
      if (!document.hidden || isQueueWaiting) {
        void load();
      }
    }, document.hidden && isQueueWaiting ? 24_000 : pollIntervalMs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      polling.current?.abort();
      polling.current = undefined;
    };
  }, [dispatch, serverMatch?.mode, serverMatch?.side, serverMatch?.status, serverMatch?.turn, shouldPollServer]);

  const startLocalBotGame = () => {
    setError('');
    setConfirmResign(false);
    setLocalBotState(createLocalBotNardeState());
    setReady(true);
  };

  const act = async (action: NardeAction) => {
    if (action.action === 'bot' && (!isAuthenticated || connectionLost)) {
      startLocalBotGame();
      return;
    }
    if (!isAuthenticated) {
      setError('Для сетевой игры с коллегами войдите в аккаунт портала. Режим «С компьютером» доступен сразу.');
      return;
    }
    if (command.current) return;
    command.current = true;
    setBusy(true);
    setError('');
    polling.current?.abort();
    polling.current = undefined;
    try {
      const result = await dispatch(requestNarde(action)).unwrap();
      setLocalBotState(null);
      setConnectionLost(false);
      if (result.match?.status === 'waiting') setCopied(false);
      if (result.match?.status === 'finished') setConfirmResign(false);
    } catch (reason) {
      if (action.action === 'bot') {
        startLocalBotGame();
        return;
      }
      const message = (reason as { message?: string }).message ?? '';
      setError(errors[message] ?? 'Не удалось выполнить действие. Попробуйте ещё раз.');
    } finally {
      command.current = false;
      setBusy(false);
    }
  };

  const play = (action: 'cancel' | 'roll' | 'resign' | 'timeout') => {
    if (localBotState) {
      if (action === 'roll' && localBotState.turn === 0 && localBotState.dice.length === 0) {
        const rolled = rollLocalNardeDice({ ...localBotState, botRolled: [], botMoves: [] });
        setLocalBotState(rolled.turn === 1 && rolled.winner === null ? runLocalComputerTurn(rolled) : rolled);
      } else if (action === 'resign') {
        setLocalBotState({
          ...localBotState,
          winner: 1,
          reason: 'resigned',
          pointsWon: 1,
          dice: [],
          version: localBotState.version + 1,
        });
        setConfirmResign(false);
      }
      return;
    }
    if (match) void act({ action, code: match.code, version: match.version });
  };

  const performMove = (selectedMove: Move) => {
    if (localBotState) {
      const legal = computeLocalLegalMoves(localBotState);
      const isLegal = legal.some(
        candidate =>
          candidate.from === selectedMove.from &&
          candidate.to === selectedMove.to &&
          candidate.die === selectedMove.die,
      );
      if (!isLegal) return;
      const afterHuman = applyLocalNardeMove(localBotState, selectedMove);
      setLocalBotState(
        afterHuman.turn === 1 && afterHuman.winner === null
          ? runLocalComputerTurn(afterHuman)
          : afterHuman,
      );
      return;
    }
    if (visibleMatch) {
      void act({ action: 'move', code: visibleMatch.code, version: visibleMatch.version, ...selectedMove });
    }
  };
  const copy = async () => {
    if (!match) return;
    try {
      await navigator.clipboard.writeText(match.code);
      setCopied(true);
    } catch {
      roomInput.current?.focus();
      roomInput.current?.select();
      setError('Скопируйте код из поля комнаты.');
    }
  };
  const visibleMatch = localMatch ?? (ready && serverMatch && serverMatch.code !== dismissed ? serverMatch : null);
  const myTurn = visibleMatch?.status === 'active' && visibleMatch.turn === visibleMatch.side;
  const feedback = error || (!localBotState && connectionLost ? 'Связь с сервером недоступна. Доступна игра с компьютером.' : '');
  const botSummary =
    visibleMatch?.mode === 'bot' && visibleMatch.botRolled && visibleMatch.botRolled.length === 2
      ? `Компьютер выбросил ${visibleMatch.botRolled[0]}:${visibleMatch.botRolled[1]}${
        visibleMatch.botMoves && visibleMatch.botMoves.length === 0 ? ' (ход закрыт)' : ''
      }`
      : null;

  return (
    <section className={`${shared.shell} ${styles.shell}`}>
      <header className={shared.heading}><h1>Длинные нарды</h1></header>
      <div className={styles.layout}>
        <div className={styles.main}>
          {!ready ? (
            <div className={styles.lobby}>
              <PreviewTable />
              <p className={styles.waitingStatus} role="status">{feedback || 'Загрузка партии…'}</p>
            </div>
          ) : visibleMatch?.status === 'waiting' ? (
            <div className={styles.lobby}>
              <PreviewTable />
              <div className={styles.waitingPanel}>
                <div>
                  <h2 role="status">{visibleMatch.mode === 'private' ? 'Комната создана' : 'Ищем соперника…'}</h2>
                  {visibleMatch.mode === 'private' && <p>Код действует 30 минут.</p>}
                </div>
                {visibleMatch.mode === 'private' && (
                  <div className={styles.roomCode}>
                    <input ref={roomInput} aria-label="Код вашей комнаты" readOnly value={visibleMatch.code} onFocus={e => e.target.select()} />
                    <Button variant="secondary" onPress={() => void copy()}><Copy aria-hidden />{copied ? 'Скопировано' : 'Скопировать'}</Button>
                  </div>
                )}
                <Button variant="ghost" isDisabled={busy} onPress={() => play('cancel')}>Выйти из ожидания</Button>
              </div>
            </div>
          ) : visibleMatch ? (
            <>
              <Board key={visibleMatch.code} match={visibleMatch} pending={!localBotState && (busy || connectionLost)}
                onRoll={() => play('roll')} onMove={performMove} />
              <div className={styles.turnPanel}>
                {visibleMatch.status === 'finished' ? (
                  <>
                    <div role="status">
                      <strong>{visibleMatch.winner === visibleMatch.side ? 'Победа' : 'Поражение'}</strong>
                      <p>
                        {visibleMatch.reason === 'timeout' ? 'Время на ход истекло' :
                          visibleMatch.reason === 'resigned' ? 'Партия завершена сдачей' :
                            visibleMatch.pointsWon === 2 ? 'Марс · 2 очка' : 'Оин · 1 очко'}
                        {visibleMatch.ratingDelta !== null && ` · Elo ${visibleMatch.ratingDelta >= 0 ? '+' : ''}${visibleMatch.ratingDelta}`}
                      </p>
                    </div>
                    <Button onPress={() => {
                      setConfirmResign(false);
                      if (localBotState) {
                        setLocalBotState(null);
                      } else {
                        setDismissed(visibleMatch.code);
                      }
                    }}>В лобби</Button>
                  </>
                ) : (
                  <>
                    <div className={styles.turn} role="status">
                      <strong>{myTurn ? 'Ваш ход' : 'Ход соперника'}</strong>
                      {botSummary && <p>{botSummary}</p>}
                    </div>
                    {visibleMatch.canClaim && <Button isDisabled={busy} onPress={() => play('timeout')}>Завершить по тайм-ауту</Button>}
                    {confirmResign ? (
                      <div className={styles.actions}>
                        <Button variant="danger" isDisabled={!localBotState && (busy || connectionLost)} onPress={() => play('resign')}>Подтвердить сдачу</Button>
                        <Button variant="secondary" onPress={() => setConfirmResign(false)}>Отмена</Button>
                      </div>
                    ) : <Button className={styles.resign} variant="ghost" size="sm" onPress={() => setConfirmResign(true)}>Сдаться</Button>}
                  </>
                )}
              </div>
            </>
          ) : (
            <div className={styles.lobby}>
              <PreviewTable />
              <div className={styles.lobbyControls}>
                <div className={styles.lobbyModes}>
                  <Button isDisabled={busy} onPress={() => void act({ action: 'queue' })}><Persons aria-hidden />Найти соперника</Button>
                  <Button variant="secondary" isDisabled={busy} onPress={() => void act({ action: 'private' })}><Person aria-hidden />Создать комнату</Button>
                  <Button variant="secondary" isDisabled={busy} onPress={() => void act({ action: 'bot' })}><Dice5 aria-hidden />С компьютером</Button>
                </div>
                <form className={styles.roomCode} onSubmit={event => {
                  event.preventDefault();
                  if (code.length === 8) void act({ action: 'join', code });
                }}>
                  <input placeholder="Код комнаты" aria-label="Код комнаты товарища" autoComplete="off" maxLength={8}
                    value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''))} />
                  <Button type="submit" variant="secondary" isDisabled={busy || code.length !== 8}>Войти</Button>
                </form>
              </div>
            </div>
          )}
          {ready && feedback && <p className={styles.feedback} role="alert">{feedback}</p>}
        </div>
        <div className={styles.rating}>
          <Leaderboard game="backgammon" />
          <p className={styles.ratingHint}>Рейтинг меняется в партиях из очереди.</p>
        </div>
      </div>
    </section>
  );
}
