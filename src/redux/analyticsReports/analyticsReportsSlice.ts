import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  AnalyticsReportType,
  type AnalyticsReportsListApiResponse,
  type AnalyticsReportsState,
  type AnalyticsReportTypeValue,
} from '@/types/features/analyticsReports';

const initialState: AnalyticsReportsState = {
  reportType: AnalyticsReportType.Hr,
  reportsList: null,
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  loading: false,
  error: null,
};

const analyticsReportsSlice = createSlice({
  name: 'analyticsReports',
  initialState,
  reducers: {
    reportsListTypeChanged: (state, action: PayloadAction<AnalyticsReportTypeValue>) => {
      state.reportType = action.payload;
      state.reportsList = null;
      state.page = DEFAULT_PAGE;
      state.error = null;
    },
    setReportsQuery: (state, action: PayloadAction<{ page?: number; pageSize?: number }>) => {
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
      if (action.payload.pageSize !== undefined) {
        state.pageSize = action.payload.pageSize;
      }
    },
    reportsListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    reportsListFetched: (
      state,
      action: PayloadAction<{
        response: AnalyticsReportsListApiResponse;
        page: number;
        pageSize: number;
      }>,
    ) => {
      state.loading = false;
      state.reportsList = action.payload.response;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
    },
    reportsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  reportsListTypeChanged,
  setReportsQuery,
  reportsListFetch,
  reportsListFetched,
  reportsListFetchError,
} = analyticsReportsSlice.actions;

export const { actions: analyticsReportsActions, reducer: analyticsReportsReducer } = analyticsReportsSlice;
export default analyticsReportsReducer;
