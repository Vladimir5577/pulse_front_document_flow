import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsTkoCustomPeriodApiResponse,
  AnalyticsTkoState,
  AnalyticsTkoSummaryApiResponse,
  AnalyticsTkoWeekApiResponse,
} from '@/types/features/analyticsTko';

const initialState: AnalyticsTkoState = {
  dashboardData: null,
  weekData: null,
  customPeriodData: null,
  loading: false,
  error: null,
  weekLoading: false,
  weekError: null,
  customPeriodLoading: false,
  customPeriodError: null,
  showAllKpi: false,
};

const analyticsTkoSlice = createSlice({
  name: 'analyticsTko',
  initialState,
  reducers: {
    tkoDashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    tkoDashboardDataFetched: (state, action: PayloadAction<AnalyticsTkoSummaryApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
    },
    tkoDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    tkoWeekDataFetch: (state) => {
      state.weekLoading = true;
      state.weekError = null;
      state.weekData = null;
    },
    tkoWeekDataFetched: (state, action: PayloadAction<AnalyticsTkoWeekApiResponse>) => {
      state.weekLoading = false;
      state.weekData = action.payload;
    },
    tkoWeekDataFetchError: (state, action: PayloadAction<string>) => {
      state.weekLoading = false;
      state.weekError = action.payload;
    },
    resetWeekData: (state) => {
      state.weekData = null;
      state.weekLoading = false;
      state.weekError = null;
    },
    tkoCustomPeriodDataFetch: (state) => {
      state.customPeriodLoading = true;
      state.customPeriodError = null;
      state.customPeriodData = null;
    },
    tkoCustomPeriodDataFetched: (state, action: PayloadAction<AnalyticsTkoCustomPeriodApiResponse>) => {
      state.customPeriodLoading = false;
      state.customPeriodData = action.payload;
    },
    tkoCustomPeriodDataFetchError: (state, action: PayloadAction<string>) => {
      state.customPeriodLoading = false;
      state.customPeriodError = action.payload;
    },
    resetCustomPeriodData: (state) => {
      state.customPeriodData = null;
      state.customPeriodLoading = false;
      state.customPeriodError = null;
    },
    setShowAllKpi: (state, action: PayloadAction<boolean>) => {
      state.showAllKpi = action.payload;
    },
  },
});

export const {
  tkoWeekDataFetch,
  tkoWeekDataFetched,
  tkoWeekDataFetchError,
  tkoCustomPeriodDataFetch,
  tkoCustomPeriodDataFetched,
  tkoCustomPeriodDataFetchError,
  tkoDashboardDataFetch,
  tkoDashboardDataFetched,
  tkoDashboardDataFetchError,
  resetWeekData,
  resetCustomPeriodData,
  setShowAllKpi,
} = analyticsTkoSlice.actions;

export const { actions: analyticsTkoActions, reducer: analyticsTkoReducer } = analyticsTkoSlice;
export default analyticsTkoReducer;
