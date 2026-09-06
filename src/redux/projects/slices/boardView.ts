import { createSlice, original, type PayloadAction } from '@reduxjs/toolkit';

import {
  findBoardCard,
  insertCardByPosition,
  reuseBoardCard,
} from '@/features/Projects/utils/boardCards';
import type {
  BoardCardDetail,
  BoardCardLabel,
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
    boardLabelsReplaced(state, action: PayloadAction<BoardCardLabel[]>) {
      if (!state.data) return;
      state.data.labels = action.payload;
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
      delete board.cardsByColumnId[String(action.payload)];
      if (board.doneColumnId === action.payload) {
        board.doneColumnId = null;
      }
    },
    boardDoneColumnIdSet(state, action: PayloadAction<number | null>) {
      if (state.data) {
        state.data.doneColumnId = action.payload;
      }
    },
    boardColumnAdded(state, action: PayloadAction<BoardColumn>) {
      const board = state.data;
      if (!board) return;
      board.columns.push(action.payload);
      board.cardsByColumnId[String(action.payload.id)] ??= [];
    },
    /** Полная замена карточек по колонкам — порядок диктует UI. */
    boardCardsByColumnReplaced(
      state,
      action: PayloadAction<ProjectBoardDetail['cardsByColumnId']>,
    ) {
      const board = state.data;
      if (!board) return;

      // Сравнения ссылок должны идти raw-vs-raw: обращение к draft оборачивает
      // вложенные объекты в immer-прокси, и prev === item всегда false — тогда
      // ВСЕ колонки получали бы новые массивы и memo(KanbanColumn) не работал бы.
      const base = original(board.cardsByColumnId) ?? board.cardsByColumnId;

      const prevById = new Map<number, KanbanItem>();
      for (const cards of Object.values(base)) {
        for (const item of cards) {
          prevById.set(item.id, item);
        }
      }

      const next: ProjectBoardDetail['cardsByColumnId'] = {};
      let anyChanged = false;
      for (const [columnKey, cards] of Object.entries(action.payload)) {
        const mapped = cards.map((item) => reuseBoardCard(prevById.get(item.id), item, columnKey));
        const prevArr = base[columnKey] ?? [];
        const identical =
          prevArr.length === mapped.length && prevArr.every((card, index) => card === mapped[index]);
        next[columnKey] = identical ? prevArr : mapped;
        if (!identical) anyChanged = true;
      }

      const sameKeys =
        Object.keys(next).length === Object.keys(base).length &&
        Object.keys(next).every((key) => key in base);
      if (!anyChanged && sameKeys) return;

      board.cardsByColumnId = next;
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

      const found = findBoardCard(board, card.id);
      if (!found) return;

      const merged = { ...found.card, ...card };
      const nextColumnKey =
        card.columnId != null
          ? String(card.columnId)
          : card.status != null
            ? String(card.status)
            : found.columnKey;
      merged.status = nextColumnKey;

      board.cardsByColumnId[found.columnKey].splice(found.index, 1);
      board.cardsByColumnId[nextColumnKey] ??= [];

      // position в патче шлёт только перемещение (move). Тогда карточку нужно не
      // просто обновить на месте, а переставить в колонке по position —
      // визуальный порядок внутри колонки определяется порядком массива.
      if (card.position !== undefined || nextColumnKey !== found.columnKey) {
        insertCardByPosition(board.cardsByColumnId[nextColumnKey], merged);
      } else {
        board.cardsByColumnId[nextColumnKey].splice(found.index, 0, merged);
      }
    },
    /**
     * Сервер перенумеровал колонку (GK-01): позиции изменились у ВСЕХ её карточек,
     * включая те, о которых отдельного события не было. Применяем срез целиком и
     * пересортировываем массив; объекты карточек с той же позицией не пересоздаются.
     */
    boardColumnRebalanced(
      state,
      action: PayloadAction<{ columnKey: string; positions: Array<{ id: number; position: number }> }>,
    ) {
      const board = state.data;
      if (!board) return;
      const cards = board.cardsByColumnId[action.payload.columnKey];
      if (!cards || cards.length === 0) return;

      const positionById = new Map(action.payload.positions.map((item) => [item.id, item.position]));
      let changed = false;
      for (const card of cards) {
        const nextPosition = positionById.get(card.id);
        if (nextPosition !== undefined && card.position !== nextPosition) {
          card.position = nextPosition;
          changed = true;
        }
      }
      if (changed) {
        cards.sort((a, b) => a.position - b.position);
      }
    },
    /** Добавляет карточку в колонку с учётом position. Повторное добавление — no-op. */
    boardItemAdded(state, action: PayloadAction<KanbanItem>) {
      const board = state.data;
      if (!board) return;
      // Идемпотентность: эхо realtime или двойное событие не должны дублировать карточку.
      if (findBoardCard(board, action.payload.id)) return;
      const columnKey = action.payload.status;
      board.cardsByColumnId[columnKey] ??= [];
      insertCardByPosition(board.cardsByColumnId[columnKey], action.payload);
    },
    /** Удаляет карточку из cardsByColumnId. */
    boardItemRemoved(state, action: PayloadAction<number>) {
      const board = state.data;
      if (!board) return;
      const found = findBoardCard(board, action.payload);
      if (found) {
        board.cardsByColumnId[found.columnKey].splice(found.index, 1);
      }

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
  boardLabelsReplaced,
  boardViewFiltersChanged,
  boardOpenSubtasksCardIdSet,
  boardPendingTaskMenuIdSet,
  boardColumnsReplaced,
  boardColumnPatched,
  boardColumnRemoved,
  boardDoneColumnIdSet,
  boardColumnAdded,
  boardCardsByColumnReplaced,
  boardCardPatched,
  boardColumnRebalanced,
  boardItemAdded,
  boardItemRemoved,
} = projectsBoardViewSlice.actions;

export default projectsBoardViewSlice.reducer;
