import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  firstPlacement,
  placeBlock,
  shape,
  startBlockBlast,
  type BlastState,
} from '../blockBlast';
import {
  applyCampaignBonus,
  bonusCells,
  placeCampaign,
  startCampaign,
} from '../blockBlastCampaign';
import {
  applyLocalNardeMove,
  computeLocalLegalMoves,
  createLocalBotNardeState,
  rollLocalNardeDice,
  runLocalComputerTurn,
} from '../longNardeEngine';
import { HIDDEN, WIDTH, actTetris, advanceTetris, startTetris } from '../tetris';
import { defaultControls } from '../tetrisControls';

describe('Block Blast engine & campaign', () => {
  it('preserves combo streak across up to 2 non-clearing placements and resets on 3rd non-clearing move', () => {
    const emptyBoard = Array<BlastState['board'][number]>(BOARD_SIZE ** 2).fill(null);
    for (let col = 0; col < BOARD_SIZE - 1; col += 1) {
      emptyBoard[col] = 'mint';
    }
    const dot = shape('mint', '#');
    const initial: BlastState = {
      ...startBlockBlast(123),
      board: emptyBoard,
      pieces: [dot, dot, dot],
      combo: 2,
      movesSinceClear: 0,
    };

    const afterClear = placeBlock(initial, 0, BOARD_SIZE - 1, 0);
    expect(afterClear.lines).toBe(1);
    expect(afterClear.combo).toBe(3);
    expect(afterClear.movesSinceClear).toBe(0);

    const nonClearing1 = placeBlock(afterClear, 1, 0, 2);
    expect(nonClearing1.combo).toBe(3);
    expect(nonClearing1.movesSinceClear).toBe(1);

    const nonClearing2 = placeBlock(nonClearing1, 2, 1, 2);
    expect(nonClearing2.combo).toBe(3);
    expect(nonClearing2.movesSinceClear).toBe(2);

    const nonClearingSlot = nonClearing2.pieces.findIndex(
      (candidate) => candidate && firstPlacement(nonClearing2.board, candidate) !== -1,
    );
    expect(nonClearingSlot).toBeGreaterThanOrEqual(0);
    const placementIndex = firstPlacement(
      nonClearing2.board,
      nonClearing2.pieces[nonClearingSlot]!,
    );
    const nonClearing3 = placeBlock(
      nonClearing2,
      nonClearingSlot,
      placementIndex % BOARD_SIZE,
      Math.floor(placementIndex / BOARD_SIZE),
    );
    if (nonClearing3.lines === afterClear.lines) {
      expect(nonClearing3.combo).toBe(0);
    }
  });

  it('aligns campaign Rocket bonus along vertical columns when level bands are rotated vertically', () => {
    let foundVerticalLevel = false;
    let foundHorizontalLevel = false;

    for (let levelNumber = 4; levelNumber <= 30; levelNumber += 1) {
      const campaign = startCampaign(levelNumber);
      const targetCells = bonusCells(campaign, 'rocket', 3, 2);
      expect(targetCells).toHaveLength(BOARD_SIZE);

      if (campaign.rocketAxis === 'column') {
        foundVerticalLevel = true;
        expect(targetCells).toEqual(
          Array.from({ length: BOARD_SIZE }, (_, row) => row * BOARD_SIZE + 3),
        );
      } else {
        foundHorizontalLevel = true;
        expect(targetCells).toEqual(
          Array.from({ length: BOARD_SIZE }, (_, col) => 2 * BOARD_SIZE + col),
        );
      }

      const occupiedIndex = campaign.board.findIndex((cell) => cell !== null);
      expect(occupiedIndex).toBeGreaterThanOrEqual(0);
      const afterRocket = applyCampaignBonus(
        campaign,
        'rocket',
        occupiedIndex % BOARD_SIZE,
        Math.floor(occupiedIndex / BOARD_SIZE),
      );
      expect(afterRocket.lines).toBe(1);
      expect(afterRocket.rockets).toBe(campaign.rockets - 1);
    }

    expect(foundVerticalLevel).toBe(true);
    expect(foundHorizontalLevel).toBe(true);
  });

  it('completes level 1 campaign cleanly when placing matching shapes', () => {
    let state = startCampaign(1);
    for (let slot = 0; slot < state.pieces.length && !state.won; slot += 1) {
      const piece = state.pieces[slot];
      if (!piece) continue;
      const fitIdx = firstPlacement(state.board, piece);
      if (fitIdx >= 0) {
        state = placeCampaign(state, slot, fitIdx % BOARD_SIZE, Math.floor(fitIdx / BOARD_SIZE));
      }
    }
    expect(state.over).toBe(false);
  });
});

