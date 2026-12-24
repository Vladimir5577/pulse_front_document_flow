'use client';

import { AnalyticsChartPeriodSlider } from '@/features/Analytics/AnalyticsChartPeriodSlider';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { ClientsDepartmentRootMetricKey } from '@/types/features/analyticsClientsDepartment';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

import AnalyticsUniversalChart from '../../AnalyticsUniversalChart';

export default function AnalyticsContractApplicationsApplyCount() {
  const { dashboardData } = useAppSelector((state) => state.analyticsClientsDepartment);

  const weeks = dashboardData?.weeks ?? [];
  const availableWeeks = dashboardData?.availableWeeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;
  const unit = lastWeek?.reports.find(
    (node) => node.metric_key === ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount,
  )?.unit ?? 'шт.';

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        metricKey={ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount}
        unit={unit}
        chartFooter={
          <AnalyticsChartPeriodSlider
            availableWeeks={availableWeeks}
            reportType={AnalyticsReportType.ClientsDepartment}
          />
        }
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
