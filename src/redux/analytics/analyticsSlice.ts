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

      // TODO: temp solution, will use format {from, to}
      const labels = state.dashboardData.labels.map(it => it.split('–')[1]);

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
      state.visualData.receivable.currentSlice = -1;
    },
    debitSetCurrentSlice: (state, action: PayloadAction<number>) => {
      if (!state.visualData) {
        return;
      }
      state.visualData.receivable.currentSlice = action.payload;
    },
    debitSetShowStacked: (state, action: PayloadAction<boolean>) => {
      if (!state.visualData) {
        return;
      }
      state.visualData.receivable.showStacked = action.payload;
    },
    creditSetVisualBreakdown: (state, action: PayloadAction<number>) => {
      const dataSeries = state.dashboardData?.finance.payablesBreakdownSeries;
      if (!dataSeries || !state.visualData) {
        return;
      }
      const next = buildFinanceBreakdownByIndex(dataSeries, action.payload);
      state.visualData.payable.areaChartSelectedPeriodIndex = next.selectedPeriodIndex;
      state.visualData.payable.radialChartCategorySlices = next.data;
      state.visualData.payable.currentSlice = -1;
    },
    creditSetShowStacked: (state, action: PayloadAction<boolean>) => {
      if (!state.visualData) {
        return;
      }
      state.visualData.payable.showStacked = action.payload;
    },
    creditSetCurrentSlice: (state, action: PayloadAction<number>) => {
      if (!state.visualData) {
        return;
      }
      state.visualData.payable.currentSlice = action.payload;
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
      state.visualData.balances.currentSlice = -1;
    },
    balancesSetCurrentSlice: (state, action: PayloadAction<number>) => {
      if (!state.visualData) {
        return;
      }
      state.visualData.balances.currentSlice = action.payload;
    },
    balancesSetShowStacked: (state, action: PayloadAction<boolean>) => {
      if (!state.visualData) {
        return;
      }
      state.visualData.balances.showStacked = action.payload;
    },
  },
});

export const {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  debitSetVisualBreakdown,
  debitSetCurrentSlice,
  debitSetShowStacked,
  creditSetVisualBreakdown,
  creditSetShowStacked,
  creditSetCurrentSlice,
  balancesSetVisualBreakdown,
  balancesSetCurrentSlice,
  balancesSetShowStacked,
} = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
