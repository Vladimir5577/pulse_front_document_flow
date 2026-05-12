import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { AnalyticsDashboardData, AnalyticsState } from '@/types/features/analytics';
import { formatValueMillions } from '@/lib/utils';

import {
  buildReceivablesBreakdownByIndex,
  buildReceivablesStackedChartData,
  buildReceivablesStackSeries,
  formatReceivableKpiChangePercent,
  getReceivableKpiChangeDirection,
} from './analyticsUtils';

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

      const receivableTrend = state.dashboardData.finance.trends.receivableTotal;
      const receivableCurrent = receivableTrend[receivableTrend.length - 1];
      const receivableChange = receivableCurrent - receivableTrend[receivableTrend.length - 2];
      const labels = state.dashboardData.labels;
      const currentIndex = Math.max(labels.length - 1, 0);
      const trendWithValues = receivableTrend.map((it: number, i: number) => ({
        value: it,
        label: labels[i],
      }));
      const receivablesSeries = state.dashboardData.finance.receivablesBreakdownSeries;
      const stackSeries = buildReceivablesStackSeries(receivablesSeries);
      const stackedChartData = buildReceivablesStackedChartData(trendWithValues, receivablesSeries, stackSeries);
      const receivablesBreakdown = buildReceivablesBreakdownByIndex(receivablesSeries, currentIndex);
      const radialSlices = receivablesBreakdown.data;
      state.visualData = {
        actualDate: labels[currentIndex],
        receivable: {
          kpiChangePercent: formatReceivableKpiChangePercent(receivableChange, receivableCurrent),
          kpiChangeDirection: getReceivableKpiChangeDirection(receivableChange),
          kpiCurrent: formatValueMillions(receivableCurrent),
          kpiTrend: receivableTrend,
          areaChartPeriodTotals: trendWithValues,
          areaChartCategoryStackSeries: stackSeries,
          areaChartStackedPoints: stackedChartData,
          areaChartSelectedPeriodIndex: receivablesBreakdown.selectedPeriodIndex,
          radialChartCategorySlices: radialSlices,
        },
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
      const next = buildReceivablesBreakdownByIndex(dataSeries, action.payload);
      state.visualData.receivable.areaChartSelectedPeriodIndex = next.selectedPeriodIndex;
      state.visualData.receivable.radialChartCategorySlices = next.data;
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError, 
  debitSetVisualBreakdown
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
