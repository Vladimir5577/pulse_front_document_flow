import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { AnalyticsState, FinanceReportsApiResponse } from '@/types/features/analytics';

import { buildFinanceKpiVisualDataFromReports } from './utils/adapterKpi';

const initialState: AnalyticsState = {
  dashboardData: null,
  visualDataKpi: null,
  loading: false,
  error: null,
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    dashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    dashboardDataFetched: (state, action: PayloadAction<FinanceReportsApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
      state.visualDataKpi = buildFinanceKpiVisualDataFromReports(action.payload);
    },
    dashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
