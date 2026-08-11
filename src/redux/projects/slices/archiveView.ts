import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  ArchivedBoardCard,
  BoardArchiveFilters,
  BoardArchiveOrder,
  BoardArchiveOrderBy,
  BoardArchivePagination,
} from '@/types/features/projects';

export const projectsArchiveViewInitialState = {
  projectId: null as number | null,
  boardId: null as number | null,
  cards: [] as ArchivedBoardCard[],
  pagination: null as BoardArchivePagination | null,
  archivedCount: 0,
  filters: {
    title: '',
    description: '',
    dateFrom: '',
    dateTo: '',
  } as BoardArchiveFilters,
  orderBy: 'archived_at' as BoardArchiveOrderBy,
  order: 'DESC' as BoardArchiveOrder,
  page: 1,
  loading: false,
  error: null as string | null,
};

const projectsArchiveViewSlice = createSlice({
  name: 'projectsArchiveView',
  initialState: projectsArchiveViewInitialState,
  reducers: {
    archiveViewFetch(state, action: PayloadAction<{ projectId: number; boardId: number }>) {
      state.loading = true;
      state.error = null;
      state.projectId = action.payload.projectId;
      state.boardId = action.payload.boardId;
    },
    archiveViewFetched(
      state,
      action: PayloadAction<{
        cards: ArchivedBoardCard[];
        pagination: BoardArchivePagination;
        archivedCount: number;
      }>,
    ) {
      state.loading = false;
      state.cards = action.payload.cards;
      state.pagination = action.payload.pagination;
      state.archivedCount = action.payload.archivedCount;
    },
    archiveViewFetchError(state, action: PayloadAction<{ message: string }>) {
      state.loading = false;
      state.error = action.payload.message;
    },
    archiveViewFiltersSet(state, action: PayloadAction<BoardArchiveFilters>) {
      state.filters = action.payload;
      state.page = 1;
    },
    archiveViewSortSet(
      state,
      action: PayloadAction<{ orderBy: BoardArchiveOrderBy; order: BoardArchiveOrder }>,
    ) {
      state.orderBy = action.payload.orderBy;
      state.order = action.payload.order;
      state.page = 1;
    },
    archiveViewPageSet(state, action: PayloadAction<number>) {
      state.page = action.payload;
    },
    archiveCardRemoved(state, action: PayloadAction<number>) {
      const cardId = action.payload;
      state.cards = state.cards.filter((card) => card.id !== cardId);
      if (state.pagination) {
        state.pagination.total = Math.max(0, state.pagination.total - 1);
        state.archivedCount = Math.max(0, state.archivedCount - 1);
      }
    },
    resetArchiveView(state) {
      state.projectId = projectsArchiveViewInitialState.projectId;
      state.boardId = projectsArchiveViewInitialState.boardId;
      state.cards = projectsArchiveViewInitialState.cards;
      state.pagination = projectsArchiveViewInitialState.pagination;
      state.archivedCount = projectsArchiveViewInitialState.archivedCount;
      state.filters = projectsArchiveViewInitialState.filters;
      state.orderBy = projectsArchiveViewInitialState.orderBy;
      state.order = projectsArchiveViewInitialState.order;
      state.page = projectsArchiveViewInitialState.page;
      state.loading = projectsArchiveViewInitialState.loading;
      state.error = projectsArchiveViewInitialState.error;
    },
  },
});

export const {
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewSortSet,
  archiveViewPageSet,
  archiveCardRemoved,
  resetArchiveView,
} = projectsArchiveViewSlice.actions;

export default projectsArchiveViewSlice.reducer;
