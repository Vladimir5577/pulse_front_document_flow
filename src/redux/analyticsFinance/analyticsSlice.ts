import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
  AnalyticsState,
  FinanceReportsApiResponse,
} from '@/types/features/analytics';

const initialState: AnalyticsState = {
  dashboardData: null,
  loading: false,
  error: null,
  overviewData: null,
  overviewLoading: false,
  overviewError: null,
  overviewPeriod: 'month',
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    dashboardDataFetch: (state) => {
      state.dashboardData = null;
      state.loading = true;
      state.error = null;
    },
    dashboardDataFetched: (state, action: PayloadAction<FinanceReportsApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    dashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    clearFinanceDashboardData: (state, action: PayloadAction<'section' | undefined>) => {
      if (action.payload === 'section') return initialState;
      state.loading = false;
      state.dashboardData = null;
      state.error = null;
    },
    financeOverviewFetch: (state) => {
      state.overviewLoading = true;
      state.overviewError = null;
    },
    financeOverviewFetched: (state, action: PayloadAction<AnalyticsOverviewApiResponse>) => {
      state.overviewLoading = false;
      state.overviewData = action.payload;
    },
    financeOverviewFetchError: (state, action: PayloadAction<string>) => {
      state.overviewLoading = false;
      state.overviewError = action.payload;
    },
    setFinanceOverviewPeriod: (state, action: PayloadAction<AnalyticsOverviewPeriod>) => {
      state.overviewPeriod = action.payload;
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  clearFinanceDashboardData,
  financeOverviewFetch,
  financeOverviewFetched,
  financeOverviewFetchError,
  setFinanceOverviewPeriod,
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
