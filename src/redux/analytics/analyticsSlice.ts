import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';
import { AnalyticsDashboardData, AnalyticsState } from '@/types/features/analytics';
import { i18n } from '@/lib/localization';
import { formatValueMillions } from '@/lib/utils';

const initialState: AnalyticsState = {
  dashboardData: null,
  visualData: null,
  loading: false,
  error: null,
};

export const analyticsRadialChartColors = ['var(--accent)', 'var(--success)', 'var(--warning)', '#a855f7', '#06b6d4'] as const;

const radialChartColors = [...analyticsRadialChartColors];

type ReceivablesBreakdownSeries = AnalyticsDashboardData['finance']['receivablesBreakdownSeries'];

const buildReceivablesStackSeries = (dataSeries: ReceivablesBreakdownSeries | undefined): StackedChartStackSeries[] => {
  if (!dataSeries) {
    return [];
  }
  return (Object.keys(dataSeries) as (keyof ReceivablesBreakdownSeries)[]).map((key, i) => ({
    dataKey: key as string,
    color: radialChartColors[i % radialChartColors.length],
    name: i18n(key),
  }));
};

const buildReceivablesStackedChartData = (
  trendWithValues: { label: string; value: number }[],
  dataSeries: ReceivablesBreakdownSeries | undefined,
  stackSeries: StackedChartStackSeries[],
): StackedChartDatum[] => {
  if (!dataSeries || stackSeries.length === 0) {
    return trendWithValues.map((p) => ({ label: p.label, value: p.value }));
  }
  return trendWithValues.map((point, i) => {
    const row: StackedChartDatum = { label: point.label, value: point.value };
    stackSeries.forEach((s) => {
      const key = s.dataKey as keyof ReceivablesBreakdownSeries;
      row[s.dataKey] = dataSeries[key][i] ?? 0;
    });
    return row;
  });
};

const buildReceivablesBreakdownByIndex = (
  dataSeries: AnalyticsDashboardData['finance']['receivablesBreakdownSeries'],
  index: number,
) => {
  return {
    selectedPeriodIndex: index,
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

      const receivableTrend = state.dashboardData.finance.trends.receivableTotal;
      const receivableCurrent = receivableTrend[receivableTrend.length - 1];
      const receivableChange = receivableCurrent - receivableTrend[receivableTrend.length - 2];
      const labels = state.dashboardData.labels;
      const currentIndex = Math.max(labels.length - 1, 0);
      const trendWithValues = receivableTrend.map((it: number, i: number) => ({
        value: it,
        label: labels[i]
      }));
      const receivablesSeries = state.dashboardData.finance.receivablesBreakdownSeries;
      const stackSeries = buildReceivablesStackSeries(receivablesSeries);
      const stackedChartData = buildReceivablesStackedChartData(trendWithValues, receivablesSeries, stackSeries);
      const receivablesBreakdown = buildReceivablesBreakdownByIndex(
        receivablesSeries,
        currentIndex,
      );
      state.visualData = {
        actualDate: labels[currentIndex],
        receivable: {
          kpiChangePercent: (receivableChange < 0 ? '-' : '+') + (receivableChange / receivableCurrent * 100).toFixed(2) + '%',
          kpiChangeDirection: receivableChange > 0 ? 'up' : receivableChange < 0 ? 'down' : 'flat',
          kpiCurrent: formatValueMillions(receivableCurrent),
          kpiTrend: receivableTrend,
          areaChartPeriodTotals: trendWithValues,
          areaChartCategoryStackSeries: stackSeries,
          areaChartStackedPoints: stackedChartData,
          areaChartSelectedPeriodIndex: receivablesBreakdown.selectedPeriodIndex,
          radialChartCategorySlices: receivablesBreakdown.data,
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
      const next = buildReceivablesBreakdownByIndex(dataSeries, action.payload);
      state.visualData.receivable.areaChartSelectedPeriodIndex = next.selectedPeriodIndex;
      state.visualData.receivable.radialChartCategorySlices = next.data;
    },
  },
});

export const { dashboardDataFetch, dashboardDataFetched, dashboardDataFetchError, debitSetVisualBreakdown } = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
