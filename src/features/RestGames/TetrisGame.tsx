'use client';

import { type CSSProperties, useCallback, useEffect, useState } from 'react';
import { Button } from '@heroui/react';
import { ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowRotateRight, Pause, Play } from '@gravity-ui/icons';
import { useAppDispatch } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from './Leaderboard';
import {
  HIDDEN, actTetris, advanceTetris, cells, dropDistance, level, preview, startTetris,
  type Kind, type TetrisAction, type TetrisState,
} from './tetris';
import styles from './RestGames.module.css';

const actions: Record<string, TetrisAction> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rotate',
  Space: 'drop', KeyZ: 'reverse', KeyX: 'rotate', KeyC: 'hold',
};
const repeatable = ['left', 'right', 'down'];
const position = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties;

function MiniPiece({ kind }: { kind: Kind | null }) {
  if (!kind) return <span className={styles.emptyPiece} aria-label="Пусто">—</span>;
  const shape = preview(kind);
  const minX = Math.min(...shape.map(([x]) => x));
  const minY = Math.min(...shape.map(([, y]) => y));
  return (
    <div className={styles.miniPiece} aria-label={`Фигура ${kind}`} role="img">
      {shape.map(([x, y]) => (
        <i key={`${x}:${y}`} data-kind={kind} style={position(x - minX, y - minY)} />
      ))}
    </div>
  );
}

function Field({ state }: { state: TetrisState | null }) {
  const ghost = state && !state.over ? dropDistance(state.board, state.piece) : 0;
  const active = state && !state.over ? cells(state.piece) : [];
  return (
    <div className={styles.field} role="img" aria-label="Игровое поле Тетриса">
      {state?.board.slice(HIDDEN).flatMap((row, y) => row.map((kind, x) => kind && (
        <i className={styles.block} data-kind={kind} key={`${x}:${y}`} style={position(x, y)} />
      )))}
      {ghost > 0 && active.map(([x, y], i) => y + ghost >= HIDDEN && (
        <i className={styles.ghost} data-kind={state?.piece.kind} key={`ghost:${i}`} style={position(x, y + ghost - HIDDEN)} />
      ))}
      {active.map(([x, y], i) => y >= HIDDEN && (
        <i className={styles.block} data-kind={state?.piece.kind} key={`active:${i}`} style={position(x, y - HIDDEN)} />
      ))}
      {state?.event.rows.filter(y => y >= HIDDEN).map(y => (
        <i className={styles.lineFlash} key={`${state.event.id}:row:${y}`} style={position(0, y - HIDDEN)} />
      ))}
      {state && state.event.distance > 1 && state.event.landed.filter(([, y]) => y >= HIDDEN).map(([x, y]) => (
        <i className={styles.dropFlash} key={`${state.event.id}:${x}:${y}`} style={position(x, y - HIDDEN)} />
      ))}
      {state?.event.label && (
        <span className={styles.clearLabel} key={state.event.id}>{state.event.label}</span>
      )}
    </div>
  );
}

