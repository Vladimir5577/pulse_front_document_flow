import { formatValueMillions } from '@/lib/utils';
import {
  type AnalyticsState,
  type FinanceReportsApiResponse,
  type FinanceKpiCardData,
  FinanceRootMetricKey,
} from '@/types/features/analytics';

import {
  extractMetricTrend,
  formatIsoDateToDdMm,
  formatWeekRangeLabel,
} from './helpers';

type FinanceKpiChangeDirection = 'up' | 'down' | 'flat';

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

  const labels = weeks.map((week) => formatWeekRangeLabel(week.startDate, week.endDate));
  const shortLabels = weeks.map((week) => formatIsoDateToDdMm(week.endDate));
  const currentIndex = Math.max(labels.length - 1, 0);
  const debitTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Debit);
  const creditTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Credit);
  const cashTrend = extractMetricTrend(weeks, FinanceRootMetricKey.Cash);

  return {
    actualDate: shortLabels[currentIndex] ?? '',
    kpi: {
      debit: buildFinanceKpiBlock(debitTrend),
      credit: buildFinanceKpiBlock(creditTrend),
      cash: buildFinanceKpiBlock(cashTrend),
    },
  };
}
