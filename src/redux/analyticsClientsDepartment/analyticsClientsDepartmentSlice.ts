import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsClientsDepartmentReportsApiResponse,
  AnalyticsClientsDepartmentState,
} from '@/types/features/analyticsClientsDepartment';

const initialState: AnalyticsClientsDepartmentState = {
  dashboardData: null,
  loading: false,
  error: null,
};

const analyticsClientsDepartmentSlice = createSlice({
  name: 'analyticsClientsDepartment',
  initialState,
  reducers: {
    clientsDepartmentDashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    clientsDepartmentDashboardDataFetched: (
      state,
      action: PayloadAction<AnalyticsClientsDepartmentReportsApiResponse>,
    ) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    clientsDepartmentDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
} = analyticsClientsDepartmentSlice.actions;

export const {
  actions: analyticsClientsDepartmentActions,
  reducer: analyticsClientsDepartmentReducer,
} = analyticsClientsDepartmentSlice;
export default analyticsClientsDepartmentReducer;
