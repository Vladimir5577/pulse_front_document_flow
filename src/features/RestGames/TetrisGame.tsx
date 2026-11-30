'use client';

import { type CSSProperties, type MouseEvent, type PointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowRotateRight, Gear, Pause, Play } from '@gravity-ui/icons';
import { useAppDispatch } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from './Leaderboard';
import {
  HIDDEN, WIDTH, actTetris, advanceTetris, cells, dropDistance, level, preview, startTetris,
  type Kind, type TetrisAction, type TetrisState,
} from './tetris';
import { TetrisControlSettings } from './TetrisControlSettings';
import {
  actionLabels, defaultControls, gameActions, keyLabel, readTetrisControls, saveTetrisControls,
  type MouseAction, type TetrisControls,
} from './tetrisControls';
import styles from './RestGames.module.css';
import inputStyles from './TetrisControls.module.css';

const position = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties;

function aimPiece(state: TetrisState, column: number) {
  const columns = cells(state.piece).map(([x]) => x);
  const offset = Math.round(column - (Math.min(...columns) + Math.max(...columns)) / 2);
  const direction = offset < 0 ? 'left' : 'right';
  let next = state;
  for (let step = 0; step < Math.abs(offset); step++) {
    const shifted = actTetris(next, direction);
    if (shifted === next) break;
    next = shifted;
  }
  return next;
}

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

