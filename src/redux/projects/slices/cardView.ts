import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { BoardCardActivity, BoardCardDetail } from '@/types/features/projects';
import { archiveCardRemoved } from './archiveView';
import { boardCardPatched, boardItemRemoved } from './boardView';
export const initialCardActivities = {
  items: [] as BoardCardActivity[],
  loading: false,
  loadingMore: false,
  error: null as string | null,
  hasMore: false,
  nextOffset: 0,
  loaded: false,
};

export const projectsCardViewInitialState = {
  cardId: null as number | null,
  data: null as BoardCardDetail | null,
  loading: false,
  error: null as string | null,
  activities: initialCardActivities,
};

const projectsCardViewSlice = createSlice({
  name: 'projectsCardView',
  initialState: projectsCardViewInitialState,
  reducers: {
    openCardView(state, action: PayloadAction<number>) {
      state.cardId = action.payload;
      state.loading = true;
      state.error = null;
      state.activities = { ...initialCardActivities, items: [] };
    },
    cardViewFetched(state, action: PayloadAction<BoardCardDetail>) {
      state.loading = false;
      state.data = action.payload;
      state.cardId = action.payload.id;
    },
    cardViewFetchError(state, action: PayloadAction<{ message: string }>) {
      state.loading = false;
      state.error = action.payload.message;
    },
    resetCardView(state) {
      state.cardId = projectsCardViewInitialState.cardId;
      state.data = projectsCardViewInitialState.data;
      state.loading = projectsCardViewInitialState.loading;
      state.error = projectsCardViewInitialState.error;
      state.activities = projectsCardViewInitialState.activities;
    },
    cardActivitiesLoading(state, action: PayloadAction<{ append: boolean }>) {
      if (action.payload.append) {
        state.activities.loadingMore = true;
      } else {
        state.activities.loading = true;
      }
      state.activities.error = null;
    },
    cardActivitiesFetched(
      state,
      action: PayloadAction<{
        items: BoardCardActivity[];
        hasMore: boolean;
        nextOffset: number;
        append: boolean;
      }>,
    ) {
      state.activities.loading = false;
      state.activities.loadingMore = false;
      state.activities.loaded = true;
      state.activities.hasMore = action.payload.hasMore;
      state.activities.nextOffset = action.payload.nextOffset;
      if (action.payload.append) {
        state.activities.items.push(...action.payload.items);
      } else {
        state.activities.items = action.payload.items;
      }
    },
    cardActivitiesFetchError(state, action: PayloadAction<{ message: string }>) {
      state.activities.loading = false;
      state.activities.loadingMore = false;
      state.activities.error = action.payload.message;
    },
    resetCardActivities(state) {
      state.activities = { ...initialCardActivities, items: [] };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(boardCardPatched, (state, action) => {
        const { card } = action.payload;
        if (state.data?.id === card.id) {
          state.data = { ...state.data, ...card };
        }
      })
      .addCase(boardItemRemoved, (state, action) => {
        if (state.cardId === action.payload) {
          state.cardId = projectsCardViewInitialState.cardId;
          state.data = projectsCardViewInitialState.data;
          state.loading = projectsCardViewInitialState.loading;
          state.error = projectsCardViewInitialState.error;
          state.activities = projectsCardViewInitialState.activities;
        }
      })
      .addCase(archiveCardRemoved, (state, action) => {
        if (state.cardId === action.payload) {
          state.cardId = projectsCardViewInitialState.cardId;
          state.data = projectsCardViewInitialState.data;
          state.loading = projectsCardViewInitialState.loading;
          state.error = projectsCardViewInitialState.error;
          state.activities = projectsCardViewInitialState.activities;
        }
      });
  },
});

export const {
  openCardView,
  cardViewFetched,
  cardViewFetchError,
  resetCardView,
  cardActivitiesLoading,
  cardActivitiesFetched,
  cardActivitiesFetchError,
  resetCardActivities,
} = projectsCardViewSlice.actions;

export default projectsCardViewSlice.reducer;
