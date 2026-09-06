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
): number[] {
  return weeks.map((week) => findRootMetric(week.reports, metricKey)?.valueNumber ?? 0);
}


/**
 * Дельта «к прошлой неделе» — от базы сравнения, то есть от ПРЕДЫДУЩЕГО
 * значения (FE-26). Раньше делили на текущее: рост 100 → 200 показывался как
 * +50%, а падение 200 → 100 — как −100%. Остальные разделы аналитики считают
 * через (last − prev) / prev, здесь то же самое.
 *
 * От нуля рост в процентах не выражается — показываем прочерк, а не «0.00%».
 */
function formatFinanceKpiChangePercent(change: number, previous: number): string {
  if (previous === 0) {
    return '—';
  }
  return (change < 0 ? '' : '+') + ((change / Math.abs(previous)) * 100).toFixed(2) + '%';
}

function getFinanceKpiChangeDirection(change: number, previous: number): FinanceKpiChangeDirection {
  if (previous === 0) return 'flat';
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

function buildFinanceKpiBlock(trend: number[]): FinanceKpiCardData {
  const current = trend[trend.length - 1] ?? 0;
  const previous = trend.length >= 2 ? trend[trend.length - 2] : current;
  const change = current - previous;

  return {
    kpiChangePercent: formatFinanceKpiChangePercent(change, previous),
    kpiChangeDirection: getFinanceKpiChangeDirection(change, previous),
    kpiCurrent: formatValueMillions(current),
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
