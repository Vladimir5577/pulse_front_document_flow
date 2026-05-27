import type { FinanceMetricNode, FinanceReportsApiResponse } from '@/types/features/analytics';

export function formatIsoDateToDdMm(iso: string): string {
  const [, month, day] = iso.split('-');
  return `${day}.${month}`;
}

export function formatWeekRangeLabel(startDate: string, endDate: string): string {
  return `${formatIsoDateToDdMm(endDate)}`;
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
