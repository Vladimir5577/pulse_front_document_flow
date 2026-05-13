import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { AnalyticsDashboardData, AnalyticsState } from '@/types/features/analytics';

import { buildFinanceBreakdownByIndex, buildFinanceTrendVisualBlock } from './analyticsUtils';

const initialState: AnalyticsState = {
  dashboardData: null,
  visualData: null,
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
    dashboardDataFetched: (state, action: PayloadAction<AnalyticsDashboardData>) => {
      state.loading = false;
      state.dashboardData = action.payload;

      const labels = state.dashboardData.labels;
      const currentIndex = Math.max(labels.length - 1, 0);
      const finance = state.dashboardData.finance;

      state.visualData = {
        actualDate: labels[currentIndex],
        receivable: buildFinanceTrendVisualBlock({
          trend: finance.trends.receivableTotal,
          labels,
          currentIndex,
          breakdownSeries: finance.receivablesBreakdownSeries,
        }),
        payable: buildFinanceTrendVisualBlock({
          trend: finance.trends.payableTotal,
          labels,
          currentIndex,
          breakdownSeries: finance.payablesBreakdownSeries,
        }),
      };
    },
    dashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    debitSetVisualBreakdown: (state, action: PayloadAction<number>) => {
      const dataSeries = state.dashboardData?.finance.receivablesBreakdownSeries;
      if (!dataSeries || !state.visualData) {
        return;
      }
      const next = buildFinanceBreakdownByIndex(dataSeries, action.payload);
      state.visualData.receivable.areaChartSelectedPeriodIndex = next.selectedPeriodIndex;
      state.visualData.receivable.radialChartCategorySlices = next.data;
    },
    creditSetVisualBreakdown: (state, action: PayloadAction<number>) => {
      const dataSeries = state.dashboardData?.finance.payablesBreakdownSeries;
      if (!dataSeries || !state.visualData) {
        return;
      }
      const next = buildFinanceBreakdownByIndex(dataSeries, action.payload);
      state.visualData.payable.areaChartSelectedPeriodIndex = next.selectedPeriodIndex;
      state.visualData.payable.radialChartCategorySlices = next.data;
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  debitSetVisualBreakdown,
  creditSetVisualBreakdown,
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
