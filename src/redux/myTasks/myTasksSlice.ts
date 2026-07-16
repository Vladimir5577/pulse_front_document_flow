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
    myTasksReset: () => initialState,
  },
});

export const {
  myTasksListFetch,
  myTasksListFetched,
  myTasksListFetchError,
  myTasksStatusFilterChanged,
  myTasksReset,
} = myTasksSlice.actions;

export default myTasksSlice.reducer;
