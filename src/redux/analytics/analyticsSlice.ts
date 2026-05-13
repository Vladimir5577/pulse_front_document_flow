import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { i18nGetValueByKey } from '@/lib/localization';
import { AnalyticsDashboardData, AnalyticsState } from '@/types/features/analytics';

import { buildFinanceBreakdownByIndex, buildFinanceTrendVisualBlock } from './analyticsUtils';

function mapBranchesBreakdownSeries(
  branchesBreakdownSeries: AnalyticsDashboardData['finance']['branchesBreakdownSeries'],
): Record<string, number[]> {
  return branchesBreakdownSeries.reduce<Record<string, number[]>>((acc, branch) => {
    const localizedKey = i18nGetValueByKey(branch.name);
    if (!localizedKey) {
      return acc;
    }
    acc[localizedKey] = branch.values;
    return acc;
  }, {});
}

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

      // TODO: temp solution, wait same format from backend
      const balancesBreakdownSeries = mapBranchesBreakdownSeries(finance.branchesBreakdownSeries);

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
        balances: buildFinanceTrendVisualBlock({
          trend: finance.trends.balanceTotal,
          labels,
          currentIndex,
          breakdownSeries: balancesBreakdownSeries,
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
    balancesSetVisualBreakdown: (state, action: PayloadAction<number>) => {
      const branchesBreakdownSeries = state.dashboardData?.finance.branchesBreakdownSeries;
      if (!branchesBreakdownSeries || !state.visualData) {
        return;
      }
      const dataSeries = mapBranchesBreakdownSeries(branchesBreakdownSeries);
      const next = buildFinanceBreakdownByIndex(dataSeries, action.payload);
      state.visualData.balances.areaChartSelectedPeriodIndex = next.selectedPeriodIndex;
      state.visualData.balances.radialChartCategorySlices = next.data;
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  debitSetVisualBreakdown,
  creditSetVisualBreakdown,
  balancesSetVisualBreakdown,
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
