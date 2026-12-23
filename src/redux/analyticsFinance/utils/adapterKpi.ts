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


function formatFinanceKpiChangePercent(change: number, current: number): string {
  if (current === 0) {
    return change === 0 ? '0.00%' : `${change > 0 ? '+' : ''}0.00%`;
  }
  return (change < 0 ? '' : '+') + ((change / current) * 100).toFixed(2) + '%';
}

function getFinanceKpiChangeDirection(change: number): FinanceKpiChangeDirection {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

function buildFinanceKpiBlock(trend: number[]): FinanceKpiCardData {
  const current = trend[trend.length - 1] ?? 0;
  const previous = trend.length >= 2 ? trend[trend.length - 2] : current;
  const change = current - previous;

  return {
    kpiChangePercent: formatFinanceKpiChangePercent(change, current),
    kpiChangeDirection: getFinanceKpiChangeDirection(change),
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
  const salaryTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Salary);
  const taxesTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Taxes);
  const inflowTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Inflow);
  const outflowTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Outflow);

  return {
    actualDate: lastWeek ? formatDateHumanized(lastWeek.endDate) : '',
    kpi: {
      debit: buildFinanceKpiBlock(debitTrend),
      credit: buildFinanceKpiBlock(creditTrend),
      salary: buildFinanceKpiBlock(salaryTrend),
      taxes: buildFinanceKpiBlock(taxesTrend),
      inflow: buildFinanceKpiBlock(inflowTrend),
      outflow: buildFinanceKpiBlock(outflowTrend),
    },
  };
}
