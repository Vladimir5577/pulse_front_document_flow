'use client';

import AnalyticsUniversalChart from '../../AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { ClientsDepartmentRootMetricKey } from '@/types/features/analyticsClientsDepartment';

export default function AnalyticsContractApplicationsApplyCount() {
  const { dashboardData, error } = useAppSelector((state) => state.analyticsClientsDepartment);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;
  const unit = lastWeek?.reports.find(
    (node) => node.metric_key === ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount,
  )?.unit ?? 'шт.';

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        isLoading={!dashboardData && !error}
        metricKey={ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount}
        unit={unit}
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
