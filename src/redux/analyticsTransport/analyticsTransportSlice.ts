import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsTransportReportsApiResponse,
  AnalyticsTransportState,
} from '@/types/features/analyticsTransport';

const initialState: AnalyticsTransportState = {
  dashboardData: null,
  loading: false,
  error: null,
};

const analyticsTransportSlice = createSlice({
  name: 'analyticsTransport',
  initialState,
  reducers: {
    transportDashboardDataFetch: (state) => {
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
  },
});

export const {
  transportDashboardDataFetch,
  transportDashboardDataFetched,
  transportDashboardDataFetchError,
} = analyticsTransportSlice.actions;

export const { actions: analyticsTransportActions, reducer: analyticsTransportReducer } =
  analyticsTransportSlice;
export default analyticsTransportReducer;
