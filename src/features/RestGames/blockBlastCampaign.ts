import {
  BOARD_SIZE,
  applyBlastPiece,
  firstPlacement,
  pieceFits,
  shape,
  type BlastPiece,
  type BlastState,
} from './blockBlast';

export const CAMPAIGN_LEVELS = 100;
export type BlastBonus = 'bomb' | 'rocket';
export type RocketAxis = 'row' | 'column';

export type CampaignState = BlastState & {
  level: number;
  goal: number;
  rocketAxis: RocketAxis;
  bombs: number;
  rockets: number;
  won: boolean;
  lastBonus: BlastBonus | null;
  remainingPieces: number;
  reserve: BlastPiece[][];
};

const bands = [
  [['A..B...C'], ['AA.B...C'], ['AA.BB..C'], ['A..BB.CC']],
  [
    ['AA..BB..', 'A...B.CC'],
    ['.AAA..B.', '..AC.BB.'],
    ['AA..B.CC', 'AA..B..C'],
    ['AA.BBB.C', '.A...BCC'],
    ['.AA..B.C', 'AA..BB.C'],
    ['A...BB.C', 'AAA..BCC'],
  ],
  [
    ['AA..B..C', '.A.BB.CC', '.A..B..C'],
    ['AAA....C', 'A..BBB.C', 'A...B..C'],
    ['AA.BB.CC', 'AA..B..C', 'A...B..C'],
    ['AA...BCC', '.AA.BB.C', '.A..B..C'],
    ['AAA..BCC', 'AA..BB.C', 'A....B.C'],
    ['.AA.BBBC', '.AA..BCC', 'AA...B.C'],
  ],
];

const letters = ['A', 'B', 'C'];
const colors = ['lime', 'rose', 'gold'] as const;
const fixedColors = ['mint', 'blue', 'violet'] as const;
const milestones = [4, 18, 42, 64, 82];
const repairPiece = shape('mint', '#');
type Cell = [column: number, row: number];

function plannedPiece(cells: Cell[], color: (typeof colors)[number]) {
  const column = Math.min(...cells.map(([x]) => x));
  const row = Math.min(...cells.map(([, y]) => y));
  const right = Math.max(...cells.map(([x]) => x));
  const bottom = Math.max(...cells.map(([, y]) => y));
  const pattern = Array.from({ length: bottom - row + 1 }, (_, y) =>
    Array.from({ length: right - column + 1 }, (_, x) =>
      cells.some(([cx, cy]) => cx === column + x && cy === row + y) ? '#' : '.',
    ).join(''),
  );
  return { piece: shape(color, ...pattern), column, row };
}

function planLevel(level: number) {
  let seed = Math.imul(level, 0x9e3779b1) >>> 0;
  function pickIndex(limit: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * limit);
  }

  const goal = 1 + milestones.filter((milestone) => level >= milestone).length;
  const heights =
    goal > 3
      ? [goal === 4 ? 2 : 3, goal === 6 ? 3 : 2]
      : goal === 3 && level >= 26
        ? [2, 1]
        : [goal];
  const isVerticalTurn = level >= 4 && pickIndex(2) === 1;
  const isFlipped = pickIndex(2) === 1;
  const spare = BOARD_SIZE - goal;
  const top = level === 1 ? 4 : pickIndex(spare + 1);
  const gap = heights.length > 1 ? pickIndex(spare - top + 1) : 0;
  const board: BlastState['board'] = Array(BOARD_SIZE ** 2).fill(null);
  const reservedRows = new Set<number>();
  const rotateCoordinate = (x: number, y: number): Cell => {
    const column = isFlipped ? BOARD_SIZE - 1 - x : x;
    return isVerticalTurn ? [y, column] : [column, y];
  };

  let offset = top;
  const hands = heights.map((height, handIndex) => {
    const options = bands[height - 1];
    const pattern = options[level <= 3 ? level - 1 : pickIndex(options.length)];
    const cells: Cell[][] = [[], [], []];
    pattern.forEach((line, row) => {
      reservedRows.add(offset + row);
      [...line].forEach((symbol, column) => {
        const [x, y] = rotateCoordinate(column, offset + row);
        const index = letters.indexOf(symbol);
        if (index === -1) {
          board[y * BOARD_SIZE + x] = fixedColors[(row + handIndex + level) % fixedColors.length];
        } else {
          cells[index].push([x, y]);
        }
      });
    });
    offset += height + gap;
    const hand = cells.map((positions, index) =>
      plannedPiece(positions, colors[(index + handIndex) % colors.length]),
    );
    const swap = pickIndex(hand.length);
    [hand[0], hand[swap]] = [hand[swap], hand[0]];
    return hand;
  });

  const openRows = Array.from({ length: BOARD_SIZE }, (_, row) => row).filter(
    (row) => !reservedRows.has(row),
  );
  if (openRows.length > 0) {
    openRows.splice(pickIndex(openRows.length), 1);
  }
  const obstacles = openRows.flatMap((row) => {
    const skip = pickIndex(BOARD_SIZE);
    return Array.from({ length: BOARD_SIZE - 1 }, (_, index) =>
      rotateCoordinate(index >= skip ? index + 1 : index, row),
    );
  });
  const clutter = Math.min(obstacles.length, Math.floor((level - 1) / 8));
  for (let index = 0; index < clutter; index++) {
    const [[x, y]] = obstacles.splice(pickIndex(obstacles.length), 1);
    board[y * BOARD_SIZE + x] = fixedColors[2];
  }

  const rocketAxis: RocketAxis = isVerticalTurn ? 'column' : 'row';
  return { board, hands, goal, seed, rocketAxis };
}

