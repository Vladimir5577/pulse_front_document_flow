import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsAppealsState,
  AnalyticsCitizenAppealsReportsApiResponse,
} from '@/types/features/analyticsAppeals';

const initialState: AnalyticsAppealsState = {
  dashboardData: null,
  loading: false,
  error: null,
};

const analyticsAppealsSlice = createSlice({
  name: 'analyticsAppeals',
  initialState,
  reducers: {
    appealsDashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    appealsDashboardDataFetched: (state, action: PayloadAction<AnalyticsCitizenAppealsReportsApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    appealsDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
} = analyticsAppealsSlice.actions;

export const { actions: analyticsAppealsActions, reducer: analyticsAppealsReducer } = analyticsAppealsSlice;
export default analyticsAppealsReducer;
