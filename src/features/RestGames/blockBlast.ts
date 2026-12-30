export const BOARD_SIZE = 8;
export const LINES_PER_LEVEL = 5;

type Cell = readonly [column: number, row: number];
type Color = 'lime' | 'mint' | 'gold' | 'violet' | 'rose' | 'blue';

export type BlastPiece = {
  cells: readonly Cell[];
  width: number;
  height: number;
  color: Color;
};

export type BlastState = {
  board: (Color | null)[];
  pieces: (BlastPiece | null)[];
  seed: number;
  score: number;
  lines: number;
  combo: number;
  movesSinceClear: number;
  round: number;
  move: number;
  cleared: number[];
  over: boolean;
};

export function shape(color: Color, ...rows: string[]): BlastPiece {
  return {
    color,
    width: rows[0].length,
    height: rows.length,
    cells: rows.flatMap((row, y) =>
      [...row].flatMap((cell, x): Cell[] => (cell === '#' ? [[x, y]] : [])),
    ),
  };
}

const single = shape('mint', '#');
const square = shape('lime', '##', '##');
const pairs = [shape('gold', '##'), shape('gold', '#', '#')];
const triples = [shape('blue', '###'), shape('blue', '#', '#', '#')];
const fours = [shape('mint', '####'), shape('mint', '#', '#', '#', '#')];
const small = [
  single,
  ...pairs,
  ...triples,
  square,
  shape('violet', '##', '#.'),
  shape('violet', '##', '.#'),
  shape('violet', '#.', '##'),
  shape('violet', '.#', '##'),
];
const medium = [
  ...fours,
  shape('gold', '###', '.#.'),
  shape('gold', '.#.', '###'),
  shape('gold', '#.', '##', '#.'),
  shape('gold', '.#', '##', '.#'),
  shape('rose', '.##', '##.'),
  shape('rose', '##.', '.##'),
  shape('rose', '#.', '##', '.#'),
  shape('rose', '.#', '##', '#.'),
];
const large = [
  shape('blue', '#####'),
  shape('blue', '#', '#', '#', '#', '#'),
  shape('lime', '###', '##.'),
  shape('lime', '.##', '###'),
  shape('lime', '###', '###'),
  shape('lime', '##', '##', '##'),
  shape('violet', '###', '#..', '#..'),
  shape('violet', '###', '..#', '..#'),
  shape('violet', '#..', '#..', '###'),
  shape('violet', '..#', '..#', '###'),
  shape('rose', '###', '###', '###'),
];
const standardPieces = [...small, ...medium];
const allPieces = [...standardPieces, ...large];
const openingHands = fours.flatMap((four, axis) => [
  [four, triples[axis], single],
  [four, four, square],
  [triples[axis], pairs[axis], triples[axis]],
]);

const empty = BigInt(0);
const bits = Array.from({ length: BOARD_SIZE ** 2 }, (_, index) => BigInt(1) << BigInt(index));
const lineMasks = Array.from({ length: BOARD_SIZE }, (_, i) => [
  Array.from({ length: BOARD_SIZE }, (_, j) => bits[i * BOARD_SIZE + j]),
  Array.from({ length: BOARD_SIZE }, (_, j) => bits[j * BOARD_SIZE + i]),
])
  .flat()
  .map((line) => line.reduce((mask, cell) => mask | cell, empty));

type Placement = { mask: bigint; lines: bigint[] };
const placements = new Map(
  allPieces.map((piece) => [
    piece,
    bits.flatMap((_, index): Placement[] => {
      const x = index % BOARD_SIZE;
      const y = Math.floor(index / BOARD_SIZE);
      if (x + piece.width > BOARD_SIZE || y + piece.height > BOARD_SIZE) return [];
      const mask = piece.cells.reduce(
        (acc, [dx, dy]) => acc | bits[index + dy * BOARD_SIZE + dx],
        empty,
      );
      return [{ mask, lines: lineMasks.filter((line) => (line & mask) !== empty) }];
    }),
  ]),
);

