'use client';

import { AnalyticsChartPeriodSlider } from '@/features/Analytics/components/AnalyticsChartPeriodSlider';
import AnalyticsUniversalChart from '@/features/Analytics/components/AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { FinanceRootMetricKey } from '@/types/features/analytics';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

export default function AnalyticsSalary() {
  const periods = useAppSelector((state) => state.analytics.dashboardData?.weeks ?? []);
  const availableWeeks = useAppSelector((state) => state.analytics.dashboardData?.availableWeeks ?? []);
  const lastWeek = periods[periods.length - 1];
  const actualDate = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  return (
    <>
      <AnalyticsUniversalChart
        periods={periods}
        metricKey={FinanceRootMetricKey.Salary}
        unit="₽"
        compareChildMetricsEpsilon={10}
        variant="bar"
        chartFooter={
          <AnalyticsChartPeriodSlider
            availableWeeks={availableWeeks}
            reportType={AnalyticsReportType.Finance}
          />
        }
      />
      {actualDate ? (
        <div className="mt-4 text-xs text-muted">Актуальность данных: {actualDate}</div>
      ) : null}
    </>
  );
}
