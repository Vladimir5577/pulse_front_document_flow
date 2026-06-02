'use client';

import AnalyticsUniversalChart from '../AnalyticsUniversalChart';
import { useAppSelector } from '@/redux/hooks';
import { FinanceRootMetricKey } from '@/types/features/analytics';

export default function AnalyticsCredit() {
  const actualDate = useAppSelector((state) => state.analytics.visualDataKpi?.actualDate);
  const periods = useAppSelector((state) => state.analytics.dashboardData?.weeks ?? []);

  return (
    <>
      <AnalyticsUniversalChart
        periods={periods}
        metricKey={FinanceRootMetricKey.Credit}
        unit="₽"
        compareChildMetricsEpsilon={10}
      />
      {actualDate ? (
        <div className="mt-4 text-xs text-muted">Актуальность данных: {actualDate}</div>
      ) : null}
    </>
  );
}
