'use client';

import AnalyticsUniversalChart from '../AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { CitizenAppealsRootMetricKeyValue } from '@/types/features/analyticsAppeals';

interface AppealsMetricChartProps {
  metricKey: CitizenAppealsRootMetricKeyValue;
}

export function AppealsMetricChart({ metricKey }: AppealsMetricChartProps) {
  const { dashboardData } = useAppSelector((state) => state.analyticsAppeals);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;
  const unit = lastWeek?.reports.find((node) => node.metric_key === metricKey)?.unit ?? '';

  return (
    <>
      <AnalyticsUniversalChart periods={weeks} metricKey={metricKey} unit={unit} />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
