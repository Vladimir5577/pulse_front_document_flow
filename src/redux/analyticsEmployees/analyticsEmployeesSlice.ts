import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from '@/types/features/analytics';
import type {
  AnalyticsEmployeesState,
  AnalyticsHrReportsApiResponse,
} from '@/types/features/analyticsEmployees';

const initialState: AnalyticsEmployeesState = {
  dashboardData: null,
  loading: false,
  error: null,
  overviewData: null,
  overviewLoading: false,
  overviewError: null,
  overviewPeriod: 'month',
};

const analyticsEmployeesSlice = createSlice({
  name: 'analyticsEmployees',
  initialState,
  reducers: {
    employeesDashboardDataFetch: (state) => {
      state.dashboardData = null;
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
    clearEmployeesDashboardData: (state, action: PayloadAction<'section' | undefined>) => {
      if (action.payload === 'section') return initialState;
      state.loading = false;
      state.dashboardData = null;
      state.error = null;
    },
    employeesOverviewFetch: (state) => {
      state.overviewLoading = true;
      state.overviewError = null;
    },
    employeesOverviewFetched: (state, action: PayloadAction<AnalyticsOverviewApiResponse>) => {
      state.overviewLoading = false;
      state.overviewData = action.payload;
    },
    employeesOverviewFetchError: (state, action: PayloadAction<string>) => {
      state.overviewLoading = false;
      state.overviewError = action.payload;
    },
    setEmployeesOverviewPeriod: (state, action: PayloadAction<AnalyticsOverviewPeriod>) => {
      state.overviewPeriod = action.payload;
    },
  },
});

export const {
  employeesDashboardDataFetch,
  employeesDashboardDataFetched,
  employeesDashboardDataFetchError,
  clearEmployeesDashboardData,
  employeesOverviewFetch,
  employeesOverviewFetched,
  employeesOverviewFetchError,
  setEmployeesOverviewPeriod,
} = analyticsEmployeesSlice.actions;

export const { actions: analyticsEmployeesActions, reducer: analyticsEmployeesReducer } = analyticsEmployeesSlice;
export default analyticsEmployeesReducer;
