'use client';

import HeaderDashboard from '@/features/HeaderDashboard';
import { KpiCard } from '@/components/KpiCard';
import { TableAnalytics } from '@/components/TableAnalytics';
import { useAppSelector } from '@/redux/hooks';
import {
  CitizenAppealsRootMetricKey,
  type AnalyticsCitizenAppealsMetricNode,
} from '@/types/features/analyticsAppeals';

function periodOverPeriodDeltaPct(series: number[]): { pct: string; dir: 'up' | 'down' | 'flat' } | null {
  if (series.length < 2) {
    return null;
  }
  const prev = series[series.length - 2]!;
  const last = series[series.length - 1]!;
  if (prev === 0) {
    if (last === 0) {
      return null;
    }
    return { pct: '—', dir: last > 0 ? 'up' : 'flat' };
  }
  const raw = ((last - prev) / prev) * 100;
  const dir = raw > 0 ? 'up' : raw < 0 ? 'down' : 'flat';
  return { pct: `${raw.toFixed(2)}%`, dir };
}

function sparkSafe(values: number[] | undefined): number[] | undefined {
  if (!values?.length) {
    return;
  }
  if (values.length < 2) {
    return [0, values[0]];
  }
  return values;
}

function rootMetricValue(
  reports: AnalyticsCitizenAppealsMetricNode[],
  metricKey: string,
): number | null {
  return reports.find((node) => node.metric_key === metricKey)?.valueNumber ?? null;
}

function extractRootMetricTrend(
  weeks: { reports: AnalyticsCitizenAppealsMetricNode[] }[],
  metricKey: string,
): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
}

function lastWeekEndDateLabel(weeks: { endDate: string }[] | undefined): string | null {
  const last = weeks?.[weeks.length - 1];
  if (!last) {
    return null;
  }
  const [year, month, day] = last.endDate.split('-');
  return `${day}.${month}.${year}`;
}

const kpiIcon = {
  icon: 'bell' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

export default function AnalyticsPage() {
  const { dashboardData } = useAppSelector((state) => state.analyticsAppeals);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];

  const callsSeries = extractRootMetricTrend(weeks, CitizenAppealsRootMetricKey.CallsTotal);
  const appealsSeries = extractRootMetricTrend(weeks, CitizenAppealsRootMetricKey.AppealsTotal);

  const lastWeekCalls = lastWeek
    ? rootMetricValue(lastWeek.reports, CitizenAppealsRootMetricKey.CallsTotal)
    : null;
  const lastWeekAppeals = lastWeek
    ? rootMetricValue(lastWeek.reports, CitizenAppealsRootMetricKey.AppealsTotal)
    : null;

  const callsDelta = callsSeries.length ? periodOverPeriodDeltaPct(callsSeries) : null;
  const appealsDelta = appealsSeries.length ? periodOverPeriodDeltaPct(appealsSeries) : null;

  const actualDateLabel = lastWeekEndDateLabel(weeks);

  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-6">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          <KpiCard
            {...kpiIcon}
            title="Звонки"
            value={lastWeekCalls ?? ''}
            unit="штук"
            delta={callsDelta?.pct}
            deltaDir={callsDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(callsSeries)}
            sparkColor="accent"
            deltaColor={callsDelta?.dir === 'up' ? 'danger' : 'success'}
          />
          <KpiCard
            {...kpiIcon}
            title="Обращения"
            value={lastWeekAppeals ?? ''}
            unit="штук"
            delta={appealsDelta?.pct}
            deltaDir={appealsDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(appealsSeries)}
            sparkColor="accent"
            deltaColor={appealsDelta?.dir === 'up' ? 'danger' : 'success'}
          />
        </div>
        <TableAnalytics
          title="Полные данные аналитики обращений"
          dashboardData={dashboardData}
        />
        <div className="text-muted mt-4 text-xs">
          Актуальность данных: {actualDateLabel}
        </div>
      </div>
    </>
  );
}
