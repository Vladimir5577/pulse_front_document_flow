export const WIDTH = 10;
export const HEIGHT = 22;
export const HIDDEN = 2;

const kinds = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export type Kind = (typeof kinds)[number];
type Cell = [number, number];
type Board = (Kind | null)[][];
type Piece = { kind: Kind; x: number; y: number; rotation: number };
export type TetrisAction = 'left' | 'right' | 'down' | 'rotate' | 'reverse' | 'drop' | 'hold';

const shapes: Record<Kind, Cell[]> = {
  I: [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
  ],
  O: [
    [1, 0],
    [2, 0],
    [1, 1],
    [2, 1],
  ],
  T: [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
  S: [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
  ],
  Z: [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
  ],
  J: [
    [0, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
  L: [
    [2, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
};

const kicks: Record<string, Cell[]> = {
  '01': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '10': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  '12': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  '21': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '23': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  '32': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '30': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '03': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
};

const lineKicks: Record<string, Cell[]> = {
  '01': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, -1],
    [1, 2],
  ],
  '10': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, 1],
    [-1, -2],
  ],
  '12': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, 2],
    [2, -1],
  ],
  '21': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, -2],
    [-2, 1],
  ],
  '23': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, 1],
    [-1, -2],
  ],
  '32': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, -1],
    [1, 2],
  ],
  '30': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, -2],
    [-2, 1],
  ],
  '03': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, 2],
    [2, -1],
  ],
};

export type TetrisState = {
  board: Board;
  piece: Piece;
  queue: Kind[];
  seed: number;
  held: Kind | null;
  canHold: boolean;
  score: number;
  lines: number;
  combo: number;
  backToBack: boolean;
  gravity: number;
  lockTime: number;
  resets: number;
  lowestY: number;
  kick: number | null;
  over: boolean;
  event: { id: number; rows: number[]; landed: Cell[]; distance: number; label: string };
};

const emptyRow = () => Array<Kind | null>(WIDTH).fill(null);
const spawn = (kind: Kind): Piece => ({ kind, rotation: 0, x: 3, y: 1 });
export const level = (lines: number) => 1 + Math.floor(lines / 10);

export function cells(piece: Piece): Cell[] {
  return shapes[piece.kind].map(([cellX, cellY]) => {
    let rotatedX = cellX;
    let rotatedY = cellY;
    const max = piece.kind === 'I' ? 3 : 2;
    for (let step = 0; piece.kind !== 'O' && step < piece.rotation; step++) {
      [rotatedX, rotatedY] = [max - rotatedY, rotatedX];
    }
    return [rotatedX + piece.x, rotatedY + piece.y];
  });
}

export function preview(kind: Kind): Cell[] {
  return shapes[kind];
}

function filled(board: Board, x: number, y: number) {
  return x < 0 || x >= WIDTH || y >= HEIGHT || (y >= 0 && board[y][x] !== null);
}

function fits(board: Board, piece: Piece) {
  return cells(piece).every(([x, y]) => !filled(board, x, y));
}

export function dropDistance(board: Board, piece: Piece) {
  let distance = 0;
  while (fits(board, { ...piece, y: piece.y + distance + 1 })) distance++;
  return distance;
}

function refill(queue: Kind[], seed: number) {
  if (queue.length >= 6) return { queue, seed };
  const bag = [...kinds];
  for (let index = bag.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swapIndex = Math.floor((seed / 0x100000000) * (index + 1));
    [bag[index], bag[swapIndex]] = [bag[swapIndex], bag[index]];
  }
  return { queue: [...queue, ...bag], seed };
}

export function startTetris(seed: number): TetrisState {
  const initial = refill([], seed);
  const firstPiece = spawn(initial.queue[0]);
  return {
    board: Array.from({ length: HEIGHT }, emptyRow),
    piece: firstPiece,
    queue: initial.queue.slice(1),
    seed: initial.seed,
    held: null,
    canHold: true,
    score: 0,
    lines: 0,
    combo: -1,
    backToBack: false,
    gravity: 0,
    lockTime: 0,
    resets: 0,
    lowestY: firstPiece.y,
    kick: null,
    over: false,
    event: { id: 0, rows: [], landed: [], distance: 0, label: '' },
  };
}

function replacePiece(state: TetrisState, heldPiece?: Kind) {
  const { queue, seed } = refill(heldPiece ? state.queue : state.queue.slice(1), state.seed);
  const piece = spawn(heldPiece ?? state.queue[0]);
  return {
    ...state,
    queue,
    seed,
    piece,
    kick: null,
    gravity: 0,
    lockTime: 0,
    resets: 0,
    lowestY: piece.y,
    over: state.over || !fits(state.board, piece),
  };
}

function spinType(state: TetrisState) {
  if (state.piece.kind !== 'T' || state.kick === null) return '';
  const { x, y, rotation } = state.piece;
  const corners = [
    [0, 0],
    [2, 0],
    [2, 2],
    [0, 2],
  ].map(([dx, dy]) => filled(state.board, x + dx, y + dy));
  if (corners.filter(Boolean).length < 3) return '';
  return state.kick === 4 || (corners[rotation] && corners[(rotation + 1) % 4])
    ? 'T-spin'
    : 'Mini T-spin';
}

