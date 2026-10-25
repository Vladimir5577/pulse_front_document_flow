'use client';

import AnalyticsUniversalChart from '../../AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

export default function AnalyticsComplaintTotal() {
  const { dashboardData, error } = useAppSelector((state) => state.analyticsAppeals);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;
  const unit = lastWeek?.reports.find(
    (node) => node.metric_key === CitizenAppealsRootMetricKey.ComplaintTotal,
  )?.unit ?? '';

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        isLoading={!dashboardData && !error}
        metricKey={CitizenAppealsRootMetricKey.ComplaintTotal}
        unit={unit}
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
