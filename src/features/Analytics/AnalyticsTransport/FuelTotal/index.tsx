'use client';

import AnalyticsUniversalChart from '../../AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { TransportRootMetricKey } from '@/types/features/analyticsTransport';

export default function AnalyticsFuelTotal() {
  const { dashboardData, error } = useAppSelector((state) => state.analyticsTransport);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;
  const unit = lastWeek?.reports.find(
    (node) => node.metric_key === TransportRootMetricKey.MechanicFuelConsumption,
  )?.unit ?? '';

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        isLoading={!dashboardData && !error}
        metricKey={TransportRootMetricKey.MechanicFuelConsumption}
        unit={unit}
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
