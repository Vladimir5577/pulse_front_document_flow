import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { archiveCardRemoved } from '@/redux/projects/slices/archiveView';
import { boardCardPatched, boardItemRemoved } from '@/redux/projects/slices/boardView';
import type { BoardCardActivity, BoardCardDetail } from '@/types/features/projects';
import type { TaskViewActiveTab, TaskViewCardPatch, TaskViewCardState } from '@/types/features/taskView';

export const initialCardActivities = {
  items: [] as BoardCardActivity[],
  loading: false,
  loadingMore: false,
  error: null as string | null,
  hasMore: false,
  nextOffset: 0,
  loaded: false,
};

export const taskCardInitialState: TaskViewCardState = {
  cardId: null,
  data: null,
  loading: false,
  error: null,
  activeTab: 'comments',
  activities: initialCardActivities,
};

const taskCardSlice = createSlice({
  name: 'taskViewCard',
  initialState: taskCardInitialState,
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
      state.cardId = taskCardInitialState.cardId;
      state.data = taskCardInitialState.data;
      state.loading = taskCardInitialState.loading;
      state.error = taskCardInitialState.error;
      state.activeTab = taskCardInitialState.activeTab;
      state.activities = taskCardInitialState.activities;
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
      state.activities.error = null;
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
    cardPatched(state, action: PayloadAction<TaskViewCardPatch>) {
      if (state.data?.id === action.payload.id) {
        state.data = { ...state.data, ...action.payload };
      }
    },
    setTaskViewActiveTab(state, action: PayloadAction<TaskViewActiveTab>) {
      state.activeTab = action.payload;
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
          return taskCardInitialState;
        }
      })
      .addCase(archiveCardRemoved, (state, action) => {
        if (state.cardId === action.payload) {
          return taskCardInitialState;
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
  cardPatched,
  setTaskViewActiveTab,
} = taskCardSlice.actions;

export default taskCardSlice.reducer;
