'use client';

import { AnalyticsChartPeriodSlider } from '@/features/Analytics/components/AnalyticsChartPeriodSlider';
import AnalyticsUniversalChart from '@/features/Analytics/components/AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { AnalyticsReportType } from '@/types/features/analyticsReports';
import { TransportRootMetricKey } from '@/types/features/analyticsTransport';

export default function LubricantsCost() {
  const { dashboardData } = useAppSelector((state) => state.analyticsTransport);
  const weeks = dashboardData?.weeks ?? [];
  const availableWeeks = dashboardData?.availableWeeks ?? [];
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
        chartFooter={
          <AnalyticsChartPeriodSlider
            availableWeeks={availableWeeks}
            reportType={AnalyticsReportType.Transport}
          />
        }
      />
      {actualDateLabel ? (
        <div className="text-muted mt-4 text-xs">Актуальность данных: {actualDateLabel}</div>
      ) : null}
    </>
  );
}
