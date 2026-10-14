import { formatDateHumanized, formatValueMillions } from '@/lib/utils';
import {
  type AnalyticsState,
  type FinanceReportsApiResponse,
  type FinanceKpiCardData,
  FinanceRootMetricKey, type FinanceMetricNode,
} from '@/types/features/analytics';

type FinanceKpiChangeDirection = 'up' | 'down' | 'flat';

export function findRootMetric(
  reports: FinanceMetricNode[],
  metricKey: string,
): FinanceMetricNode | undefined {
  return reports.find((node) => node.metric_key === metricKey);
}

export function extractMetricTrend(
  weeks: FinanceReportsApiResponse['weeks'],
  metricKey: string,
): (number | null)[] {
  return weeks.map((week) => findRootMetric(week.reports, metricKey)?.valueNumber ?? null);
}


function formatFinanceKpiChangePercent(change: number, previous: number): string {
  if (previous === 0) return '';
  const percent = (change / previous) * 100;
  return (percent < 0 ? '' : '+') + percent.toFixed(2) + '%';
}

function getFinanceKpiChangeDirection(change: number): FinanceKpiChangeDirection {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

function buildFinanceKpiBlock(trend: (number | null)[]): FinanceKpiCardData {
  const current = trend[trend.length - 1] ?? null;
  const previous = trend.length >= 2 ? trend[trend.length - 2] : current;
  const change = current != null && previous != null ? current - previous : null;

  return {
    kpiChangePercent: change != null && previous != null ? formatFinanceKpiChangePercent(change, previous) : '',
    kpiChangeDirection: getFinanceKpiChangeDirection(change ?? 0),
    kpiCurrent: current == null ? '—' : formatValueMillions(current),
    kpiTrend: trend,
  };
}

export function buildFinanceKpiVisualDataFromReports(
  data: FinanceReportsApiResponse,
): AnalyticsState['visualDataKpi'] {
  const { weeks } = data;
  if (weeks.length === 0) {
    return null;
  }

  const currentIndex = Math.max(weeks.length - 1, 0);
  const lastWeek = weeks[currentIndex];
  const debitTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Debit);
  const creditTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Credit);
  const cashTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Cash);

  return {
    actualDate: lastWeek ? formatDateHumanized(lastWeek.endDate) : '',
    kpi: {
      debit: buildFinanceKpiBlock(debitTrend),
      credit: buildFinanceKpiBlock(creditTrend),
      cash: buildFinanceKpiBlock(cashTrend),
    },
  };
}
