import { expect, it } from 'vitest';
import { commitBoardReorder } from './boardReorder';
import { computePosition } from './fractionalPosition';

it.each([
  [undefined, undefined, 1],
  [0, undefined, 1],
  [undefined, 4, 2],
  [1, 2, 1.5],
  [0, 0, 0],
] as const)('computes a position between %s and %s', (prev, next, expected) => {
  expect(computePosition(prev, next)).toBe(expected);
});

it('moves boards to either end without changing the original list', () => {
  const boards = [1, 2, 3].map((id) => ({
    id, title: String(id), position: id, updatedAt: null, doneColumnId: null, archivedAt: null,
  }));
  const first = commitBoardReorder(boards, 3, 0);
  const last = commitBoardReorder(boards, 1, 2);
  expect(first?.boards.map(({ id, position }) => [id, position])).toEqual([[3, 0.5], [1, 1], [2, 2]]);
  expect(last?.boards.map(({ id, position }) => [id, position])).toEqual([[2, 2], [3, 3], [1, 4]]);
  expect(boards.map(({ position }) => position)).toEqual([1, 2, 3]);
  expect(commitBoardReorder(boards, 1, 0)).toBeNull();
  expect(commitBoardReorder(boards, 4, 1)).toBeNull();
});