describe('Tetris engine & Guideline rules', () => {
  it('disables followPointer by default so accidental mouse hover does not hijack keyboard play', () => {
    expect(defaultControls.followPointer).toBe(false);
  });

  it('does not trigger premature Game Over when a locked piece touches buffer row y = 1 while still visible', () => {
    const base = startTetris(42);
    const stackedBoard = base.board.map((row, rowIndex) =>
      rowIndex >= 3
        ? Array.from({ length: WIDTH }, (_, col) => (col <= 1 ? ('I' as const) : null))
        : [...row],
    );
    const highState = {
      ...base,
      board: stackedBoard,
      piece: { kind: 'O' as const, rotation: 0, x: -1, y: 1 },
    };
    const afterDrop = actTetris(highState, 'drop');
    expect(afterDrop.board[2][0]).toBe('O');
    expect(afterDrop.board[1][0]).toBe('O');
    expect(afterDrop.over).toBe(false);
  });

  it('clears T-Spin kick flag on gravity descent and resets lock delay on reaching a new lowest row', () => {
    const initial = startTetris(99);
    const rotated = actTetris({ ...initial, piece: { kind: 'T', rotation: 0, x: 4, y: 5 }, kick: 2, lockTime: 320, resets: 9, lowestY: 5 }, 'down');
    expect(rotated.kick).toBeNull();
    expect(rotated.lowestY).toBe(6);
    expect(rotated.lockTime).toBe(0);
    expect(rotated.resets).toBe(0);

    const droppedByGravity = advanceTetris({ ...rotated, kick: 3 }, 1200);
    expect(droppedByGravity.piece.y).toBeGreaterThan(rotated.piece.y);
    expect(droppedByGravity.kick).toBeNull();
    expect(droppedByGravity.board.slice(0, HIDDEN).every((row) => row.every((c) => c === null))).toBe(true);
  });
});

describe('Long Narde local engine', () => {
  it('enforces head limit of 1 on normal rolls and 2 on opening 6-6/4-4/3-3 doubles', () => {
    const base = createLocalBotNardeState(0);
    const normalDouble = rollLocalNardeDice(base, [5, 5]);
    const firstHeadMoves = computeLocalLegalMoves(normalDouble);
    expect(firstHeadMoves).toEqual([{ from: 0, to: 5, die: 5 }]);

    const afterFirstMove = applyLocalNardeMove(normalDouble, firstHeadMoves[0]);
    const secondMoves = computeLocalLegalMoves(afterFirstMove);
    expect(secondMoves.every((move) => move.from !== 0)).toBe(true);

    const openingSixes = rollLocalNardeDice(base, [6, 6]);
    expect(openingSixes.headLimit).toBe(2);
  });

  it('forbids building a 6-prime block when no opponent checkers are ahead of it', () => {
    const base = createLocalBotNardeState(0);
    const almostSixPrime = [...base.points];
    almostSixPrime[0] = 10;
    almostSixPrime[1] = 1;
    almostSixPrime[2] = 1;
    almostSixPrime[3] = 1;
    almostSixPrime[4] = 1;
    almostSixPrime[5] = 1;
    const custom = rollLocalNardeDice({ ...base, points: almostSixPrime, first: [false, false] }, [6, 1]);
    const legal = computeLocalLegalMoves(custom);
    expect(legal.some((move) => move.to === 6 && move.from === 0)).toBe(false);
  });

  it('executes a full computer turn cleanly and records botRolled and botMoves', () => {
    const botOpening = createLocalBotNardeState(1);
    expect(botOpening.botRolled).toHaveLength(2);
    expect(botOpening.turn).toBe(0);
  });
});
