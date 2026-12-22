'use client';

import AnalyticsUniversalChart from '../AnalyticsUniversalChart';
import { useAppSelector } from '@/redux/hooks';
import { FinanceRootMetricKey } from '@/types/features/analytics';

export default function AnalyticsSalary() {
  const actualDate = useAppSelector((state) => state.analytics.visualDataKpi?.actualDate);
  const periods = useAppSelector((state) => state.analytics.dashboardData?.weeks ?? []);

  return (
    <>
      <AnalyticsUniversalChart
        periods={periods}
        metricKey={FinanceRootMetricKey.Salary}
        unit="₽"
        compareChildMetricsEpsilon={10}
        variant="bar"
      />
      {actualDate ? (
        <div className="mt-4 text-xs text-muted">Актуальность данных: {actualDate}</div>
      ) : null}
    </>
  );
}
