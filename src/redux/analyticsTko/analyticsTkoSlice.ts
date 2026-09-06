import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsTkoCustomPeriodApiResponse,
  AnalyticsTkoState,
  AnalyticsTkoSummaryApiResponse,
  AnalyticsTkoWeekApiResponse,
  AnalyticsTkoWeekPolygonsApiResponse,
} from '@/types/features/analyticsTko';

const initialState: AnalyticsTkoState = {
  dashboardData: null,
  weekData: null,
  weekPolygonsData: null,
  customPeriodData: null,
  loading: false,
  error: null,
  weekLoading: false,
  weekError: null,
  weekPolygonsLoading: false,
  weekPolygonsError: null,
  customPeriodLoading: false,
  customPeriodError: null,
  customPeriodRequestKey: null,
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
    tkoWeekPolygonsDataFetch: (state) => {
      state.weekPolygonsLoading = true;
      state.weekPolygonsError = null;
    },
    tkoWeekPolygonsDataFetched: (state, action: PayloadAction<AnalyticsTkoWeekPolygonsApiResponse>) => {
      state.weekPolygonsLoading = false;
      state.weekPolygonsData = action.payload;
    },
    tkoWeekPolygonsDataFetchError: (state, action: PayloadAction<string>) => {
      state.weekPolygonsLoading = false;
      state.weekPolygonsError = action.payload;
    },
    resetWeekPolygonsData: (state) => {
      state.weekPolygonsData = null;
      state.weekPolygonsLoading = false;
      state.weekPolygonsError = null;
    },
    tkoCustomPeriodDataFetch: (state, action: PayloadAction<string>) => {
      state.customPeriodLoading = true;
      state.customPeriodError = null;
      state.customPeriodData = null;
      state.customPeriodRequestKey = action.payload;
    },
    tkoCustomPeriodDataFetched: (
      state,
      action: PayloadAction<{ requestKey: string; data: AnalyticsTkoCustomPeriodApiResponse }>,
    ) => {
      // Сверяем ключ запроса, а не selectedPolygonId из ответа: сервер при
      // неизвестном polygon_id молча подставляет первый активный полигон.
      if (state.customPeriodRequestKey !== action.payload.requestKey) return;
      state.customPeriodLoading = false;
      state.customPeriodData = action.payload.data;
    },
    tkoCustomPeriodDataFetchError: (
      state,
      action: PayloadAction<{ requestKey: string; message: string }>,
    ) => {
      if (state.customPeriodRequestKey !== action.payload.requestKey) return;
      state.customPeriodLoading = false;
      state.customPeriodError = action.payload.message;
    },
    resetCustomPeriodData: (state) => {
      state.customPeriodData = null;
      state.customPeriodLoading = false;
      state.customPeriodError = null;
      state.customPeriodRequestKey = null;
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
  tkoWeekPolygonsDataFetch,
  tkoWeekPolygonsDataFetched,
  tkoWeekPolygonsDataFetchError,
  resetWeekPolygonsData,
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