function occupiedCells(board: BlastState['board']) {
  return board.reduce((mask, cell, index) => (cell === null ? mask : mask | bits[index]), empty);
}

function completeLine(board: bigint, line: bigint) {
  return (board & line) === line;
}

function afterPlacement(board: bigint, placement: Placement) {
  const occupied = board | placement.mask;
  let cleared = empty;
  for (const line of placement.lines) {
    if (completeLine(occupied, line)) cleared |= line;
  }
  return occupied & ~cleared;
}

type Candidate = { piece: BlastPiece; all: Placement[]; starts: Placement[] };
type SearchBudget = { left: number };

function canFinish(board: bigint, second: Candidate, last: Candidate, budget: SearchBudget) {
  for (const move of second.all) {
    if ((board & move.mask) !== empty) continue;
    if (budget.left-- <= 0) return false;
    const occupiedAfterSecond = board | move.mask;
    const next = afterPlacement(board, move);
    if (next === occupiedAfterSecond && last.starts.length === 0) continue;
    for (const finish of last.all) {
      if ((next & finish.mask) !== empty) continue;
      if (budget.left-- <= 0) return false;
      return true;
    }
  }
  return false;
}

function completionRate(board: bigint, hand: Candidate[], budget: SearchBudget) {
  let starts = 0;
  let solutions = 0;
  for (let i = 0; i < hand.length; i++) {
    const first = hand[i];
    const second = hand[(i + 1) % hand.length];
    const third = hand[(i + 2) % hand.length];
    starts += first.starts.length;
    for (const move of first.starts) {
      const next = afterPlacement(board, move);
      if (canFinish(next, second, third, budget) || canFinish(next, third, second, budget)) {
        solutions++;
      }
      if (budget.left <= 0) {
        return starts === 0 ? 0 : solutions / starts;
      }
    }
  }
  return starts === 0 ? 0 : solutions / starts;
}

export const blastLevel = (lines: number) => 1 + Math.floor(lines / LINES_PER_LEVEL);

function deal(seed: number, round: number, board: BlastState['board']) {
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  }
  const pickOption = <T,>(options: readonly T[]) => options[Math.floor(random() * options.length)];
  if (round === 1) {
    const pieces = [...pickOption(openingHands)];
    const first = Math.floor(random() * pieces.length);
    [pieces[0], pieces[first]] = [pieces[first], pieces[0]];
    return { seed, pieces };
  }

  const occupied = occupiedCells(board);
  const candidates = allPieces.map((piece) => {
    const all = placements.get(piece)!;
    return { piece, all, starts: all.filter((move) => (move.mask & occupied) === empty) };
  });
  const challenge = round % 4 === 0;
  const recovery = round > 4 && round % 4 === 1;
  const progress = Math.min(1, (round - 2) / 16);
  const target = recovery ? 1 - progress * 0.22 : 1 - progress * 0.68;
  const largeChance = (round > 2 ? 0.15 + progress * 0.48 : 0) + (challenge ? 0.18 : 0);
  const standard = candidates.slice(0, standardPieces.length);
  const bigger = candidates.slice(standardPieces.length);
  const blocked = challenge ? bigger.filter((candidate) => candidate.starts.length === 0) : [];
  const clearers = blocked.length
    ? standard.filter((candidate) =>
      candidate.starts.some((move) => {
        const next = occupied | move.mask;
        return move.lines.some((line) => completeLine(next, line));
      }),
    )
    : [];

  let best: Candidate[] | undefined;
  let bestDistance = Infinity;
  const maxAttempts = challenge ? 24 : 16;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const hand: Candidate[] = [];
    if (clearers.length && attempt % 3 !== 2) {
      hand.push(pickOption(clearers), pickOption(blocked));
    }
    while (hand.length < 3) {
      const pool = random() < largeChance ? bigger : standard;
      const availablePool = pool.filter((candidate) => !hand.includes(candidate));
      hand.push(pickOption(availablePool.length > 0 ? availablePool : standard));
    }
    const attemptBudget = { left: 16_000 };
    const ratio = completionRate(occupied, hand, attemptBudget);
    if (ratio === 0) continue;
    const needsClear = hand.some((candidate) => candidate.starts.length === 0);
    const distance = challenge
      ? ratio + (needsClear ? 0 : 0.16)
      : Math.abs(ratio - target) + (recovery && needsClear ? 0.15 : 0);
    if (distance < bestDistance) {
      best = hand;
      bestDistance = distance;
      if (distance < (challenge ? 0.1 : 0.045)) break;
    }
  }

  const relief = standard.filter(
    (candidate) => candidate.piece !== single && candidate.starts.length > 0,
  );
  const pieces =
    best?.map((candidate) => candidate.piece) ?? [
      single,
      single,
      relief.length ? pickOption(relief).piece : single,
    ];
  const first = Math.floor(random() * pieces.length);
  [pieces[0], pieces[first]] = [pieces[first], pieces[0]];
  return { seed, pieces };
}