function Field({ state, playing, field, onPointerMove, onPointerDown, onContextMenu }: {
  state: TetrisState | null;
  playing: boolean;
  field: RefObject<HTMLDivElement | null>;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onContextMenu: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  const ghost = state && !state.over ? dropDistance(state.board, state.piece) : 0;
  const active = state && !state.over ? cells(state.piece) : [];
  return (
    <div ref={field} className={`${styles.field} ${inputStyles.field}`} role="group" aria-label="Игровое поле Тетриса"
      tabIndex={playing ? 0 : -1} onPointerMove={onPointerMove} onPointerDown={onPointerDown} onContextMenu={onContextMenu}>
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
  const [showControls, setShowControls] = useState(false);
  const [controls, setControls] = useState(defaultControls);
  const [save, setSave] = useState<'pending' | 'saved' | 'record' | 'error' | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const fieldWrap = useRef<HTMLDivElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const inProgress = state !== null && !state.over;
  const playing = inProgress && !paused && !showControls;
  const score = state?.over ? state.score : undefined;

  const focusField = useCallback(() => {
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }, []);

  const togglePause = useCallback(() => {
    if (paused) {
      setPaused(false);
      focusField();
    } else {
      setPaused(true);
      requestAnimationFrame(() => resumeButton.current?.focus({ preventScroll: true }));
    }
  }, [focusField, paused]);

  const start = () => {
    setState(startTetris(crypto.getRandomValues(new Uint32Array(1))[0]));
    setPaused(false);
    setSave(null);
    focusField();
  };
  const act = useCallback((action: TetrisAction) => {
    if (playing) setState(current => current && actTetris(current, action));
  }, [playing]);

  const changeControls = (next: TetrisControls) => {
    setControls(next);
    saveTetrisControls(next);
  };

  const pointerColumn = (element: HTMLDivElement, clientX: number) => {
    const bounds = element.getBoundingClientRect();
    return Math.max(0, Math.min(WIDTH - 1, Math.floor((clientX - bounds.left) * WIDTH / bounds.width)));
  };

  const runMouse = (action: MouseAction, element: HTMLDivElement, x: number) => {
    if (action === 'none') return;
    if (action === 'pause') {
      togglePause();
      return;
    }
    const column = action === 'drop' && controls.followPointer ? pointerColumn(element, x) : null;
    setState(current => current && actTetris(column === null ? current : aimPiece(current, column), action));
    field.current?.focus({ preventScroll: true });
  };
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
    if (score === undefined) return;
    if (fieldWrap.current?.contains(document.activeElement)) resultTitle.current?.focus({ preventScroll: true });
    void submit(score);
  }, [score, submit]);

  useEffect(() => { setControls(readTetrisControls()); }, []);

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
    if (!inProgress || showControls) return;
    const timers = new Map<string, number>();
    const release = (code: string) => {
      window.clearTimeout(timers.get(code));
      timers.delete(code);
    };
    const wrap = fieldWrap.current;
    const surface = field.current;
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const action = gameActions.find(action => controls.keys[action].includes(event.code));
      if (action === 'pause' && (event.target === surface || (paused && event.target === resumeButton.current))) {
        event.preventDefault();
        if (!event.repeat) togglePause();
        return;
      }
      if (!playing || event.target !== surface || !action || action === 'pause') return;
      event.preventDefault();
      if (event.repeat) return;
      act(action);
      if (action === 'left' || action === 'right') {
        controls.keys[action === 'left' ? 'right' : 'left'].forEach(release);
      }
      if (action === 'left' || action === 'right' || action === 'down') {
        const repeat = () => {
          act(action);
          timers.set(event.code, window.setTimeout(repeat, action === 'down' ? 36 : 44));
        };
        timers.set(event.code, window.setTimeout(repeat, 145));
      }
    };
    const clear = () => timers.forEach((_, code) => release(code));
    const keyup = (event: KeyboardEvent) => release(event.code);
    wrap?.addEventListener('keydown', keydown);
    surface?.addEventListener('blur', clear);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      wrap?.removeEventListener('keydown', keydown);
      surface?.removeEventListener('blur', clear);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
    };
  }, [act, controls.keys, inProgress, paused, playing, showControls, togglePause]);

  return (
    <section className={`${styles.shell} ${inputStyles.shell}`}>
      <header className={`${styles.heading} ${inputStyles.heading}`}>
        <h1>Тетрис</h1>
        <div className={inputStyles.headerActions}>
          {inProgress && (
            <Button size="sm" variant="secondary" onPress={togglePause}>
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
              {paused ? 'Продолжить' : 'Пауза'}
            </Button>
          )}
          <Button ref={settingsButton} size="sm" variant="secondary" onPress={() => {
            if (playing) setPaused(true);
            setShowControls(true);
          }}><Gear aria-hidden />Управление</Button>
        </div>
      </header>
      {showControls && <TetrisControlSettings controls={controls} onChange={changeControls} onClose={() => {
        setShowControls(false);
        requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
      }} />}
      <div className={`${styles.tetrisLayout} ${inputStyles.layout}`}>
        <dl className={styles.stats}>
          <div><dt>Очки</dt><dd>{(state?.score ?? 0).toLocaleString('ru-RU')}</dd></div>
          <div><dt>Уровень</dt><dd>{level(state?.lines ?? 0)}</dd></div>
          <div><dt>Линии</dt><dd>{state?.lines ?? 0}</dd></div>
        </dl>
        <div ref={fieldWrap} className={styles.fieldWrap}>
          <Field state={state} playing={playing} field={field}
            onPointerMove={event => {
              if (!playing || !controls.followPointer || event.pointerType !== 'mouse') return;
              const column = pointerColumn(event.currentTarget, event.clientX);
              setState(current => current && aimPiece(current, column));
            }}
            onPointerDown={event => {
              if (!playing || event.pointerType !== 'mouse' || event.button !== 0) return;
              runMouse(controls.leftClick, event.currentTarget, event.clientX);
            }}
            onContextMenu={event => {
              if (!playing || event.button !== 2 || controls.rightClick === 'none') return;
              event.preventDefault();
              runMouse(controls.rightClick, event.currentTarget, event.clientX);
            }} />
          {!playing && (
            <div className={styles.fieldOverlay}>
              {!state ? <Button onPress={start}>Играть</Button> : paused ? (
                <Button ref={resumeButton} onPress={togglePause}>Продолжить</Button>
              ) : (
                <>
                  <h2 ref={resultTitle} tabIndex={-1}>Партия окончена</h2>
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
        <div className={styles.controls} role="group" aria-label="Управление Тетрисом">
          {([
            ['left', ArrowLeft, 'Влево'], ['down', ArrowDown, 'Вниз'], ['right', ArrowRight, 'Вправо'],
            ['rotate', ArrowRotateRight, 'Повернуть'], ['drop', ArrowDownToLine, 'Сбросить'],
          ] as const).map(([action, Icon, label]) => (
            <Button key={action} isIconOnly variant="secondary" aria-label={label}
              aria-description={controls.keys[action].map(keyLabel).join(' / ')}
              isDisabled={!playing} onPress={event => { act(action); if (event.pointerType === 'mouse') focusField(); }}>
              <Icon aria-hidden />
            </Button>
          ))}
          <Button variant="secondary" isDisabled={!playing || !state?.canHold} aria-description={controls.keys.hold.map(keyLabel).join(' / ')}
            onPress={event => { act('hold'); if (event.pointerType === 'mouse') focusField(); }}>Запас</Button>
        </div>
        <div className={`${styles.keyboard} ${inputStyles.shortcuts}`}>
          {(['rotate', 'drop', 'hold', 'pause'] as const).map(action => (
            <span key={action}><kbd>{keyLabel(controls.keys[action][0])}</kbd> {actionLabels[action]}</span>
          ))}
          {(controls.leftClick !== 'none' || controls.rightClick !== 'none') && <span className={inputStyles.mouseHint}>
            {controls.leftClick !== 'none' && `ЛКМ · ${actionLabels[controls.leftClick]}`}
            {controls.leftClick !== 'none' && controls.rightClick !== 'none' && ' / '}
            {controls.rightClick !== 'none' && `ПКМ · ${actionLabels[controls.rightClick]}`}
          </span>}
        </div>
        <Leaderboard game="tetris" />
      </div>
    </section>
  );
}
