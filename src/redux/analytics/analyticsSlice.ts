import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { AnalyticsDashboardData, AnalyticsState } from '@/types/features/analytics';
import { i18n } from '@/lib/localization';
import { formatValueMillions } from '@/lib/utils';

const initialState: AnalyticsState = {
  dashboardData: null,
  visualData: null,
  loading: false,
  error: null,
};

const radialChartColors = ['#16a34a', '#2563eb', '#f97316', '#a855f7', '#06b6d4'];

const buildReceivablesBreakdownByIndex = (
  dataSeries: AnalyticsDashboardData['finance']['receivablesBreakdownSeries'],
  index: number,
) => {
  return {
    periodIndex: index,
    data: Object.keys(dataSeries).map((key, i) => {
      const typedKey = key as keyof typeof dataSeries;
      return {
        label: i18n(typedKey),
        value: dataSeries[typedKey][index] ?? 0,
        fill: radialChartColors[i % radialChartColors.length],
      };
    })
  };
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
      const dashboardData = action.payload;

      const receivableTrend = dashboardData.finance.trends.receivableTotal;
      const receivableCurrent = receivableTrend[receivableTrend.length - 1];
      const receivableChange = receivableCurrent - receivableTrend[receivableTrend.length - 2];
      const labels = dashboardData.labels;
      const currentIndex = Math.max(labels.length - 1, 0);
      state.visualData = {
        actualDate: labels[currentIndex],
        receivable: {
          changePercent: (receivableChange < 0 ? '-' : '+') + (receivableChange / receivableCurrent * 100).toFixed(2) + '%',
          changeDirection: receivableChange > 0 ? 'up' : 'down',
          current: formatValueMillions(receivableCurrent),
          trend: receivableTrend,
          trendWithValues: receivableTrend.map((it: number, i: number) => ({
            value: it,
            label: labels[i]
          })),
          breakdown: buildReceivablesBreakdownByIndex(
            dashboardData.finance.receivablesBreakdownSeries,
            currentIndex,
          ),
        }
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
      state.visualData.receivable.breakdown = buildReceivablesBreakdownByIndex(
        dataSeries,
        action.payload,
      );
    },
  },
});

export const { dashboardDataFetch, dashboardDataFetched, dashboardDataFetchError, debitSetVisualBreakdown } = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
