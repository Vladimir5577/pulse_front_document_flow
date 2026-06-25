import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsSummaryApiResponse,
  AnalyticsSummaryState,
} from '@/types/features/analyticsSummary';

const initialState: AnalyticsSummaryState = {
  dashboardData: null,
  loading: false,
  error: null,
};

const analyticsSummarySlice = createSlice({
  name: 'analyticsSummary',
  initialState,
  reducers: {
    summaryDashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    summaryDashboardDataFetched: (state, action: PayloadAction<AnalyticsSummaryApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    summaryDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  summaryDashboardDataFetch,
  summaryDashboardDataFetched,
  summaryDashboardDataFetchError,
} = analyticsSummarySlice.actions;

export const { actions: analyticsSummaryActions, reducer: analyticsSummaryReducer } =
  analyticsSummarySlice;
export default analyticsSummaryReducer;
