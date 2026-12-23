'use client';

import AnalyticsUniversalChart from '../AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { TransportRootMetricKey } from '@/types/features/analyticsTransport';

export default function LubricantsCost() {
  const { dashboardData } = useAppSelector((state) => state.analyticsTransport);
  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        metricKey={TransportRootMetricKey.LubricantsCost}
        unit="₽"
        compareChildMetricsEpsilon={10}
        variant="bar"
      />
      {actualDateLabel ? (
        <div className="text-muted mt-4 text-xs">Актуальность данных: {actualDateLabel}</div>
      ) : null}
    </>
  );
}
