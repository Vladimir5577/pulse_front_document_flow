'use client';

import AnalyticsUniversalChart from '../../AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { HrRootMetricKey } from '@/types/features/analyticsEmployees';

export default function AnalyticsEmployeesStaffingLevel() {
  const { dashboardData, loading, error } = useAppSelector((state) => state.analyticsEmployees);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        isLoading={!dashboardData && !error}
        metricKey={HrRootMetricKey.StaffingLevelTotal}
        unit="%"
        compareChildMetricsEpsilon={false}
        hideYAxis
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel ?? (loading ? '…' : '—')}
      </div>
    </>
  );
}
