import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsEmployeesState,
  AnalyticsHrReportsApiResponse,
} from '@/types/features/analyticsEmployees';

const initialState: AnalyticsEmployeesState = {
  dashboardData: null,
  loading: false,
  error: null,
};

const analyticsEmployeesSlice = createSlice({
  name: 'analyticsEmployees',
  initialState,
  reducers: {
    employeesDashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    employeesDashboardDataFetched: (state, action: PayloadAction<AnalyticsHrReportsApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    employeesDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  employeesDashboardDataFetch,
  employeesDashboardDataFetched,
  employeesDashboardDataFetchError,
} = analyticsEmployeesSlice.actions;

export const { actions: analyticsEmployeesActions, reducer: analyticsEmployeesReducer } = analyticsEmployeesSlice;
export default analyticsEmployeesReducer;
