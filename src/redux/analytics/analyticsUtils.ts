import { analyticsChartColors } from '@/config';
import { formatValueMillions } from '@/lib/utils';
import { i18n, type FinanceBreakdownLabelKey } from '@/lib/localization';
import type { AnalyticsDashboardData, FinanceTrendVisualBlock } from '@/types/features/analytics';
import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

const chartColors = [...analyticsChartColors];

export type FinanceBreakdownSeries = Record<string, number[]>;

export function buildFinanceStackSeries(dataSeries: FinanceBreakdownSeries | undefined): StackedChartStackSeries[] {
  if (!dataSeries) {
    return [];
  }
  return (Object.keys(dataSeries) as FinanceBreakdownLabelKey[]).map((key, i) => ({
    dataKey: key as string,
    color: chartColors[i % chartColors.length],
    name: i18n(key),
  }));
}

export function buildFinanceStackedChartData(
  trendWithValues: { label: string; value: number }[],
  dataSeries: FinanceBreakdownSeries | undefined,
  stackSeries: StackedChartStackSeries[],
): StackedChartDatum[] {
  if (!dataSeries || stackSeries.length === 0) {
    return trendWithValues.map((p) => ({ label: p.label, value: p.value }));
  }
  return trendWithValues.map((point, i) => {
    const row: StackedChartDatum = { label: point.label, value: point.value };
    stackSeries.forEach((s) => {
      const key = s.dataKey as keyof typeof dataSeries;
      row[s.dataKey] = dataSeries[key][i] ?? 0;
    });
    return row;
  });
}

export function buildFinanceRadialSlices(
  dataSeries: FinanceBreakdownSeries,
  index: number,
): { label: string; value: number; fill: string }[] {
  return (Object.keys(dataSeries) as FinanceBreakdownLabelKey[]).map((key, i) => {
    const typedKey = key as keyof typeof dataSeries;
    return {
      label: i18n(key),
      value: dataSeries[typedKey][index] ?? 0,
      fill: chartColors[i % chartColors.length],
    };
  });
}

export function buildFinanceBreakdownByIndex(dataSeries: FinanceBreakdownSeries, index: number) {
  return {
    selectedPeriodIndex: index,
    data: buildFinanceRadialSlices(dataSeries, index),
  };
}

export function formatFinanceKpiChangePercent(change: number, current: number): string {
  return (change < 0 ? '' : '+') + ((change / current) * 100).toFixed(2) + '%';
}

export type FinanceKpiChangeDirection = 'up' | 'down' | 'flat';

export function getFinanceKpiChangeDirection(change: number): FinanceKpiChangeDirection {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

export function buildFinanceTrendVisualBlock(options: {
  trend: number[];
  labels: string[];
  currentIndex: number;
  breakdownSeries: FinanceBreakdownSeries;
}): FinanceTrendVisualBlock {
  const { trend, labels, currentIndex, breakdownSeries } = options;
  const current = trend[trend.length - 1];
  const change = current - trend[trend.length - 2];
  const trendWithValues = trend.map((value, i) => ({
    value,
    label: labels[i],
  }));
  const stackSeries = buildFinanceStackSeries(breakdownSeries);
  const stackedChartData = buildFinanceStackedChartData(trendWithValues, breakdownSeries, stackSeries);
  const breakdown = buildFinanceBreakdownByIndex(breakdownSeries, currentIndex);
  return {
    kpiChangePercent: formatFinanceKpiChangePercent(change, current),
    kpiChangeDirection: getFinanceKpiChangeDirection(change),
    kpiCurrent: formatValueMillions(current),
    kpiTrend: trend,
    areaChartPeriodTotals: trendWithValues,
    areaChartCategoryStackSeries: stackSeries,
    areaChartStackedPoints: stackedChartData,
    areaChartSelectedPeriodIndex: breakdown.selectedPeriodIndex,
    showStacked: true,
    currentSlice: -1,
    radialChartCategorySlices: breakdown.data,
  };
}
