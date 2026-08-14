import { createSelector } from '@reduxjs/toolkit';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import {
  filterCardsByColumnId,
  flattenBoardCards,
} from '@/features/Projects/utils/boardCards';
import type { RootState } from '../../store';

const EMPTY_BOARD_COLUMNS: BoardColumn[] = [];
const EMPTY_CARDS_BY_COLUMN: Record<string, KanbanItem[]> = {};
const EMPTY_BOARD_ITEMS: KanbanItem[] = [];

export const selectBoardColumns = (state: RootState) =>
  state.projects.boardView.data?.columns ?? EMPTY_BOARD_COLUMNS;

export const selectCardsByColumnId = (state: RootState) =>
  state.projects.boardView.data?.cardsByColumnId ?? EMPTY_CARDS_BY_COLUMN;

const selectBoardData = (state: RootState) => state.projects.boardView.data;
const selectOnlyMyTasks = (state: RootState) => state.projects.boardView.filters.onlyMyTasks;
const selectCurrentUserId = (state: RootState) => state.auth.user?.id ?? null;

/** Плоский список — для поиска/меню. Не использовать в горячем рендере колонок. */
export const selectBoardItems = createSelector([selectCardsByColumnId], (cardsByColumnId) => {
  if (cardsByColumnId === EMPTY_CARDS_BY_COLUMN) return EMPTY_BOARD_ITEMS;
  return flattenBoardCards(cardsByColumnId);
});

export const selectVisibleCardsByColumnId = createSelector(
  [selectBoardData, selectOnlyMyTasks, selectCurrentUserId],
  (board, onlyMyTasks, currentUserId) => {
    if (!board) return EMPTY_CARDS_BY_COLUMN;

    if (!onlyMyTasks || currentUserId == null) {
      return board.cardsByColumnId;
    }

    const filtered = filterCardsByColumnId(board.cardsByColumnId, onlyMyTasks, currentUserId);
    for (const column of board.columns) {
      filtered[String(column.id)] ??= [];
    }
    return filtered;
  },
);