function lock(state: TetrisState, distance = 0): TetrisState {
  const landed = cells(state.piece);
  const board = state.board.map((row) => [...row]);
  for (const [x, y] of landed) {
    if (y >= 0) board[y][x] = state.piece.kind;
  }
  const rows = board.flatMap((row, y) => (row.every(Boolean) ? [y] : []));
  const count = rows.length;
  const cleared = [
    ...Array.from({ length: count }, emptyRow),
    ...board.filter((_, y) => !rows.includes(y)),
  ];
  const perfect = count > 0 && cleared.every((row) => row.every((cell) => cell === null));
  const spin = spinType(state);
  const difficult = count === 4 || (count > 0 && Boolean(spin));
  const combo = count ? state.combo + 1 : -1;
  const points =
    spin === 'T-spin'
      ? [400, 800, 1200, 1600][count]
      : spin
        ? [100, 200, 400][Math.min(count, 2)]
        : [0, 100, 300, 500, 800][count];
  const bonus = difficult && state.backToBack;
  const score =
    Math.floor(points * (bonus ? 1.5 : 1)) +
    50 * Math.max(0, combo) +
    (perfect ? [0, 800, 1200, 1800, 2000][count] : 0);
  const label = [
    perfect ? 'Чистое поле' : spin || ['', 'Линия', 'Дубль', 'Тройка', 'Тетрис'][count],
    bonus ? 'B2B' : '',
    combo > 0 ? `комбо ×${combo + 1}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const isLockedOutAbovePlayfield = landed.every(([, y]) => y < HIDDEN);

  return replacePiece({
    ...state,
    board: cleared,
    canHold: true,
    combo,
    backToBack: count ? difficult : state.backToBack,
    score: state.score + score * level(state.lines),
    lines: state.lines + count,
    over: isLockedOutAbovePlayfield,
    event: { id: state.event.id + 1, rows, landed, distance, label },
  });
}

function shift(
  state: TetrisState,
  piece: Piece,
  kick: number | null,
  resetLock: boolean,
): TetrisState {
  if (!fits(state.board, piece)) return state;
  if (piece.y > state.lowestY) {
    return {
      ...state,
      piece,
      kick,
      lowestY: piece.y,
      lockTime: 0,
      resets: 0,
    };
  }
  const grounded = resetLock && !fits(state.board, { ...state.piece, y: state.piece.y + 1 });
  const reset = grounded && state.resets < 15;
  return {
    ...state,
    piece,
    kick,
    lockTime: reset ? 0 : state.lockTime,
    resets: state.resets + Number(reset),
  };
}

export function actTetris(state: TetrisState, action: TetrisAction): TetrisState {
  if (state.over) return state;
  const { piece } = state;
  if (action === 'hold') {
    return state.canHold
      ? replacePiece({ ...state, canHold: false, held: piece.kind }, state.held ?? undefined)
      : state;
  }
  if (action === 'drop') {
    const distance = dropDistance(state.board, piece);
    return lock(
      {
        ...state,
        piece: { ...piece, y: piece.y + distance },
        score: state.score + 2 * distance,
        kick: distance > 0 ? null : state.kick,
      },
      distance,
    );
  }
  if (action === 'rotate' || action === 'reverse') {
    if (piece.kind === 'O') return state;
    const rotation = (piece.rotation + (action === 'rotate' ? 1 : 3)) % 4;
    const offsets = (piece.kind === 'I' ? lineKicks : kicks)[`${piece.rotation}${rotation}`];
    for (const [index, [x, y]] of offsets.entries()) {
      const result = shift(
        state,
        { ...piece, rotation, x: piece.x + x, y: piece.y - y },
        index,
        true,
      );
      if (result !== state) return result;
    }
    return state;
  }
  if (action === 'down') {
    const result = shift(state, { ...piece, y: piece.y + 1 }, null, false);
    return result === state ? state : { ...result, score: state.score + 1, gravity: 0 };
  }
  return shift(state, { ...piece, x: piece.x + (action === 'left' ? -1 : 1) }, null, true);
}

export function advanceTetris(state: TetrisState, elapsed: number): TetrisState {
  if (state.over) return state;
  const speed = Math.max(45, 1000 * 0.8 ** (level(state.lines) - 1));
  const gravity = state.gravity + elapsed;
  const grounded = !fits(state.board, { ...state.piece, y: state.piece.y + 1 });
  if (grounded && state.lockTime + elapsed >= 500) return lock(state);
  const distance =
    gravity >= speed
      ? Math.min(Math.floor(gravity / speed), dropDistance(state.board, state.piece))
      : 0;
  const nextPiece = distance ? { ...state.piece, y: state.piece.y + distance } : state.piece;
  const reachedNewLow = nextPiece.y > state.lowestY;
  return {
    ...state,
    gravity: gravity % speed,
    lockTime: reachedNewLow ? 0 : grounded ? state.lockTime + elapsed : 0,
    resets: reachedNewLow ? 0 : state.resets,
    lowestY: reachedNewLow ? nextPiece.y : state.lowestY,
    kick: distance > 0 ? null : state.kick,
    piece: nextPiece,
  };
}
