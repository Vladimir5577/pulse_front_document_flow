import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { AnalyticsTkoWeekPolygonsApiResponse } from '@/types/features/analyticsTko';
import type {
  TkoDayReportResponse,
  TkoFillState,
  TkoPeriodViewResponse,
} from '@/types/features/tkoFill';

const initialState: TkoFillState = {
  fillData: null,
  fillLoading: false,
  fillError: null,
  fillSaving: false,

  viewDayData: null,
  viewPeriodData: null,
  viewLoading: false,
  viewError: null,

  summaryData: null,
  summaryLoading: false,
  summaryError: null,
};

const tkoFillSlice = createSlice({
  name: 'tkoFill',
  initialState,
  reducers: {
    fillFetch(state) {
      state.fillLoading = true;
      state.fillError = null;
    },
    fillFetched(state, action: PayloadAction<TkoDayReportResponse>) {
      state.fillLoading = false;
      state.fillData = action.payload;
    },
    fillFetchError(state, action: PayloadAction<string>) {
      state.fillLoading = false;
      state.fillError = action.payload;
    },
    fillSaveStart(state) {
      state.fillSaving = true;
    },
    fillSaveEnd(state) {
      state.fillSaving = false;
    },

    viewFetch(state) {
      state.viewLoading = true;
      state.viewError = null;
    },
    viewDayFetched(state, action: PayloadAction<TkoDayReportResponse>) {
      state.viewLoading = false;
      state.viewDayData = action.payload;
    },
    viewPeriodFetched(state, action: PayloadAction<TkoPeriodViewResponse>) {
      state.viewLoading = false;
      state.viewPeriodData = action.payload;
    },
    viewFetchError(state, action: PayloadAction<string>) {
      state.viewLoading = false;
      state.viewError = action.payload;
    },

    summaryFetch(state) {
      state.summaryLoading = true;
      state.summaryError = null;
    },
    summaryFetched(state, action: PayloadAction<AnalyticsTkoWeekPolygonsApiResponse>) {
      state.summaryLoading = false;
      state.summaryData = action.payload;
    },
    summaryFetchError(state, action: PayloadAction<string>) {
      state.summaryLoading = false;
      state.summaryError = action.payload;
    },
  },
});

export const {
  fillFetch,
  fillFetched,
  fillFetchError,
  fillSaveStart,
  fillSaveEnd,
  viewFetch,
  viewDayFetched,
  viewPeriodFetched,
  viewFetchError,
  summaryFetch,
  summaryFetched,
  summaryFetchError,
} = tkoFillSlice.actions;

export default tkoFillSlice.reducer;
