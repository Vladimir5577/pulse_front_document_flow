'use client';

import {
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@heroui/react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowRotateRight,
  Gear,
  Pause,
  Play,
} from '@gravity-ui/icons';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { Leaderboard } from './Leaderboard';
import { getTetrisBestStorageKey } from './restProgress';
import {
  HIDDEN,
  WIDTH,
  actTetris,
  advanceTetris,
  cells,
  dropDistance,
  level,
  preview,
  startTetris,
  type Kind,
  type TetrisAction,
  type TetrisState,
} from './tetris';
import { TetrisControlSettings } from './TetrisControlSettings';
import {
  actionLabels,
  defaultControls,
  gameActions,
  keyLabel,
  readTetrisControls,
  saveTetrisControls,
  type MouseAction,
  type TetrisControls,
} from './tetrisControls';
import styles from './RestGames.module.css';
import inputStyles from './TetrisControls.module.css';

const position = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties;

function hasVisibleTetrisChange(previous: TetrisState, next: TetrisState): boolean {
  return (
    previous.piece.x !== next.piece.x ||
    previous.piece.y !== next.piece.y ||
    previous.piece.rotation !== next.piece.rotation ||
    previous.piece.kind !== next.piece.kind ||
    previous.score !== next.score ||
    previous.lines !== next.lines ||
    previous.held !== next.held ||
    previous.canHold !== next.canHold ||
    previous.over !== next.over ||
    previous.event.id !== next.event.id ||
    previous.board !== next.board
  );
}

function isInteractiveInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'SELECT' ||
    tagName === 'TEXTAREA' ||
    target.isContentEditable
  );
}

function persistTetrisLocalBest(accountId: number | null | undefined, score: number): void {
  if (score <= 0 || typeof window === 'undefined') {
    return;
  }
  try {
    const storageKey = getTetrisBestStorageKey(accountId);
    const currentBest = Number(window.localStorage.getItem(storageKey) ?? '0');
    const safeBest = Number.isFinite(currentBest) ? Math.max(0, Math.floor(currentBest)) : 0;
    if (score > safeBest) {
      window.localStorage.setItem(storageKey, String(Math.floor(score)));
    }
  } catch {
    return;
  }
}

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

function Field({
  state,
  playing,
  field,
  onPointerMove,
  onPointerDown,
  onContextMenu,
}: {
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
    <div
      ref={field}
      className={`${styles.field} ${inputStyles.field}`}
      role="group"
      aria-label="Игровое поле Тетриса"
      tabIndex={playing ? 0 : -1}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onContextMenu={onContextMenu}
    >
      {state?.board.slice(HIDDEN).flatMap((row, y) =>
        row.map(
          (kind, x) =>
            kind && (
              <i
                className={styles.block}
                data-kind={kind}
                key={`${x}:${y}`}
                style={position(x, y)}
              />
            ),
        ),
      )}
      {ghost > 0 &&
        active.map(
          ([x, y], i) =>
            y + ghost >= HIDDEN && (
              <i
                className={styles.ghost}
                data-kind={state?.piece.kind}
                key={`ghost:${i}`}
                style={position(x, y + ghost - HIDDEN)}
              />
            ),
        )}
      {active.map(
        ([x, y], i) =>
          y >= HIDDEN && (
            <i
              className={styles.block}
              data-kind={state?.piece.kind}
              key={`active:${i}`}
              style={position(x, y - HIDDEN)}
            />
          ),
      )}
      {state?.event.rows
        .filter((y) => y >= HIDDEN)
        .map((y) => (
          <i
            className={styles.lineFlash}
            key={`${state.event.id}:row:${y}`}
            style={position(0, y - HIDDEN)}
          />
        ))}
      {state &&
        state.event.distance > 1 &&
        state.event.landed
          .filter(([, y]) => y >= HIDDEN)
          .map(([x, y]) => (
            <i
              className={styles.dropFlash}
              key={`${state.event.id}:${x}:${y}`}
              style={position(x, y - HIDDEN)}
            />
          ))}
      {state?.event.label && (
        <span className={styles.clearLabel} key={state.event.id}>
          {state.event.label}
        </span>
      )}
    </div>
  );
}

