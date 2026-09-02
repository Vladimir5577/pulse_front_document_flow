import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AssignedToMeResponse,
  MyTasksState,
  MyTasksStatusFilter,
} from '@/types/features/myTasks';

const initialState: MyTasksState = {
  assignedCards: [],
  assignedSubtasks: [],
  statusFilter: 'open',
  loading: false,
  error: null,
};

const myTasksSlice = createSlice({
  name: 'myTasks',
  initialState,
  reducers: {
    myTasksListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    myTasksListFetched: (state, action: PayloadAction<AssignedToMeResponse>) => {
      state.loading = false;
      state.assignedCards = action.payload.assignedCards ?? [];
      state.assignedSubtasks = action.payload.assignedSubtasks ?? [];
    },
    myTasksListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    myTasksStatusFilterChanged: (state, action: PayloadAction<MyTasksStatusFilter>) => {
      state.statusFilter = action.payload;
    },
    myTasksItemRemoved: (
      state,
      action: PayloadAction<{ kind: 'card' | 'subtask'; id: number }>,
    ) => {
      if (action.payload.kind === 'subtask') {
        state.assignedSubtasks = state.assignedSubtasks.filter(
          (item) => item.id !== action.payload.id,
        );
        return;
      }
      for (const project of state.assignedCards) {
        for (const board of project.boards ?? []) {
          for (const column of board.columns ?? []) {
            column.cards = (column.cards ?? []).filter((card) => card.id !== action.payload.id);
          }
        }
      }
    },
    myTasksReset: () => initialState,
  },
});

export const {
  myTasksListFetch,
  myTasksListFetched,
  myTasksListFetchError,
  myTasksStatusFilterChanged,
  myTasksItemRemoved,
  myTasksReset,
} = myTasksSlice.actions;

export default myTasksSlice.reducer;
