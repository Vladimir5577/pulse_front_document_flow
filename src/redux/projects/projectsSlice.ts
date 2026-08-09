import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  ArchivedBoardCard,
  BoardArchiveFilters,
  BoardArchivePagination,
  BoardViewFilters,
  BoardCardActivity,
  BoardCardDetail,
  BoardCardSubtask,
  BoardColumn,
  KanbanItem,
  EditDialogActiveTab,
  ProjectBoard,
  ProjectBoardDetail,
  ProjectDetail,
  ProjectMember,
  ProjectsState,
} from '@/types/features/projects';
import {
  findBoardCard,
  insertCardByPosition,
  emptyCardsByColumnId,
  reuseBoardCard,
} from '@/features/Projects/utils/boardCards';

const initialArchiveFilters: BoardArchiveFilters = {
  title: '',
  description: '',
  dateFrom: '',
  dateTo: '',
};

const initialBoardViewFilters: BoardViewFilters = {
  onlyMyTasks: false,
};

const initialArchiveView: ProjectsState['archiveView'] = {
  projectId: null,
  boardId: null,
  cards: [],
  pagination: null,
  archivedCount: 0,
  filters: initialArchiveFilters,
  page: 1,
  loading: false,
  error: null,
};

const initialCardActivities = {
  items: [] as BoardCardActivity[],
  loading: false,
  loadingMore: false,
  error: null as string | null,
  hasMore: false,
  nextOffset: 0,
  loaded: false,
};

