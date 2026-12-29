'use client';

import { AnalyticsChartPeriodSlider } from '@/features/Analytics/components/AnalyticsChartPeriodSlider';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import AnalyticsUniversalChart from '@/features/Analytics/components/AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import { AnalyticsReportType } from '@/types/features/analyticsReports';
import type { TkoRootMetricKeyValue } from '@/types/features/analyticsTko';

import { TKO_SUMMARY_MAX_LIMIT } from './utils/parseTkoMetricKey';

export default function TkoKpiDetail({ metricKey }: { metricKey: TkoRootMetricKeyValue }) {
  const { dashboardData, error } = useAppSelector((state) => state.analyticsTko);

  if (!dashboardData && !error) {
    return <AnalyticsChartSkeleton />;
  }

  const weeks = dashboardData?.weeks ?? [];
  const availableWeeks = dashboardData?.availableWeeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const unit = lastWeek?.reports.find((node) => node.metric_key === metricKey)?.unit ?? '';
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;
  const maxSpanHint =
    availableWeeks.length > TKO_SUMMARY_MAX_LIMIT
      ? `макс. ${TKO_SUMMARY_MAX_LIMIT} нед.`
      : undefined;

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        metricKey={metricKey}
        unit={unit}
        chartFooter={
          <AnalyticsChartPeriodSlider
            availableWeeks={availableWeeks}
            reportType={AnalyticsReportType.Tko}
            maxSpan={TKO_SUMMARY_MAX_LIMIT}
            maxSpanHint={maxSpanHint}
          />
        }
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
