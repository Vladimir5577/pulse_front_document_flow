'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { Copy, Dice5, Person, Persons } from '@gravity-ui/icons';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard, requestNarde } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from './Leaderboard';
import type { Move, NardeAction, NardeMatch } from './types';
import styles from './RestGames.module.css';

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
  return (
    <span className={styles.die} role="img" aria-label={String(value)}>
      {dicePips[value - 1].map(cell => <i key={cell} style={{ gridArea: `${Math.ceil(cell / 3)} / ${(cell - 1) % 3 + 1}` }} />)}
    </span>
  );
}

function Board({ match, pending, onMove }: { match: NardeMatch; pending: boolean; onMove: (move: Move) => void }) {
  const [selection, setSelection] = useState<{ version: number; from: number; to?: number }>();
  const selected = selection?.version === match.version ? selection : undefined;
  const legal = pending ? [] : match.legal;
  const options = legal.filter(move => move.from === selected?.from);
  const destinations = new Set(options.map(move => move.to));
  const origins = new Set(legal.map(move => move.from));
  const lastMove = match.lastMoves.at(-1);
  const opponent = 1 - match.side;
  const relative = (index: number) => (index + match.side * 12) % 24;

  const choose = (index: number) => {
    const choices = options.filter(move => move.to === index);
    if (choices.length === 1) onMove(choices[0]);
    else if (choices.length > 1 && selected) setSelection({ ...selected, to: index });
    else setSelection(selected?.from === index ? undefined : { version: match.version, from: index });
  };

  const point = (index: number) => {
    const count = match.points[index];
    const number = 24 - relative(index);
    return (
      <button
        type="button" key={index} className={styles.point}
        data-side={count < 0 ? 'dark' : 'light'}
        data-destination={destinations.has(index) || undefined}
        data-last={lastMove?.to === index || undefined}
        aria-pressed={selected?.from === index}
        aria-label={`Пункт ${number}${count ? `, шашек: ${Math.abs(count)}, ${count > 0 ? 'белые' : 'чёрные'}` : ''}`}
        disabled={!origins.has(index) && !destinations.has(index)}
        onClick={() => choose(index)}
      >
        <span className={styles.pointNumber}>{number}</span>
        <span className={styles.checkers} aria-hidden="true">
          {Array.from({ length: Math.min(Math.abs(count), 5) }, (_, i) => (
            <i className={styles.checker} key={i} style={{ '--stack': i } as CSSProperties}>
              {i === 4 && Math.abs(count) > 5 ? Math.abs(count) : ''}
            </i>
          ))}
        </span>
      </button>
    );
  };

  return (
    <div className={styles.boardArea}>
      <div className={styles.playerLine} data-turn={match.turn === opponent && match.status === 'active'}>
        <span className={styles.sideMarker} data-side={opponent === 1 ? 'dark' : 'light'} />
        <strong>{match.opponent || 'Соперник'}</strong>
        <span className={styles.offCount}>{match.off[opponent]}/15</span>
      </div>
      <div className={styles.board} role="group" aria-label="Доска для длинных нард">
        <div className={styles.topPoints}>
          {Array.from({ length: 12 }, (_, i) => point((11 - i + match.side * 12) % 24))}
        </div>
        <div className={styles.bottomPoints}>
          {Array.from({ length: 12 }, (_, i) => point((12 + i + match.side * 12) % 24))}
        </div>
      </div>
      <div className={styles.playerLine} data-turn={match.turn === match.side && match.status === 'active'}>
        <span className={styles.sideMarker} data-side={match.side === 1 ? 'dark' : 'light'} />
        <strong>Вы</strong>
        <span className={styles.offCount}>{match.off[match.side]}/15</span>
        {destinations.has(-1) && <Button size="sm" onPress={() => choose(-1)}>Снять шашку</Button>}
      </div>
      {selected?.to !== undefined && (
        <div className={styles.actions} aria-label="Выберите кость">
          {options.filter(move => move.to === selected.to).map(move => (
            <Button key={move.die} variant="secondary" onPress={() => onMove(move)}>Сыграть {move.die}</Button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BackgammonGame() {
  const dispatch = useAppDispatch();
  const match = useAppSelector(state => state.restGames.match);
  const authenticated = useAppSelector(state => Boolean(state.auth.accessToken));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [connectionLost, setConnectionLost] = useState(false);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [dismissed, setDismissed] = useState<string>();
  const polling = useRef<ReturnType<ReturnType<typeof requestNarde>> | undefined>(undefined);
  const command = useRef(false);
  const watching = !ready || match?.status === 'active' || match?.status === 'waiting';
  const ratedFinish = match?.status === 'finished' && match.mode === 'queue' ? match.code : undefined;

  useEffect(() => {
    if (ratedFinish) void dispatch(requestLeaderboard({ game: 'backgammon' }));
  }, [dispatch, ratedFinish]);

  useEffect(() => {
    if (!authenticated || !watching) return;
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
        setConnectionLost(true);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 1800);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      polling.current?.abort();
      polling.current = undefined;
    };
  }, [authenticated, dispatch, watching]);

  const act = async (action: NardeAction) => {
    if (command.current) return;
    command.current = true;
    setBusy(true);
    setError('');
    polling.current?.abort();
    polling.current = undefined;
    try {
      const result = await dispatch(requestNarde(action)).unwrap();
      setConnectionLost(false);
      if (result.match?.status === 'waiting') setCopied(false);
      if (result.match?.status === 'finished') setConfirmResign(false);
    } catch (reason) {
      const message = (reason as { message?: string }).message ?? '';
      setError(errors[message] ?? 'Не удалось выполнить действие. Попробуйте ещё раз.');
    } finally {
      command.current = false;
      setBusy(false);
    }
  };

  const play = (action: 'cancel' | 'roll' | 'resign' | 'timeout') => {
    if (match) void act({ action, code: match.code, version: match.version });
  };
  const copy = async () => {
    if (!match) return;
    try {
      await navigator.clipboard.writeText(match.code);
      setCopied(true);
    } catch {
      setError('Скопируйте код из поля комнаты.');
    }
  };
  const visibleMatch = ready && match && match.code !== dismissed ? match : null;
  const myTurn = match?.status === 'active' && match.turn === match.side;
  const feedback = error || (connectionLost ? 'Связь прервалась. Восстанавливаем…' : '');

  return (
    <section className={styles.shell}>
      <header className={styles.heading}><h1>Длинные нарды</h1></header>
      <div className={styles.nardeLayout}>
        <div className={styles.nardeMain}>
          {!ready ? (
            <div className={styles.lobby} role="status">{feedback || 'Загрузка партии…'}</div>
          ) : visibleMatch?.status === 'waiting' ? (
            <div className={styles.lobby}>
              <h2>{visibleMatch.mode === 'private' ? 'Комната создана' : 'Ищем соперника'}</h2>
              {visibleMatch.mode === 'private' ? (
                <div className={styles.roomCode}>
                  <input aria-label="Код вашей комнаты" readOnly value={visibleMatch.code} onFocus={e => e.target.select()} />
                  <Button variant="secondary" onPress={() => void copy()}><Copy aria-hidden />{copied ? 'Скопировано' : 'Скопировать'}</Button>
                </div>
              ) : <p role="status">Партия начнётся, когда кто-нибудь войдёт в очередь.</p>}
              {visibleMatch.mode === 'private' && <p role="status">Передайте код товарищу. Комната открыта 30 минут.</p>}
              <Button variant="secondary" isDisabled={busy} onPress={() => play('cancel')}>Выйти из ожидания</Button>
            </div>
          ) : visibleMatch ? (
            <>
              <Board key={visibleMatch.code} match={visibleMatch} pending={busy || connectionLost} onMove={move => {
                void act({ action: 'move', code: visibleMatch.code, version: visibleMatch.version, ...move });
              }} />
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
                      setDismissed(visibleMatch.code);
                    }}>В лобби</Button>
                  </>
                ) : (
                  <>
                    <div className={styles.turn} role="status">
                      <strong>{myTurn ? 'Ваш ход' : 'Ход соперника'}</strong>
                      <span className={styles.dice} aria-label={visibleMatch.dice.length ? 'Оставшиеся кости' : 'Последний бросок'}
                        key={visibleMatch.version - visibleMatch.lastMoves.length}>
                        {(visibleMatch.dice.length ? visibleMatch.dice : visibleMatch.rolled).map((value, i) => <Die key={i} value={value} />)}
                      </span>
                    </div>
                    {myTurn && !visibleMatch.dice.length && <Button isDisabled={busy || connectionLost} onPress={() => play('roll')}>Бросить кости</Button>}
                    {visibleMatch.canClaim && <Button isDisabled={busy} onPress={() => play('timeout')}>Завершить по тайм-ауту</Button>}
                    {confirmResign ? (
                      <div className={styles.actions}>
                        <Button variant="danger" isDisabled={busy || connectionLost} onPress={() => play('resign')}>Подтвердить сдачу</Button>
                        <Button variant="secondary" onPress={() => setConfirmResign(false)}>Отмена</Button>
                      </div>
                    ) : <Button variant="ghost" size="sm" onPress={() => setConfirmResign(true)}>Сдаться</Button>}
                  </>
                )}
              </div>
            </>
          ) : (
            <div className={styles.lobby}>
              <div className={styles.lobbyArt} aria-hidden="true">
                <span className={styles.dice}><Die value={6} /><Die value={4} /></span>
              </div>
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
          )}
          {ready && feedback && <p className={styles.feedback} role="alert">{feedback}</p>}
        </div>
        <div>
          <Leaderboard game="backgammon" />
          <p className={styles.ratingHint}>Рейтинг меняется в партиях из очереди.</p>
        </div>
      </div>
    </section>
  );
}
