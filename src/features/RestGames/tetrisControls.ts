import type { TetrisAction } from './tetris';

export type GameAction = TetrisAction | 'pause';
export type MouseAction = 'none' | 'rotate' | 'reverse' | 'drop' | 'hold' | 'pause';

export const actionLabels: Record<GameAction, string> = {
  left: 'Влево',
  right: 'Вправо',
  down: 'Вниз',
  rotate: 'Поворот вправо',
  reverse: 'Поворот влево',
  drop: 'Сброс',
  hold: 'Запас',
  pause: 'Пауза',
};

export const gameActions = Object.keys(actionLabels) as GameAction[];
export const mouseActions: MouseAction[] = ['none', 'rotate', 'reverse', 'drop', 'hold', 'pause'];

export type TetrisControls = {
  keys: Record<GameAction, string[]>;
  leftClick: MouseAction;
  rightClick: MouseAction;
  followPointer: boolean;
};

export const defaultControls: TetrisControls = {
  keys: {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    down: ['ArrowDown'],
    rotate: ['ArrowUp', 'KeyX'],
    reverse: ['KeyZ'],
    drop: ['Space'],
    hold: ['KeyC'],
    pause: ['Escape', 'KeyP'],
  },
  leftClick: 'drop',
  rightClick: 'rotate',
  followPointer: false,
};

const storageKey = 'pulse:tetris:controls';

export function isBinding(code: unknown): code is string {
  return (
    typeof code === 'string' &&
    /^(?:Arrow(?:Left|Right|Up|Down)|Key[A-Z]|(?:Digit|Numpad)[0-9]|Space|Escape|Enter)$/.test(code)
  );
}

export function keyLabel(code: string) {
  const labels: Record<string, string> = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Escape: 'Esc',
    Space: 'Пробел',
    Enter: 'Enter',
  };
  return labels[code] ?? code.replace(/^(?:Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

export function readTetrisControls(): TetrisControls {
  try {
    const stored: Partial<TetrisControls> | null = JSON.parse(
      window.localStorage.getItem(storageKey) ?? 'null',
    );
    if (stored?.keys) {
      const keys = stored.keys;
      const used = new Set<string>();
      const valid = gameActions.every((action) => {
        const codes = keys[action];
        return (
          Array.isArray(codes) &&
          codes.length > 0 &&
          codes.every((code) => {
            if (!isBinding(code) || used.has(code)) return false;
            used.add(code);
            return true;
          })
        );
      });
      if (valid) {
        return {
          keys,
          leftClick:
            stored.leftClick && mouseActions.includes(stored.leftClick)
              ? stored.leftClick
              : defaultControls.leftClick,
          rightClick:
            stored.rightClick && mouseActions.includes(stored.rightClick)
              ? stored.rightClick
              : defaultControls.rightClick,
          followPointer:
            typeof stored.followPointer === 'boolean'
              ? stored.followPointer
              : defaultControls.followPointer,
        };
      }
    }
  } catch {
    return defaultControls;
  }
  return defaultControls;
}

export function saveTetrisControls(controls: TetrisControls) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(controls));
  } catch {
    return;
  }
}
