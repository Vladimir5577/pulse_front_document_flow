import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from '@/types/features/analytics';
import type {
  AnalyticsTransportReportsApiResponse,
  AnalyticsTransportState,
} from '@/types/features/analyticsTransport';

const initialState: AnalyticsTransportState = {
  dashboardData: null,
  loading: false,
  error: null,
  overviewData: null,
  overviewLoading: false,
  overviewError: null,
  overviewPeriod: 'month',
};

const analyticsTransportSlice = createSlice({
  name: 'analyticsTransport',
  initialState,
  reducers: {
    transportDashboardDataFetch: (state) => {
      state.dashboardData = null;
      state.loading = true;
      state.error = null;
    },
    transportDashboardDataFetched: (state, action: PayloadAction<AnalyticsTransportReportsApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    transportDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    clearTransportDashboardData: (state, action: PayloadAction<'section' | undefined>) => {
      if (action.payload === 'section') return initialState;
      state.loading = false;
      state.dashboardData = null;
      state.error = null;
    },
    transportOverviewFetch: (state) => {
      state.overviewLoading = true;
      state.overviewError = null;
    },
    transportOverviewFetched: (state, action: PayloadAction<AnalyticsOverviewApiResponse>) => {
      state.overviewLoading = false;
      state.overviewData = action.payload;
    },
    transportOverviewFetchError: (state, action: PayloadAction<string>) => {
      state.overviewLoading = false;
      state.overviewError = action.payload;
    },
    setTransportOverviewPeriod: (state, action: PayloadAction<AnalyticsOverviewPeriod>) => {
      state.overviewPeriod = action.payload;
    },
  },
});

export const {
  transportDashboardDataFetch,
  transportDashboardDataFetched,
  transportDashboardDataFetchError,
  clearTransportDashboardData,
  transportOverviewFetch,
  transportOverviewFetched,
  transportOverviewFetchError,
  setTransportOverviewPeriod,
} = analyticsTransportSlice.actions;

export const { actions: analyticsTransportActions, reducer: analyticsTransportReducer } =
  analyticsTransportSlice;
export default analyticsTransportReducer;
