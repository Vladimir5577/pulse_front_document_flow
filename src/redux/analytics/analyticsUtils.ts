import { analyticsChartColors } from '@/config';
import { i18n } from '@/lib/localization';
import type { AnalyticsDashboardData } from '@/types/features/analytics';
import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

const chartColors = [...analyticsChartColors];

export type ReceivablesBreakdownSeries = AnalyticsDashboardData['finance']['receivablesBreakdownSeries'];

export function buildReceivablesStackSeries(
  dataSeries: ReceivablesBreakdownSeries | undefined,
): StackedChartStackSeries[] {
  if (!dataSeries) {
    return [];
  }
  return (Object.keys(dataSeries) as (keyof ReceivablesBreakdownSeries)[]).map((key, i) => ({
    dataKey: key as string,
    color: chartColors[i % chartColors.length],
    name: i18n(key),
  }));
}

export function buildReceivablesStackedChartData(
  trendWithValues: { label: string; value: number }[],
  dataSeries: ReceivablesBreakdownSeries | undefined,
  stackSeries: StackedChartStackSeries[],
): StackedChartDatum[] {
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
}

export function buildRadialPieSlicesForReceivableBreakdown(
  dataSeries: ReceivablesBreakdownSeries,
  index: number,
): { label: string; value: number; fill: string }[] {
  return Object.keys(dataSeries).map((key, i) => {
    const typedKey = key as keyof typeof dataSeries;
    return {
      label: i18n(typedKey),
      value: dataSeries[typedKey][index] ?? 0,
      fill: chartColors[i % chartColors.length],
    };
  });
}

export function buildReceivablesBreakdownByIndex(
  dataSeries: ReceivablesBreakdownSeries,
  index: number,
) {
  return {
    selectedPeriodIndex: index,
    data: buildRadialPieSlicesForReceivableBreakdown(dataSeries, index),
  };
}

/** Процент изменения KPI дебиторки: префикс `-`/`+` и доля от текущего значения. */
export function formatReceivableKpiChangePercent(change: number, current: number): string {
  return (change < 0 ? '-' : '+') + ((change / current) * 100).toFixed(2) + '%';
}

export type ReceivableKpiChangeDirection = 'up' | 'down' | 'flat';

/** Направление изменения KPI дебиторки по приросту относительно предыдущего периода. */
export function getReceivableKpiChangeDirection(change: number): ReceivableKpiChangeDirection {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}
