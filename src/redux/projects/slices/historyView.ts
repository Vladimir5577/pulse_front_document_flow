import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { ProjectJournalItem } from '@/types/features/projects';

export const projectsHistoryViewInitialState = {
  open: false,
  projectId: null as number | null,
  items: [] as ProjectJournalItem[],
  loading: false,
  loadingMore: false,
  error: null as string | null,
  hasMore: false,
  nextCursor: 0,
  userId: null as number | null,
  titleQuery: '',
};

const projectsHistoryViewSlice = createSlice({
  name: 'projectsHistoryView',
  initialState: projectsHistoryViewInitialState,
  reducers: {
    historyViewOpened(state, action: PayloadAction<number>) {
      state.open = true;
      if (state.projectId !== action.payload) {
        state.projectId = action.payload;
        state.items = [];
        state.hasMore = false;
        state.nextCursor = 0;
        state.error = null;
        state.userId = null;
        state.titleQuery = '';
      }
    },
    historyViewFiltersSet(
      state,
      action: PayloadAction<{ userId?: number | null; titleQuery?: string }>,
    ) {
      if (action.payload.userId !== undefined) state.userId = action.payload.userId;
      if (action.payload.titleQuery !== undefined) state.titleQuery = action.payload.titleQuery;
    },
    historyViewClosed(state) {
      state.open = false;
    },
    historyViewFetch(state) {
      state.loading = true;
      state.error = null;
    },
    historyViewFetchMore(state) {
      state.loadingMore = true;
      state.error = null;
    },
    historyViewFetched(
      state,
      action: PayloadAction<{
        items: ProjectJournalItem[];
        hasMore: boolean;
        nextCursor: number;
        append: boolean;
      }>,
    ) {
      state.loading = false;
      state.loadingMore = false;
      state.items = action.payload.append
        ? [...state.items, ...action.payload.items]
        : action.payload.items;
      state.hasMore = action.payload.hasMore;
      state.nextCursor = action.payload.nextCursor;
    },
    historyViewFetchError(state, action: PayloadAction<{ message: string }>) {
      state.loading = false;
      state.loadingMore = false;
      state.error = action.payload.message;
    },
    resetHistoryView() {
      return projectsHistoryViewInitialState;
    },
  },
});

export const {
  historyViewOpened,
  historyViewClosed,
  historyViewFiltersSet,
  historyViewFetch,
  historyViewFetchMore,
  historyViewFetched,
  historyViewFetchError,
  resetHistoryView,
} = projectsHistoryViewSlice.actions;

export default projectsHistoryViewSlice.reducer;
