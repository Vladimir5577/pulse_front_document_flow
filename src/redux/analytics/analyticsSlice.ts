import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  AnalyticsState,
  FinanceReportsApiResponse,
  type FinanceRootMetricKeyValue
} from '@/types/features/analytics';

import {
  buildFinanceRadialSlicesAtPeriod,
  buildFinanceTrendVisualBlockFromReports
} from './utils/adapterView';
import { buildFinanceKpiVisualDataFromReports } from './utils/adapterKpi';

const initialState: AnalyticsState = {
  dashboardData: null,
  visualDataKpi: null,
  visualDataCurrentView: null,
  visualDataCurrentViewMetricKey: null,
  loading: false,
  error: null,
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    dashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    dashboardDataFetched: (state, action: PayloadAction<FinanceReportsApiResponse>) => {
      state.loading = false;
      state.dashboardData = action.payload;
      state.visualDataKpi = buildFinanceKpiVisualDataFromReports(action.payload);
    },
    dashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setVisualDataCurrentView: (state, action: PayloadAction<FinanceRootMetricKeyValue>) => {
      if (!state.dashboardData) {
        state.visualDataCurrentView = null;
        state.visualDataCurrentViewMetricKey = null;
        return;
      }
      state.visualDataCurrentViewMetricKey = action.payload;
      state.visualDataCurrentView = buildFinanceTrendVisualBlockFromReports(
        state.dashboardData,
        action.payload,
      );
    },
    visualDataCurrentViewSetCurrentSlice: (state, action: PayloadAction<number>) => {
      if (!state.visualDataCurrentView) {
        return;
      }
      state.visualDataCurrentView.currentSlice = action.payload;
    },
    visualDataCurrentViewSetShowStacked: (state, action: PayloadAction<boolean>) => {
      if (!state.visualDataCurrentView) {
        return;
      }
      state.visualDataCurrentView.showStacked = action.payload;
    },
    visualDataCurrentViewSetSelectedPeriodIndex: (state, action: PayloadAction<number>) => {
      if (!state.visualDataCurrentView || !state.dashboardData || !state.visualDataCurrentViewMetricKey) {
        return;
      }
      const periodIndex = action.payload;
      state.visualDataCurrentView.areaChartSelectedPeriodIndex = periodIndex;
      state.visualDataCurrentView.radialChartCategorySlices = buildFinanceRadialSlicesAtPeriod(
        state.dashboardData,
        state.visualDataCurrentViewMetricKey,
        periodIndex,
      );
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  setVisualDataCurrentView,
  visualDataCurrentViewSetCurrentSlice,
  visualDataCurrentViewSetShowStacked,
  visualDataCurrentViewSetSelectedPeriodIndex,
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
