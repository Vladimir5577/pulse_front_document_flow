import { createSelector } from '@reduxjs/toolkit';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { flattenBoardCards } from '@/features/Projects/utils/boardCards';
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

// Поколоночный кэш фильтра «Мои задачи»: пока исходный массив колонки не
// изменился (см. переиспользование идентичности в boardCardsByColumnReplaced),
// отфильтрованный массив тоже сохраняет идентичность — memo(KanbanColumn)
// не ре-рендерит незатронутые колонки.
let filterCacheUserId: number | null = null;
let filterCache = new WeakMap<KanbanItem[], KanbanItem[]>();

export const selectVisibleCardsByColumnId = createSelector(
  [selectBoardData, selectOnlyMyTasks, selectCurrentUserId],
  (board, onlyMyTasks, currentUserId) => {
    if (!board) return EMPTY_CARDS_BY_COLUMN;

    if (!onlyMyTasks || currentUserId == null) {
      return board.cardsByColumnId;
    }

    if (filterCacheUserId !== currentUserId) {
      filterCacheUserId = currentUserId;
      filterCache = new WeakMap();
    }

    const result: Record<string, KanbanItem[]> = {};
    for (const [columnId, cards] of Object.entries(board.cardsByColumnId)) {
      let filtered = filterCache.get(cards);
      if (!filtered) {
        filtered = cards.filter((card) =>
          card.assignees.some((assignee) => assignee.id === currentUserId),
        );
        filterCache.set(cards, filtered);
      }
      result[columnId] = filtered;
    }
    for (const column of board.columns) {
      result[String(column.id)] ??= [];
    }
    return result;
  },
);