const initialState: ProjectsState = {
  archiveView: initialArchiveView,
  view: {
    data: null,
    loading: false,
    error: null,
    currentBoardId: null,
  },
  boardView: {
    data: null,
    loading: false,
    error: null,
    filters: initialBoardViewFilters,
    openSubtasksCardId: null,
    pendingTaskMenuId: null,
  },
  cardView: {
    cardId: null,
    data: null,
    loading: false,
    error: null,
    activities: initialCardActivities,
  },
  rightsDeniedModalOpen: false,
  editDialogActiveTab: 'comments',
};

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    projectViewFetch: (state) => {
      state.view.loading = true;
      state.view.error = null;
    },
    projectViewFetched: (state, action: PayloadAction<ProjectDetail>) => {
      state.view.loading = false;
      state.view.data = action.payload;
    },
    projectViewFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.view.loading = false;
      state.view.error = action.payload.message;
    },
    projectViewPatched: (
      state,
      action: PayloadAction<{ name: string; description: string | null; updatedAt: string | null }>,
    ) => {
      if (state.view.data) {
        state.view.data.name = action.payload.name;
        state.view.data.description = action.payload.description;
        state.view.data.updatedAt = action.payload.updatedAt;
      }
    },
    projectMembersReplaced: (state, action: PayloadAction<ProjectMember[]>) => {
      if (state.view.data) {
        state.view.data.members = action.payload;
      }
    },
    projectMemberRemoved: (state, action: PayloadAction<number>) => {
      if (state.view.data) {
        state.view.data.members = state.view.data.members.filter(
          (member) => member.userId !== action.payload,
        );
      }
    },
    projectMemberUpdated: (state, action: PayloadAction<ProjectMember>) => {
      if (!state.view.data) {
        return;
      }

      const index = state.view.data.members.findIndex(
        (member) => member.userId === action.payload.userId,
      );

      if (index !== -1) {
        state.view.data.members[index] = action.payload;
      }
    },
    projectBoardAdded: (state, action: PayloadAction<ProjectBoard>) => {
      if (state.view.data) {
        state.view.data.boards.push(action.payload);
      }
    },
    projectBoardRenamed: (state, action: PayloadAction<ProjectBoard>) => {
      const board = state.view.data?.boards.find((b) => b.id === action.payload.id);
      if (board) {
        board.title = action.payload.title;
        board.updatedAt = action.payload.updatedAt;
      }
    },
    projectBoardRemoved: (state, action: PayloadAction<number>) => {
      const deletedBoardId = action.payload;

      if (!state.view.data) {
        return;
      }

      const boards = state.view.data.boards;

      if (state.view.currentBoardId === deletedBoardId) {
        state.cardView = initialState.cardView;
        const deletedIndex = boards.findIndex((board) => board.id === deletedBoardId);
        if (deletedIndex > 0) {
          state.view.currentBoardId = boards[deletedIndex - 1].id;
        } else if (boards.length > 1) {
          state.view.currentBoardId = boards[1].id;
        } else {
          state.view.currentBoardId = null;
        }
      }

      state.view.data.boards = boards.filter((board) => board.id !== deletedBoardId);
    },
    projectBoardsReplaced: (state, action: PayloadAction<ProjectBoard[]>) => {
      if (!state.view.data) return;
      state.view.data.boards = action.payload;
    },
    projectBoardPatched: (
      state,
      action: PayloadAction<{ board: Partial<ProjectBoard> & { id: number } }>,
    ) => {
      const board = state.view.data?.boards.find((b) => b.id === action.payload.board.id);
      if (!board) return;
      Object.assign(board, action.payload.board);
    },
    setCurrentBoardId: (state, action: PayloadAction<number | null>) => {
      if (state.view.currentBoardId !== action.payload) {
        state.cardView = initialState.cardView;
        state.boardView.openSubtasksCardId = null;
        state.boardView.pendingTaskMenuId = null;
      }
      state.view.currentBoardId = action.payload;
    },
    resetProjectView: (state) => {
      state.view = initialState.view;
      state.cardView = initialState.cardView;
    },
    boardViewFetch: (state) => {
      state.boardView.loading = true;
      state.boardView.error = null;
      state.boardView.openSubtasksCardId = null;
      state.boardView.pendingTaskMenuId = null;
    },
    boardViewFetched: (state, action: PayloadAction<ProjectBoardDetail>) => {
      state.boardView.loading = false;
      state.boardView.data = action.payload;
    },
    boardViewFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.boardView.loading = false;
      state.boardView.error = action.payload.message;
    },
    resetBoardView: (state) => {
      state.boardView = initialState.boardView;
      state.cardView = initialState.cardView;
    },
    boardViewFiltersChanged: (state, action: PayloadAction<Partial<BoardViewFilters>>) => {
      state.boardView.filters = { ...state.boardView.filters, ...action.payload };
    },
    openCardView: (state, action: PayloadAction<number>) => {
      state.cardView.cardId = action.payload;
      state.cardView.loading = true;
      state.cardView.error = null;
      state.cardView.activities = { ...initialCardActivities, items: [] };
    },
    cardViewFetched: (state, action: PayloadAction<BoardCardDetail>) => {
      state.cardView.loading = false;
      state.cardView.data = action.payload;
      state.cardView.cardId = action.payload.id;
    },
    cardViewFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.cardView.loading = false;
      state.cardView.error = action.payload.message;
    },
    resetCardView: (state) => {
      state.cardView = initialState.cardView;
    },
    cardActivitiesLoading: (state, action: PayloadAction<{ append: boolean }>) => {
      if (action.payload.append) {
        state.cardView.activities.loadingMore = true;
      } else {
        state.cardView.activities.loading = true;
      }
      state.cardView.activities.error = null;
    },
    cardActivitiesFetched: (
      state,
      action: PayloadAction<{
        items: BoardCardActivity[];
        hasMore: boolean;
        nextOffset: number;
        append: boolean;
      }>,
    ) => {
      state.cardView.activities.loading = false;
      state.cardView.activities.loadingMore = false;
      state.cardView.activities.loaded = true;
      state.cardView.activities.hasMore = action.payload.hasMore;
      state.cardView.activities.nextOffset = action.payload.nextOffset;
      if (action.payload.append) {
        state.cardView.activities.items.push(...action.payload.items);
      } else {
        state.cardView.activities.items = action.payload.items;
      }
    },
    cardActivitiesFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.cardView.activities.loading = false;
      state.cardView.activities.loadingMore = false;
      state.cardView.activities.error = action.payload.message;
    },
    resetCardActivities: (state) => {
      state.cardView.activities = { ...initialCardActivities, items: [] };
    },
    boardOpenSubtasksCardIdSet: (state, action: PayloadAction<number | null>) => {
      state.boardView.openSubtasksCardId = action.payload;
    },
    boardPendingTaskMenuIdSet: (state, action: PayloadAction<number | null>) => {
      state.boardView.pendingTaskMenuId = action.payload;
    },
    /** Полная замена массива columns — порядок диктует UI. */
    boardColumnsReplaced: (state, action: PayloadAction<ProjectBoardDetail['columns']>) => {
      const board = state.boardView.data;
      if (!board) return;
      board.columns = action.payload;
    },
    /** Точечное обновление полей колонки. */
    boardColumnPatched: (
      state,
      action: PayloadAction<{
        column: { id: number; position?: number; title?: string; headerColor?: string };
      }>,
    ) => {
      const board = state.boardView.data;
      if (!board) return;

      const index = board.columns.findIndex((col) => col.id === action.payload.column.id);
      if (index === -1) return;

      board.columns[index] = { ...board.columns[index], ...action.payload.column };
    },
    boardColumnRemoved: (state, action: PayloadAction<number>) => {
      const board = state.boardView.data;
      if (!board) return;
      const columnKey = String(action.payload);
      board.columns = board.columns.filter((col) => col.id !== action.payload);
      delete board.cardsByColumnId[columnKey];
    },
    boardColumnAdded: (state, action: PayloadAction<BoardColumn>) => {
      const board = state.boardView.data;
      if (!board) return;
      board.columns.push(action.payload);
      board.cardsByColumnId[String(action.payload.id)] ??= [];
    },
    /** Полная замена карточек по колонкам — порядок диктует UI. */
    boardCardsByColumnReplaced: (
      state,
      action: PayloadAction<ProjectBoardDetail['cardsByColumnId']>,
    ) => {
      const board = state.boardView.data;
      if (!board) return;

      const prevById = new Map<number, KanbanItem>();
      for (const cards of Object.values(board.cardsByColumnId)) {
        for (const item of cards) {
          prevById.set(item.id, item);
        }
      }

      const next: ProjectBoardDetail['cardsByColumnId'] = {};
      for (const [columnKey, cards] of Object.entries(action.payload)) {
        const mapped = cards.map((item) => reuseBoardCard(prevById.get(item.id), item, columnKey));
        const prevArr = board.cardsByColumnId[columnKey] ?? [];
        next[columnKey] =
          prevArr.length === mapped.length && prevArr.every((card, index) => card === mapped[index])
            ? prevArr
            : mapped;
      }
      board.cardsByColumnId = next;
    },
    /** @deprecated use boardCardsByColumnReplaced — оставлен как alias на время миграции callers */
    boardItemsReplaced: (state, action: PayloadAction<KanbanItem[]>) => {
      const board = state.boardView.data;
      if (!board) return;

      const prevSubtasksById = new Map<number, BoardCardSubtask[]>();
      for (const cards of Object.values(board.cardsByColumnId)) {
        for (const item of cards) {
          if (item.subtasks != null) prevSubtasksById.set(item.id, item.subtasks);
        }
      }

      const next = emptyCardsByColumnId(board.columns.map((c) => c.id));
      for (const item of action.payload) {
        const key = item.status;
        next[key] ??= [];
        const prevSubtasks = prevSubtasksById.get(item.id);
        next[key].push(prevSubtasks ? { ...item, subtasks: prevSubtasks } : item);
      }
      board.cardsByColumnId = next;
    },
    /** Точечное обновление полей карточки. При наличии position в патче — переставляет карточку. */
    boardCardPatched: (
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
    ) => {
      const { card } = action.payload;
      const board = state.boardView.data;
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

      if (card.position !== undefined || nextColumnKey !== found.columnKey) {
        insertCardByPosition(board.cardsByColumnId[nextColumnKey], merged);
      } else {
        board.cardsByColumnId[nextColumnKey].splice(found.index, 0, merged);
      }

      if (state.cardView.data?.id === card.id) {
        state.cardView.data = { ...state.cardView.data, ...card };
      }
    },
    /** Добавляет карточку в колонку с учётом position. */
    boardItemAdded: (state, action: PayloadAction<KanbanItem>) => {
      const board = state.boardView.data;
      if (!board) return;
      const columnKey = action.payload.status;
      board.cardsByColumnId[columnKey] ??= [];
      insertCardByPosition(board.cardsByColumnId[columnKey], action.payload);
    },
    /** Удаляет карточку из cardsByColumnId. */
    boardItemRemoved: (state, action: PayloadAction<number>) => {
      const board = state.boardView.data;
      if (!board) return;
      const found = findBoardCard(board, action.payload);
      if (found) {
        board.cardsByColumnId[found.columnKey].splice(found.index, 1);
      }

      if (state.boardView.openSubtasksCardId === action.payload) {
        state.boardView.openSubtasksCardId = null;
      }

      if (state.cardView.cardId === action.payload) {
        state.cardView = initialState.cardView;
      }
    },
    setRightsDeniedModalOpen: (state, action: PayloadAction<boolean>) => {
      state.rightsDeniedModalOpen = action.payload;
    },
    setEditDialogActiveTab: (state, action: PayloadAction<EditDialogActiveTab>) => {
      state.editDialogActiveTab = action.payload;
    },
    archiveViewFetch: (
      state,
      action: PayloadAction<{ projectId: number; boardId: number }>,
    ) => {
      state.archiveView.loading = true;
      state.archiveView.error = null;
      state.archiveView.projectId = action.payload.projectId;
      state.archiveView.boardId = action.payload.boardId;
    },
    archiveViewFetched: (
      state,
      action: PayloadAction<{
        cards: ArchivedBoardCard[];
        pagination: BoardArchivePagination;
        archivedCount: number;
      }>,
    ) => {
      state.archiveView.loading = false;
      state.archiveView.cards = action.payload.cards;
      state.archiveView.pagination = action.payload.pagination;
      state.archiveView.archivedCount = action.payload.archivedCount;
    },
    archiveViewFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.archiveView.loading = false;
      state.archiveView.error = action.payload.message;
    },
    archiveViewFiltersSet: (state, action: PayloadAction<BoardArchiveFilters>) => {
      state.archiveView.filters = action.payload;
      state.archiveView.page = 1;
    },
    archiveViewPageSet: (state, action: PayloadAction<number>) => {
      state.archiveView.page = action.payload;
    },
    archiveCardRemoved: (state, action: PayloadAction<number>) => {
      const cardId = action.payload;
      state.archiveView.cards = state.archiveView.cards.filter((card) => card.id !== cardId);
      if (state.archiveView.pagination) {
        state.archiveView.pagination.total = Math.max(0, state.archiveView.pagination.total - 1);
        state.archiveView.archivedCount = Math.max(0, state.archiveView.archivedCount - 1);
      }
      if (state.cardView.cardId === cardId) {
        state.cardView = initialState.cardView;
      }
    },
    resetArchiveView: (state) => {
      state.archiveView = initialArchiveView;
      state.cardView = initialState.cardView;
    },
  },
});

export const {
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
  projectMembersReplaced,
  projectMemberRemoved,
  projectMemberUpdated,
  projectBoardAdded,
  projectBoardRenamed,
  projectBoardRemoved,
  projectBoardsReplaced,
  projectBoardPatched,
  setCurrentBoardId,
  resetProjectView,
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  resetBoardView,
  boardViewFiltersChanged,
  openCardView,
  cardViewFetched,
  cardViewFetchError,
  resetCardView,
  cardActivitiesLoading,
  cardActivitiesFetched,
  cardActivitiesFetchError,
  resetCardActivities,
  boardOpenSubtasksCardIdSet,
  boardPendingTaskMenuIdSet,
  boardColumnsReplaced,
  boardColumnPatched,
  boardColumnRemoved,
  boardColumnAdded,
  boardCardsByColumnReplaced,
  boardItemsReplaced,
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
  setRightsDeniedModalOpen,
  setEditDialogActiveTab,
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewPageSet,
  archiveCardRemoved,
  resetArchiveView,
} = projectsSlice.actions;

export const { actions: projectsActions, reducer: projectsReducer } = projectsSlice;
export default projectsReducer;