export function TetrisGame() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((storeState) => Boolean(storeState.auth.accessToken));
  const accountId = useAppSelector((storeState) => storeState.auth.user?.id ?? null);
  const [state, setState] = useState<TetrisState | null>(null);
  const liveStateRef = useRef<TetrisState | null>(null);
  const [paused, setPaused] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [controls, setControls] = useState(defaultControls);
  const [save, setSave] = useState<'pending' | 'saved' | 'record' | 'error' | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const fieldWrap = useRef<HTMLDivElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const holdRepeatTimerRef = useRef<number | null>(null);
  const suppressNextPressRef = useRef(false);
  const inProgress = state !== null && !state.over;
  const playing = inProgress && !paused && !showControls;
  const finalScore = state?.over ? state.score : undefined;

  const commitLiveState = useCallback((next: TetrisState | null) => {
    liveStateRef.current = next;
    setState(next);
  }, []);

  const clearTouchRepeatTimer = useCallback(() => {
    if (holdRepeatTimerRef.current !== null) {
      window.clearTimeout(holdRepeatTimerRef.current);
      holdRepeatTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTouchRepeatTimer(), [clearTouchRepeatTimer]);

  const focusField = useCallback(() => {
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }, []);

  const togglePause = useCallback(() => {
    clearTouchRepeatTimer();
    if (paused) {
      setPaused(false);
      focusField();
    } else {
      setPaused(true);
      requestAnimationFrame(() => resumeButton.current?.focus({ preventScroll: true }));
    }
  }, [clearTouchRepeatTimer, focusField, paused]);

  const start = () => {
    clearTouchRepeatTimer();
    const fresh = startTetris(crypto.getRandomValues(new Uint32Array(1))[0]);
    commitLiveState(fresh);
    setPaused(false);
    setSave(null);
    focusField();
  };

  const applyAction = useCallback((action: TetrisAction) => {
    const current = liveStateRef.current;
    if (!current || current.over) return;
    const updated = actTetris(current, action);
    liveStateRef.current = updated;
    if (updated !== current) {
      setState(updated);
    }
  }, []);

  const act = useCallback(
    (action: TetrisAction) => {
      if (playing) {
        applyAction(action);
      }
    },
    [applyAction, playing],
  );

  const changeControls = (next: TetrisControls) => {
    setControls(next);
    saveTetrisControls(next);
  };

  const pointerColumn = (element: HTMLDivElement, clientX: number) => {
    const bounds = element.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(WIDTH - 1, Math.floor(((clientX - bounds.left) * WIDTH) / bounds.width)),
    );
  };

  const runMouse = (action: MouseAction, element: HTMLDivElement, x: number) => {
    if (action === 'none') return;
    if (action === 'pause') {
      togglePause();
      return;
    }
    const current = liveStateRef.current;
    if (!current || current.over) return;
    const column =
      action === 'drop' && controls.followPointer ? pointerColumn(element, x) : null;
    const baseState = column === null ? current : aimPiece(current, column);
    const updated = actTetris(baseState, action);
    commitLiveState(updated);
    field.current?.focus({ preventScroll: true });
  };

  const submit = useCallback(
    async (resultScore: number) => {
      persistTetrisLocalBest(accountId, resultScore);
      if (!isAuthenticated || resultScore <= 0) {
        setSave(null);
        return;
      }
      setSave('pending');
      try {
        const { newRecord } = await dispatch(
          requestLeaderboard({ game: 'tetris', score: resultScore }),
        ).unwrap();
        setSave(newRecord ? 'record' : 'saved');
      } catch {
        setSave('error');
      }
    },
    [accountId, dispatch, isAuthenticated],
  );

  useEffect(() => {
    if (finalScore === undefined) return;
    if (fieldWrap.current?.contains(document.activeElement)) {
      resultTitle.current?.focus({ preventScroll: true });
    }
    void submit(finalScore);
  }, [finalScore, submit]);

  useEffect(() => {
    setControls(readTetrisControls());
  }, []);

  useEffect(() => {
    if (!playing) return;
    let lastTimestamp = performance.now();
    let frameId = 0;

    const stepLoop = (now: number) => {
      const elapsed = Math.min(100, Math.max(0, now - lastTimestamp));
      lastTimestamp = now;
      const current = liveStateRef.current;
      if (current && !current.over) {
        const updated = advanceTetris(current, elapsed);
        liveStateRef.current = updated;
        if (hasVisibleTetrisChange(current, updated)) {
          setState(updated);
        }
      }
      frameId = window.requestAnimationFrame(stepLoop);
    };

    frameId = window.requestAnimationFrame(stepLoop);

    const pauseOnHidden = () => {
      if (document.hidden) {
        setPaused(true);
      }
    };
    const pauseOnWindowBlur = () => {
      setPaused(true);
    };

    document.addEventListener('visibilitychange', pauseOnHidden);
    window.addEventListener('blur', pauseOnWindowBlur);

    return () => {
      window.cancelAnimationFrame(frameId);
      document.removeEventListener('visibilitychange', pauseOnHidden);
      window.removeEventListener('blur', pauseOnWindowBlur);
    };
  }, [playing]);

  useEffect(() => {
    if (!inProgress || showControls) return;
    const timers = new Map<string, number>();
    const release = (code: string) => {
      window.clearTimeout(timers.get(code));
      timers.delete(code);
    };
    const keydown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        isInteractiveInputTarget(event.target)
      ) {
        return;
      }
      const action = gameActions.find((candidate) => controls.keys[candidate].includes(event.code));
      if (!action) {
        return;
      }
      if (action === 'pause') {
        if (paused && event.target instanceof HTMLButtonElement && event.code === 'Space') {
          return;
        }
        event.preventDefault();
        if (!event.repeat) togglePause();
        return;
      }
      if (!playing) return;
      if (
        event.target instanceof HTMLButtonElement &&
        (event.code === 'Space' || event.code === 'Enter')
      ) {
        field.current?.focus({ preventScroll: true });
      }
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
    const clearAllRepeats = () => timers.forEach((_, code) => release(code));
    const keyup = (event: KeyboardEvent) => release(event.code);

    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', clearAllRepeats);
    return () => {
      clearAllRepeats();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clearAllRepeats);
    };
  }, [act, controls.keys, inProgress, paused, playing, showControls, togglePause]);

  const beginRepeatableButtonHold = (action: 'left' | 'right' | 'down') => {
    if (!playing) return;
    clearTouchRepeatTimer();
    suppressNextPressRef.current = true;
    act(action);
    const repeatStep = () => {
      act(action);
      holdRepeatTimerRef.current = window.setTimeout(repeatStep, action === 'down' ? 38 : 46);
    };
    holdRepeatTimerRef.current = window.setTimeout(repeatStep, 150);
  };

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
          <Button
            ref={settingsButton}
            size="sm"
            variant="secondary"
            onPress={() => {
              if (playing) setPaused(true);
              setShowControls(true);
            }}
          >
            <Gear aria-hidden />
            Управление
          </Button>
        </div>
      </header>
      {showControls && (
        <TetrisControlSettings
          controls={controls}
          onChange={changeControls}
          onClose={() => {
            setShowControls(false);
            requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      <div className={`${styles.tetrisLayout} ${inputStyles.layout}`}>
        <dl className={styles.stats}>
          <div>
            <dt>Очки</dt>
            <dd>{(state?.score ?? 0).toLocaleString('ru-RU')}</dd>
          </div>
          <div>
            <dt>Уровень</dt>
            <dd>{level(state?.lines ?? 0)}</dd>
          </div>
          <div>
            <dt>Линии</dt>
            <dd>{state?.lines ?? 0}</dd>
          </div>
        </dl>
        <div ref={fieldWrap} className={styles.fieldWrap}>
          <Field
            state={state}
            playing={playing}
            field={field}
            onPointerMove={(event) => {
              if (!playing || !controls.followPointer || event.pointerType !== 'mouse') return;
              const column = pointerColumn(event.currentTarget, event.clientX);
              const current = liveStateRef.current;
              if (!current || current.over) return;
              const aimed = aimPiece(current, column);
              if (aimed !== current) {
                commitLiveState(aimed);
              }
            }}
            onPointerDown={(event) => {
              if (!playing || event.pointerType !== 'mouse' || event.button !== 0) return;
              runMouse(controls.leftClick, event.currentTarget, event.clientX);
            }}
            onContextMenu={(event) => {
              if (!playing || event.button !== 2 || controls.rightClick === 'none') return;
              event.preventDefault();
              runMouse(controls.rightClick, event.currentTarget, event.clientX);
            }}
          />
          {!playing && (
            <div className={styles.fieldOverlay}>
              {!state ? (
                <Button onPress={start}>Играть</Button>
              ) : paused ? (
                <Button ref={resumeButton} onPress={togglePause}>
                  Продолжить
                </Button>
              ) : (
                <>
                  <h2 ref={resultTitle} tabIndex={-1}>
                    Партия окончена
                  </h2>
                  <p>{state.score.toLocaleString('ru-RU')} очков</p>
                  <span role="status">
                    {save === 'record'
                      ? 'Личный рекорд!'
                      : save === 'pending'
                        ? 'Сохраняем…'
                        : save === 'error'
                          ? 'Результат не сохранился'
                          : ''}
                  </span>
                  {save === 'error' && (
                    <Button size="sm" variant="secondary" onPress={() => void submit(state.score)}>
                      Повторить отправку
                    </Button>
                  )}
                  <Button onPress={start} isDisabled={save === 'pending'}>
                    Играть снова
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
        <div className={styles.pieces}>
          <div>
            <h2>Запас</h2>
            <MiniPiece kind={state?.held ?? null} />
          </div>
          <div>
            <h2>Дальше</h2>
            {state ? (
              state.queue.slice(0, 5).map((kind, i) => <MiniPiece key={i} kind={kind} />)
            ) : (
              <MiniPiece kind={null} />
            )}
          </div>
        </div>
        <div
          className={styles.controls}
          role="group"
          aria-label="Управление Тетрисом"
          onPointerUp={clearTouchRepeatTimer}
          onPointerCancel={clearTouchRepeatTimer}
          onPointerLeave={clearTouchRepeatTimer}
        >
          {(
            [
              ['left', ArrowLeft, 'Влево'],
              ['down', ArrowDown, 'Вниз'],
              ['right', ArrowRight, 'Вправо'],
              ['rotate', ArrowRotateRight, 'Повернуть'],
              ['drop', ArrowDownToLine, 'Сбросить'],
            ] as const
          ).map(([action, Icon, label]) => {
            const isRepeatable = action === 'left' || action === 'right' || action === 'down';
            return (
              <Button
                key={action}
                isIconOnly
                variant="secondary"
                aria-label={label}
                aria-description={controls.keys[action].map(keyLabel).join(' / ')}
                isDisabled={!playing}
                onPointerDown={
                  isRepeatable
                    ? (event) => {
                      if (event.button === 0) {
                        beginRepeatableButtonHold(action);
                      }
                    }
                    : undefined
                }
                onPress={(event) => {
                  if (suppressNextPressRef.current) {
                    suppressNextPressRef.current = false;
                  } else {
                    act(action);
                  }
                  if (event.pointerType === 'mouse') focusField();
                }}
              >
                <Icon aria-hidden />
              </Button>
            );
          })}
          <Button
            variant="secondary"
            isDisabled={!playing || !state?.canHold}
            aria-description={controls.keys.hold.map(keyLabel).join(' / ')}
            onPress={(event) => {
              act('hold');
              if (event.pointerType === 'mouse') focusField();
            }}
          >
            Запас
          </Button>
        </div>
        <div className={`${styles.keyboard} ${inputStyles.shortcuts}`}>
          {(['rotate', 'drop', 'hold', 'pause'] as const).map((action) => (
            <span key={action}>
              <kbd>{keyLabel(controls.keys[action][0])}</kbd> {actionLabels[action]}
            </span>
          ))}
          {(controls.leftClick !== 'none' || controls.rightClick !== 'none') && (
            <span className={inputStyles.mouseHint}>
              {controls.leftClick !== 'none' && `ЛКМ · ${actionLabels[controls.leftClick]}`}
              {controls.leftClick !== 'none' && controls.rightClick !== 'none' && ' / '}
              {controls.rightClick !== 'none' && `ПКМ · ${actionLabels[controls.rightClick]}`}
            </span>
          )}
        </div>
        <Leaderboard game="tetris" />
      </div>
    </section>
  );
}
