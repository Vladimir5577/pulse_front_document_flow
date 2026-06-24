'use client';

import { KpiCard } from '@/components/KpiCard';
import { AppealsFullTable } from './AppealsFullTable';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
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

function rootMetricUnit(
  reports: AnalyticsCitizenAppealsMetricNode[],
  metricKey: string,
): string {
  return reports.find((node) => node.metric_key === metricKey)?.unit ?? '';
}

function extractRootMetricTrend(
  weeks: { reports: AnalyticsCitizenAppealsMetricNode[] }[],
  metricKey: string,
): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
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
  const complaintSeries = extractRootMetricTrend(weeks, CitizenAppealsRootMetricKey.ComplaintTotal);

  const lastWeekCalls = lastWeek
    ? rootMetricValue(lastWeek.reports, CitizenAppealsRootMetricKey.CallsTotal)
    : null;
  const lastWeekAppeals = lastWeek
    ? rootMetricValue(lastWeek.reports, CitizenAppealsRootMetricKey.AppealsTotal)
    : null;
  const lastWeekComplaint = lastWeek
    ? rootMetricValue(lastWeek.reports, CitizenAppealsRootMetricKey.ComplaintTotal)
    : null;

  const complaintUnit = lastWeek
    ? rootMetricUnit(lastWeek.reports, CitizenAppealsRootMetricKey.ComplaintTotal)
    : '';
  const callsUnit = lastWeek
    ? rootMetricUnit(lastWeek.reports, CitizenAppealsRootMetricKey.CallsTotal)
    : '';
  const appealsUnit = lastWeek
    ? rootMetricUnit(lastWeek.reports, CitizenAppealsRootMetricKey.AppealsTotal)
    : '';

  const callsDelta = callsSeries.length ? periodOverPeriodDeltaPct(callsSeries) : null;
  const appealsDelta = appealsSeries.length ? periodOverPeriodDeltaPct(appealsSeries) : null;
  const complaintDelta = complaintSeries.length ? periodOverPeriodDeltaPct(complaintSeries) : null;

  const actualDateLabel = lastWeek ? formatDateHumanized(lastWeek.endDate) : null;

  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href="/analytics-appeals/complaints" className="block">
          <KpiCard
            {...kpiIcon}
            title="Жалобы"
            value={lastWeekComplaint ?? ''}
            unit={complaintUnit}
            delta={complaintDelta?.pct}
            deltaDir={complaintDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(complaintSeries)}
            sparkColor="accent"
            deltaColor={complaintDelta?.dir === 'up' ? 'danger' : 'success'}
            isHoverEffect
            dataNotActual
          />
        </Link>
        <Link href="/analytics-appeals/calls" className="block">
          <KpiCard
            {...kpiIcon}
            title="Звонки"
            value={lastWeekCalls ?? ''}
            unit={callsUnit}
            delta={callsDelta?.pct}
            deltaDir={callsDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(callsSeries)}
            sparkColor="accent"
            deltaColor={callsDelta?.dir === 'up' ? 'danger' : 'success'}
            isHoverEffect
          />
        </Link>
        <Link href="/analytics-appeals/appeals" className="block">
          <KpiCard
            {...kpiIcon}
            title="Обращения"
            value={lastWeekAppeals ?? ''}
            unit={appealsUnit}
            delta={appealsDelta?.pct}
            deltaDir={appealsDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(appealsSeries)}
            sparkColor="accent"
            deltaColor={appealsDelta?.dir === 'up' ? 'danger' : 'success'}
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AppealsFullTable/>
      </div>
    </>
  );
}
