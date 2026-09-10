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
      }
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
  historyViewFetch,
  historyViewFetchMore,
  historyViewFetched,
  historyViewFetchError,
  resetHistoryView,
} = projectsHistoryViewSlice.actions;

export default projectsHistoryViewSlice.reducer;