export function TetrisGame() {
  const dispatch = useAppDispatch();
  const [state, setState] = useState<TetrisState | null>(null);
  const [paused, setPaused] = useState(false);
  const [save, setSave] = useState<'pending' | 'saved' | 'record' | 'error' | null>(null);
  const inProgress = state !== null && !state.over;
  const playing = inProgress && !paused;
  const score = state?.over ? state.score : undefined;

  const start = () => {
    setState(startTetris(crypto.getRandomValues(new Uint32Array(1))[0]));
    setPaused(false);
    setSave(null);
  };
  const act = useCallback((action: TetrisAction) => {
    if (playing) setState(current => current && actTetris(current, action));
  }, [playing]);
  const submit = useCallback(async (result: number) => {
    setSave('pending');
    try {
      const { newRecord } = await dispatch(requestLeaderboard({ game: 'tetris', score: result })).unwrap();
      setSave(newRecord ? 'record' : 'saved');
    } catch {
      setSave('error');
    }
  }, [dispatch]);

  useEffect(() => {
    if (score !== undefined) void submit(score);
  }, [score, submit]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = Math.min(100, now - last);
      last = now;
      setState(current => current && advanceTetris(current, elapsed));
    }, 32);
    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [playing]);

  useEffect(() => {
    const timers = new Map<string, number>();
    const release = (code: string) => {
      window.clearTimeout(timers.get(code));
      timers.delete(code);
    };
    const keydown = (event: KeyboardEvent) => {
      if (!inProgress || event.altKey || event.ctrlKey || event.metaKey) return;
      if ((event.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
      if (event.code === 'Escape' || event.code === 'KeyP') {
        event.preventDefault();
        if (!event.repeat) setPaused(value => !value);
        return;
      }
      const action = actions[event.code];
      if (!playing || !action || (event.code === 'Space' && (event.target as HTMLElement).closest('button, a'))) return;
      event.preventDefault();
      if (event.repeat) return;
      act(action);
      if (repeatable.includes(action)) {
        const repeat = () => {
          act(action);
          timers.set(event.code, window.setTimeout(repeat, action === 'down' ? 36 : 44));
        };
        timers.set(event.code, window.setTimeout(repeat, 145));
      }
    };
    const clear = () => timers.forEach((_, code) => release(code));
    const keyup = (event: KeyboardEvent) => release(event.code);
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
    };
  }, [act, inProgress, playing]);

  return (
    <section className={styles.shell}>
      <header className={styles.heading}>
        <h1>Тетрис</h1>
        {state && !state.over && (
          <Button size="sm" variant="secondary" onPress={() => setPaused(value => !value)}>
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
            {paused ? 'Продолжить' : 'Пауза'}
          </Button>
        )}
      </header>
      <div className={styles.tetrisLayout}>
        <dl className={styles.stats}>
          <div><dt>Очки</dt><dd>{(state?.score ?? 0).toLocaleString('ru-RU')}</dd></div>
          <div><dt>Уровень</dt><dd>{level(state?.lines ?? 0)}</dd></div>
          <div><dt>Линии</dt><dd>{state?.lines ?? 0}</dd></div>
        </dl>
        <div className={styles.fieldWrap}>
          <Field state={state} />
          {!playing && (
            <div className={styles.fieldOverlay}>
              {!state ? <Button onPress={start}>Играть</Button> : paused ? (
                <Button onPress={() => setPaused(false)}>Продолжить</Button>
              ) : (
                <>
                  <h2>Партия окончена</h2>
                  <p>{state.score.toLocaleString('ru-RU')} очков</p>
                  <span role="status">
                    {save === 'record' ? 'Личный рекорд!' : save === 'pending' ? 'Сохраняем…' :
                      save === 'error' ? 'Результат не сохранился' : ''}
                  </span>
                  {save === 'error' && <Button size="sm" variant="secondary" onPress={() => void submit(state.score)}>Повторить отправку</Button>}
                  <Button onPress={start} isDisabled={save === 'pending'}>Играть снова</Button>
                </>
              )}
            </div>
          )}
        </div>
        <div className={styles.pieces}>
          <div><h2>Запас</h2><MiniPiece kind={state?.held ?? null} /></div>
          <div><h2>Дальше</h2>{state ? state.queue.slice(0, 5).map((kind, i) => <MiniPiece key={i} kind={kind} />) : <MiniPiece kind={null} />}</div>
        </div>
        <div className={styles.controls} aria-label="Управление Тетрисом">
          {([
            ['left', ArrowLeft, 'Влево'], ['down', ArrowDown, 'Вниз'], ['right', ArrowRight, 'Вправо'],
            ['rotate', ArrowRotateRight, 'Повернуть'], ['drop', ArrowDownToLine, 'Сбросить'],
          ] as const).map(([action, Icon, label]) => (
            <Button key={action} isIconOnly variant="secondary" aria-label={label} isDisabled={!playing} onPress={() => act(action)}>
              <Icon aria-hidden />
            </Button>
          ))}
          <Button variant="secondary" isDisabled={!playing || !state?.canHold} onPress={() => act('hold')}>Запас</Button>
        </div>
        <p className={styles.keyboard}>← → сдвиг · ↓ вниз · ↑ / Z поворот · Пробел сброс · C запас · Esc пауза</p>
        <Leaderboard game="tetris" />
      </div>
    </section>
  );
}
