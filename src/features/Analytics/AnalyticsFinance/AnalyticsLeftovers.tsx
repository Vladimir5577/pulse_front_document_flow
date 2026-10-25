'use client';

import AnalyticsUniversalChart from '../AnalyticsUniversalChart';
import { useAppSelector } from '@/redux/hooks';
import { FinanceRootMetricKey } from '@/types/features/analytics';

export default function AnalyticsLeftovers() {
  const actualDate = useAppSelector((state) => state.analytics.visualDataKpi?.actualDate);
  const periods = useAppSelector((state) => state.analytics.dashboardData?.weeks ?? []);
  const isLoading = useAppSelector(
    (state) => !state.analytics.dashboardData && !state.analytics.error,
  );

  return (
    <>
      <AnalyticsUniversalChart
        periods={periods}
        isLoading={isLoading}
        metricKey={FinanceRootMetricKey.Cash}
        unit="₽"
        compareChildMetricsEpsilon={10}
      />
      <AnalyticsUniversalChart
        periods={periods}
        isLoading={isLoading}
        metricKey="finance_cash_branches"
        unit="₽"
        compareChildMetricsEpsilon={10}
      />
      {actualDate ? (
        <div className="mt-4 text-xs text-muted">Актуальность данных: {actualDate}</div>
      ) : null}
    </>
  );
}
