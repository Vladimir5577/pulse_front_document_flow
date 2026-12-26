'use client';

import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import AnalyticsUniversalChart from '@/features/Analytics/components/AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { TkoRootMetricKeyValue } from '@/types/features/analyticsTko';

export default function TkoKpiDetail({ metricKey }: { metricKey: TkoRootMetricKeyValue }) {
  const { dashboardData, error } = useAppSelector((state) => state.analyticsTko);

  if (!dashboardData && !error) {
    return <AnalyticsChartSkeleton showSlider={false} />;
  }

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const unit = lastWeek?.reports.find((node) => node.metric_key === metricKey)?.unit ?? '';
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  return (
    <>
      <AnalyticsUniversalChart periods={weeks} metricKey={metricKey} unit={unit} />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
