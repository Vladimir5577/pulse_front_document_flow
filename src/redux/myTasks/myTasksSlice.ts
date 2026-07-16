import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  MyTasksCompletedFilter,
  MyTasksListResponse,
  MyTasksState,
} from '@/types/features/myTasks';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;

const initialState: MyTasksState = {
  items: [],
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  total: 0,
  completedFilter: 'open',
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
    myTasksListFetched: (state, action: PayloadAction<MyTasksListResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.total = action.payload.total;
    },
    myTasksListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    myTasksCompletedFilterChanged: (state, action: PayloadAction<MyTasksCompletedFilter>) => {
      state.completedFilter = action.payload;
      state.page = DEFAULT_PAGE;
    },
    myTasksReset: () => initialState,
  },
});

export const {
  myTasksListFetch,
  myTasksListFetched,
  myTasksListFetchError,
  myTasksCompletedFilterChanged,
  myTasksReset,
} = myTasksSlice.actions;

export default myTasksSlice.reducer;