export function startBlockBlast(seed: number): BlastState {
  const board = Array<Color | null>(BOARD_SIZE ** 2).fill(null);
  return {
    ...deal(seed, 1, board),
    board,
    score: 0,
    lines: 0,
    combo: 0,
    movesSinceClear: 0,
    round: 1,
    move: 0,
    cleared: [],
    over: false,
  };
}

export function pieceFits(
  board: BlastState['board'],
  piece: BlastPiece,
  column: number,
  row: number,
) {
  return (
    column >= 0 &&
    row >= 0 &&
    column + piece.width <= BOARD_SIZE &&
    row + piece.height <= BOARD_SIZE &&
    piece.cells.every(([x, y]) => board[(row + y) * BOARD_SIZE + column + x] === null)
  );
}

export function firstPlacement(board: BlastState['board'], piece: BlastPiece) {
  return board.findIndex((_, i) =>
    pieceFits(board, piece, i % BOARD_SIZE, Math.floor(i / BOARD_SIZE)),
  );
}

export function applyBlastPiece(
  field: BlastState['board'],
  piece: BlastPiece,
  column: number,
  row: number,
) {
  const board = [...field];
  for (const [x, y] of piece.cells) board[(row + y) * BOARD_SIZE + column + x] = piece.color;

  const occupied = occupiedCells(board);
  const fullLines = lineMasks.filter((line) => completeLine(occupied, line));
  const clearedMask = fullLines.reduce((mask, line) => mask | line, empty);
  const cleared = bits.flatMap((bit, index) => ((clearedMask & bit) === empty ? [] : [index]));
  const lines = fullLines.length;
  for (const index of cleared) board[index] = null;
  return { board, cleared, lines };
}

export function placeBlock(
  state: BlastState,
  slot: number,
  column: number,
  row: number,
): BlastState {
  const piece = state.pieces[slot];
  if (state.over || !piece || !pieceFits(state.board, piece, column, row)) return state;

  const { board, cleared, lines } = applyBlastPiece(state.board, piece, column, row);

  const remaining = state.pieces.map((candidate, i) => (i === slot ? null : candidate));
  const totalLines = state.lines + lines;
  const refill = remaining.every((candidate) => candidate === null);
  const round = state.round + Number(refill);
  const { seed, pieces } = !refill
    ? { seed: state.seed, pieces: remaining }
    : deal(state.seed, round, board);

  const nextMovesSinceClear = lines > 0 ? 0 : state.movesSinceClear + 1;
  const combo = lines > 0 ? state.combo + 1 : nextMovesSinceClear >= 3 ? 0 : state.combo;

  return {
    board,
    pieces,
    seed,
    lines: totalLines,
    combo,
    movesSinceClear: nextMovesSinceClear,
    round,
    cleared,
    score: state.score + piece.cells.length + 10 * lines * (lines + Math.max(1, combo) - 1),
    move: state.move + 1,
    over: !pieces.some((candidate) => candidate && firstPlacement(board, candidate) !== -1),
  };
}
