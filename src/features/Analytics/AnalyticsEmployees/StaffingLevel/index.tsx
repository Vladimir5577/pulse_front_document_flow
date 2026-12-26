'use client';

import { AnalyticsChartPeriodSlider } from '@/features/Analytics/components/AnalyticsChartPeriodSlider';
import AnalyticsUniversalChart from '@/features/Analytics/components/AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { HrRootMetricKey } from '@/types/features/analyticsEmployees';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

export default function AnalyticsEmployeesStaffingLevel() {
  const { dashboardData, loading } = useAppSelector((state) => state.analyticsEmployees);

  const weeks = dashboardData?.weeks ?? [];
  const availableWeeks = dashboardData?.availableWeeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        metricKey={HrRootMetricKey.StaffingLevelTotal}
        unit="%"
        compareChildMetricsEpsilon={false}
        hideYAxis
        chartFooter={
          <AnalyticsChartPeriodSlider
            availableWeeks={availableWeeks}
            reportType={AnalyticsReportType.Hr}
          />
        }
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel ?? (loading ? '…' : '—')}
      </div>
    </>
  );
}
