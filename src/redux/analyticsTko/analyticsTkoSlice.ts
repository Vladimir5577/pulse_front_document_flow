import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsTkoState,
  AnalyticsTkoSummaryApiResponse,
  AnalyticsTkoWeekApiResponse,
} from '@/types/features/analyticsTko';

const initialState: AnalyticsTkoState = {
  dashboardData: null,
  weekData: null,
  loading: false,
  error: null,
  weekLoading: false,
  weekError: null,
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
    },
    tkoWeekDataFetched: (state, action: PayloadAction<AnalyticsTkoWeekApiResponse>) => {
      state.weekLoading = false;
      state.weekData = action.payload;
    },
    tkoWeekDataFetchError: (state, action: PayloadAction<string>) => {
      state.weekLoading = false;
      state.weekError = action.payload;
    },
  },
});

export const {
  tkoWeekDataFetch, tkoWeekDataFetched, tkoWeekDataFetchError,
  tkoDashboardDataFetch, tkoDashboardDataFetched, tkoDashboardDataFetchError,
} = analyticsTkoSlice.actions;

export const { actions: analyticsTkoActions, reducer: analyticsTkoReducer } = analyticsTkoSlice;
export default analyticsTkoReducer;
