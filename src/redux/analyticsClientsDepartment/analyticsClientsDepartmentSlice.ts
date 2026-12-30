import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from '@/types/features/analytics';
import type {
  AnalyticsClientsDepartmentReportsApiResponse,
  AnalyticsClientsDepartmentState,
} from '@/types/features/analyticsClientsDepartment';

const initialState: AnalyticsClientsDepartmentState = {
  dashboardData: null,
  loading: false,
  error: null,
  overviewData: null,
  overviewLoading: false,
  overviewError: null,
  overviewPeriod: 'month',
};

const analyticsClientsDepartmentSlice = createSlice({
  name: 'analyticsClientsDepartment',
  initialState,
  reducers: {
    clientsDepartmentDashboardDataFetch: (state) => {
      state.dashboardData = null;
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
    clearClientsDepartmentDashboardData: (state, action: PayloadAction<'section' | undefined>) => {
      if (action.payload === 'section') return initialState;
      state.loading = false;
      state.dashboardData = null;
      state.error = null;
    },
    clientsDepartmentOverviewFetch: (state) => {
      state.overviewLoading = true;
      state.overviewError = null;
    },
    clientsDepartmentOverviewFetched: (state, action: PayloadAction<AnalyticsOverviewApiResponse>) => {
      state.overviewLoading = false;
      state.overviewData = action.payload;
    },
    clientsDepartmentOverviewFetchError: (state, action: PayloadAction<string>) => {
      state.overviewLoading = false;
      state.overviewError = action.payload;
    },
    setClientsDepartmentOverviewPeriod: (state, action: PayloadAction<AnalyticsOverviewPeriod>) => {
      state.overviewPeriod = action.payload;
    },
  },
});

export const {
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
  clearClientsDepartmentDashboardData,
  clientsDepartmentOverviewFetch,
  clientsDepartmentOverviewFetched,
  clientsDepartmentOverviewFetchError,
  setClientsDepartmentOverviewPeriod,
} = analyticsClientsDepartmentSlice.actions;

export const {
  actions: analyticsClientsDepartmentActions,
  reducer: analyticsClientsDepartmentReducer,
} = analyticsClientsDepartmentSlice;
export default analyticsClientsDepartmentReducer;
