import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from '@/types/features/analytics';
import type {
  AnalyticsAppealsState,
  AnalyticsCitizenAppealsReportsApiResponse,
} from '@/types/features/analyticsAppeals';

const initialState: AnalyticsAppealsState = {
  dashboardData: null,
  loading: false,
  error: null,
  overviewData: null,
  overviewLoading: false,
  overviewError: null,
  overviewPeriod: 'month',
};

const analyticsAppealsSlice = createSlice({
  name: 'analyticsAppeals',
  initialState,
  reducers: {
    appealsDashboardDataFetch: (state) => {
      state.dashboardData = null;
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
    clearAppealsDashboardData: (state, action: PayloadAction<'section' | undefined>) => {
      if (action.payload === 'section') return initialState;
      state.loading = false;
      state.dashboardData = null;
      state.error = null;
    },
    appealsOverviewFetch: (state) => {
      state.overviewLoading = true;
      state.overviewError = null;
    },
    appealsOverviewFetched: (state, action: PayloadAction<AnalyticsOverviewApiResponse>) => {
      state.overviewLoading = false;
      state.overviewData = action.payload;
    },
    appealsOverviewFetchError: (state, action: PayloadAction<string>) => {
      state.overviewLoading = false;
      state.overviewError = action.payload;
    },
    setAppealsOverviewPeriod: (state, action: PayloadAction<AnalyticsOverviewPeriod>) => {
      state.overviewPeriod = action.payload;
    },
  },
});

export const {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
  clearAppealsDashboardData,
  appealsOverviewFetch,
  appealsOverviewFetched,
  appealsOverviewFetchError,
  setAppealsOverviewPeriod,
} = analyticsAppealsSlice.actions;

export const { actions: analyticsAppealsActions, reducer: analyticsAppealsReducer } = analyticsAppealsSlice;
export default analyticsAppealsReducer;
