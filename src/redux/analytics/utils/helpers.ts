import { formatDateHumanized, formatDayMonthHumanized } from '@/lib/utils';
import type { FinanceMetricNode, FinanceReportsApiResponse } from '@/types/features/analytics';

/** Подпись периода в таблицах аналитики. */
export function formatWeekRangeLabel(startDate: string, endDate: string): string {
  void startDate;
  return formatDateHumanized(endDate);
}

/** Подпись периода на графиках (компактно, без года). */
export function formatWeekChartLabel(startDate: string, endDate: string): string {
  void startDate;
  return formatDayMonthHumanized(endDate);
}

export function findRootMetric(
  reports: FinanceMetricNode[],
  metricKey: string,
): FinanceMetricNode | undefined {
  return reports.find((node) => node.metric_key === metricKey);
}

export function extractMetricTrend(
  weeks: FinanceReportsApiResponse['weeks'],
  metricKey: string,
): number[] {
  return weeks.map((week) => findRootMetric(week.reports, metricKey)?.valueNumber ?? 0);
}
