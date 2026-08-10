import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  BoardCardDetail,
  BoardColumn,
  BoardViewFilters,
  KanbanItem,
  ProjectBoardDetail,
} from '@/types/features/projects';

const initialBoardViewFilters: BoardViewFilters = {
  onlyMyTasks: false,
};

export const projectsBoardViewInitialState = {
  data: null as ProjectBoardDetail | null,
  loading: false,
  error: null as string | null,
  filters: initialBoardViewFilters,
  openSubtasksCardId: null as number | null,
  pendingTaskMenuId: null as number | null,
};

/**
 * Вставляет карточку в плоский массив items на правильное место внутри её колонки
 * (по status + position). Порядок массива = визуальный порядок доски, поэтому
 * любое изменение позиции должно отражаться именно перестановкой в массиве.
 */
export function insertItemByPosition(items: KanbanItem[], item: KanbanItem): void {
  const firstGreaterIndex = items.findIndex(
    (it) => it.status === item.status && it.position > item.position,
  );
  if (firstGreaterIndex !== -1) {
    items.splice(firstGreaterIndex, 0, item);
    return;
  }

  const lastSameStatusIndex = [...items].reverse().findIndex((it) => it.status === item.status);
  if (lastSameStatusIndex !== -1) {
    const insertIndex = items.length - lastSameStatusIndex;
    items.splice(insertIndex, 0, item);
    return;
  }

  items.push(item);
}

const projectsBoardViewSlice = createSlice({
  name: 'projectsBoardView',
  initialState: projectsBoardViewInitialState,
  reducers: {
    boardViewFetch(state) {
      state.loading = true;
      state.error = null;
      state.openSubtasksCardId = null;
      state.pendingTaskMenuId = null;
    },
    boardViewFetched(state, action: PayloadAction<ProjectBoardDetail>) {
      state.loading = false;
      state.data = action.payload;
    },
    boardViewFetchError(state, action: PayloadAction<{ message: string }>) {
      state.loading = false;
      state.error = action.payload.message;
    },
    resetBoardView(state) {
      state.data = projectsBoardViewInitialState.data;
      state.loading = projectsBoardViewInitialState.loading;
      state.error = projectsBoardViewInitialState.error;
      state.filters = projectsBoardViewInitialState.filters;
      state.openSubtasksCardId = projectsBoardViewInitialState.openSubtasksCardId;
      state.pendingTaskMenuId = projectsBoardViewInitialState.pendingTaskMenuId;
    },
    boardViewFiltersChanged(state, action: PayloadAction<Partial<BoardViewFilters>>) {
      state.filters = { ...state.filters, ...action.payload };
    },
    boardOpenSubtasksCardIdSet(state, action: PayloadAction<number | null>) {
      state.openSubtasksCardId = action.payload;
    },
    boardPendingTaskMenuIdSet(state, action: PayloadAction<number | null>) {
      state.pendingTaskMenuId = action.payload;
    },
    /** Полная замена массива columns — порядок диктует UI. */
    boardColumnsReplaced(state, action: PayloadAction<ProjectBoardDetail['columns']>) {
      const board = state.data;
      if (!board) return;
      board.columns = action.payload;
    },
    /** Точечное обновление полей колонки. */
    boardColumnPatched(
      state,
      action: PayloadAction<{
        column: { id: number; position?: number; title?: string; headerColor?: string };
      }>,
    ) {
      const board = state.data;
      if (!board) return;

      const index = board.columns.findIndex((col) => col.id === action.payload.column.id);
      if (index === -1) return;

      board.columns[index] = { ...board.columns[index], ...action.payload.column };
    },
    boardColumnRemoved(state, action: PayloadAction<number>) {
      const board = state.data;
      if (!board) return;
      board.columns = board.columns.filter((col) => col.id !== action.payload);
      board.items = board.items.filter((item) => Number(item.status) !== action.payload);
    },
    boardColumnAdded(state, action: PayloadAction<BoardColumn>) {
      const board = state.data;
      if (!board) return;
      board.columns.push(action.payload);
    },
    /** Полная замена массива items — порядок диктует UI. */
    boardItemsReplaced(state, action: PayloadAction<KanbanItem[]>) {
      const board = state.data;
      if (!board) return;

      // Payload задаёт порядок/позиции, но кэш подзадач живёт только в Redux:
      // при drag-and-drop сюда прилетают копии из useKanban, где subtasks
      // отсутствуют или устарели (их не сравнивает itemNeedsUpdate). Переносим
      // кэш из текущих items, чтобы он не терялся и не откатывался.
      const prevSubtasksById = new Map<number, KanbanItem['subtasks']>();
      for (const item of board.items) {
        if (item.subtasks != null) prevSubtasksById.set(item.id, item.subtasks);
      }

      board.items = action.payload.map((item) => {
        const prevSubtasks = prevSubtasksById.get(item.id);
        return prevSubtasks ? { ...item, subtasks: prevSubtasks } : item;
      });
    },
    /** Точечное обновление полей карточки. При наличии position в патче — переставляет карточку. */
    boardCardPatched(
      state,
      action: PayloadAction<{
        card: Partial<KanbanItem> &
          Partial<
            Pick<
              BoardCardDetail,
              | 'columnId'
              | 'columnTitle'
              | 'comments'
              | 'attachments'
              | 'subtasks'
              | 'completedAt'
              | 'completedBy'
            >
          > & {
            id: number;
          };
      }>,
    ) {
      const { card } = action.payload;
      const board = state.data;
      if (!board) return;

      const index = board.items.findIndex((it) => it.id === card.id);
      if (index === -1) return;

      const merged = { ...board.items[index], ...card };

      // position в патче шлёт только перемещение (move). Тогда карточку нужно не
      // просто обновить на месте, а переставить в массиве по (status, position) —
      // визуальный порядок внутри колонки определяется порядком массива items.
      if (card.position !== undefined) {
        board.items.splice(index, 1);
        insertItemByPosition(board.items, merged);
      } else {
        board.items[index] = merged;
      }
    },
    /** Добавляет карточку в items с учётом position внутри её колонки. */
    boardItemAdded(state, action: PayloadAction<KanbanItem>) {
      const board = state.data;
      if (!board) return;
      insertItemByPosition(board.items, action.payload);
    },
    /** Удаляет карточку из плоского списка items. */
    boardItemRemoved(state, action: PayloadAction<number>) {
      const board = state.data;
      if (!board) return;
      board.items = board.items.filter((it) => it.id !== action.payload);

      if (state.openSubtasksCardId === action.payload) {
        state.openSubtasksCardId = null;
      }
    },
  },
});

export const {
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  resetBoardView,
  boardViewFiltersChanged,
  boardOpenSubtasksCardIdSet,
  boardPendingTaskMenuIdSet,
  boardColumnsReplaced,
  boardColumnPatched,
  boardColumnRemoved,
  boardColumnAdded,
  boardItemsReplaced,
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
} = projectsBoardViewSlice.actions;

export default projectsBoardViewSlice.reducer;