export function startCampaign(level: number): CampaignState {
  const selected = Number.isFinite(level)
    ? Math.max(1, Math.min(CAMPAIGN_LEVELS, Math.trunc(level)))
    : 1;
  const { board, hands, goal, seed, rocketAxis } = planLevel(selected);
  const [pieces, ...reserve] = hands.map((hand) => hand.map(({ piece }) => piece));
  if (selected < milestones[0]) {
    reserve.push([repairPiece, repairPiece, repairPiece]);
  }
  return {
    board,
    pieces,
    reserve,
    goal,
    rocketAxis,
    seed,
    level: selected,
    remainingPieces: pieces.length + reserve.reduce((count, hand) => count + hand.length, 0),
    bombs: 1,
    rockets: selected >= 4 ? 1 : 0,
    won: false,
    lastBonus: null,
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

function finishTurn(state: CampaignState): CampaignState {
  const won = state.lines >= state.goal;
  const canPlace = state.pieces.some(
    (piece) => piece && firstPlacement(state.board, piece) >= 0,
  );
  const canUseBonus =
    (state.rockets > 0 || (state.bombs > 0 && state.remainingPieces > 0)) &&
    state.board.some(Boolean);
  return { ...state, won, over: won || (!canPlace && !canUseBonus) };
}

export function placeCampaign(
  state: CampaignState,
  slot: number,
  column: number,
  row: number,
): CampaignState {
  const piece = state.pieces[slot];
  if (
    state.over ||
    !piece ||
    !Number.isInteger(column) ||
    !Number.isInteger(row) ||
    !pieceFits(state.board, piece, column, row)
  ) {
    return state;
  }

  const { board, cleared, lines } = applyBlastPiece(state.board, piece, column, row);
  const total = state.lines + lines;
  const nextMovesSinceClear = lines > 0 ? 0 : state.movesSinceClear + 1;
  const combo = lines > 0 ? state.combo + 1 : nextMovesSinceClear >= 3 ? 0 : state.combo;
  const pieces = state.pieces.map((candidate, index) => (index === slot ? null : candidate));
  const refill =
    pieces.every((candidate) => candidate === null) &&
    state.reserve.length > 0 &&
    total < state.goal;
  const rocketEarned = state.level >= 4 && lines > 0 && combo > 0 && combo % 2 === 0;
  return finishTurn({
    ...state,
    board,
    cleared,
    combo,
    movesSinceClear: nextMovesSinceClear,
    lines: total,
    lastBonus: null,
    pieces: refill ? state.reserve[0] : pieces,
    reserve: refill ? state.reserve.slice(1) : state.reserve,
    round: state.round + Number(refill),
    move: state.move + 1,
    remainingPieces: state.remainingPieces - 1,
    score: state.score + piece.cells.length + 10 * lines * (lines + Math.max(1, combo) - 1),
    bombs: Math.min(2, state.bombs + Number(lines >= 2)),
    rockets: Math.min(2, state.rockets + Number(rocketEarned)),
  });
}

export function bonusCells(
  state: CampaignState,
  bonus: BlastBonus,
  column: number,
  row: number,
): number[] {
  if (
    state.over ||
    !Number.isInteger(column) ||
    !Number.isInteger(row) ||
    column < 0 ||
    row < 0 ||
    column >= BOARD_SIZE ||
    row >= BOARD_SIZE
  ) {
    return [];
  }
  if (bonus === 'rocket') {
    if (state.rockets <= 0) {
      return [];
    }
    return state.rocketAxis === 'column'
      ? Array.from({ length: BOARD_SIZE }, (_, index) => index * BOARD_SIZE + column)
      : Array.from({ length: BOARD_SIZE }, (_, index) => row * BOARD_SIZE + index);
  }
  if (state.bombs === 0 || state.remainingPieces === 0) return [];

  const affected: number[] = [];
  for (let y = Math.max(0, row - 1); y <= Math.min(BOARD_SIZE - 1, row + 1); y++) {
    for (let x = Math.max(0, column - 1); x <= Math.min(BOARD_SIZE - 1, column + 1); x++) {
      affected.push(y * BOARD_SIZE + x);
    }
  }
  return affected;
}

export function applyCampaignBonus(
  state: CampaignState,
  bonus: BlastBonus,
  column: number,
  row: number,
): CampaignState {
  const cleared = bonusCells(state, bonus, column, row).filter(
    (index) => state.board[index] !== null,
  );
  if (cleared.length === 0) return state;

  const board = [...state.board];
  for (const index of cleared) board[index] = null;
  const isRocket = bonus === 'rocket';
  return finishTurn({
    ...state,
    board,
    cleared,
    combo: 0,
    movesSinceClear: 0,
    lastBonus: bonus,
    lines: state.lines + Number(isRocket),
    move: state.move + 1,
    score: state.score + cleared.length + (isRocket ? 10 : 0),
    bombs: state.bombs - Number(!isRocket),
    rockets: state.rockets - Number(isRocket),
  });
}
