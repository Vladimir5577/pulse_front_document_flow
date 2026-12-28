'use client';

import { AnalyticsChartPeriodSlider } from '@/features/Analytics/components/AnalyticsChartPeriodSlider';
import AnalyticsUniversalChart from '@/features/Analytics/components/AnalyticsUniversalChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import {
  CitizenAppealsRootMetricKey,
  type CitizenAppealsRootMetricKeyValue,
} from '@/types/features/analyticsAppeals';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

const METRIC_FALLBACK_TITLES: Record<CitizenAppealsRootMetricKeyValue, string> = {
  [CitizenAppealsRootMetricKey.AppealsTotal]: 'Обращения',
  [CitizenAppealsRootMetricKey.VoicemailTotal]: 'Голосовые',
  [CitizenAppealsRootMetricKey.VoicemailUnprocessedTotal]: 'Необработанные голосовые',
  [CitizenAppealsRootMetricKey.CallsTotal]: 'Всего звонков',
  [CitizenAppealsRootMetricKey.CallsUnansweredTotal]: 'Неотвечено звонков',
};

interface AppealsMetricChartProps {
  metricKey: CitizenAppealsRootMetricKeyValue;
}

export function AppealsMetricChart({ metricKey }: AppealsMetricChartProps) {
  const { dashboardData } = useAppSelector((state) => state.analyticsAppeals);

  const weeks = dashboardData?.weeks ?? [];
  const availableWeeks = dashboardData?.availableWeeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  let unit = '';
  for (let i = weeks.length - 1; i >= 0; i -= 1) {
    const found = weeks[i]!.reports.find((node) => node.metric_key === metricKey)?.unit;
    if (found) {
      unit = found;
      break;
    }
  }

  return (
    <>
      <AnalyticsUniversalChart
        periods={weeks}
        metricKey={metricKey}
        unit={unit}
        fallbackTitle={METRIC_FALLBACK_TITLES[metricKey]}
        chartFooter={
          <AnalyticsChartPeriodSlider
            availableWeeks={availableWeeks}
            reportType={AnalyticsReportType.CitizenAppeals}
          />
        }
      />
      <div className="text-muted mt-4 text-xs">
        Актуальность данных: {actualDateLabel}
      </div>
    </>
  );
}
