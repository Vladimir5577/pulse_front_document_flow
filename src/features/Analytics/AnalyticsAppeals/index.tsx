'use client';

import { KpiCard } from '@/components/KpiCard';
import { AppealsFullTable } from './AppealsFullTable';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
import {
  CitizenAppealsRootMetricKey,
  type AnalyticsCitizenAppealsMetricNode,
} from '@/types/features/analyticsAppeals';

function periodOverPeriodDeltaPct(
  series: (number | null)[],
): { pct: string; dir: 'up' | 'down' | 'flat' } | null {
  if (series.length < 2) {
    return null;
  }
  const prev = series[series.length - 2] ?? null;
  const last = series[series.length - 1] ?? null;
  if (prev === null || last === null) {
    return null;
  }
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

function sparkSafe(values: (number | null)[] | undefined): number[] | undefined {
  const numeric = values?.filter((v): v is number => v !== null) ?? [];
  if (!numeric.length) {
    return;
  }
  if (numeric.length < 2) {
    return [0, numeric[0]!];
  }
  return numeric;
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
): (number | null)[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey));
}

const kpiIconStyle = {
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

const APPEALS_KPI_CARDS = [
  {
    href: '/analytics-appeals/appeals',
    title: 'Обращения',
    metricKey: CitizenAppealsRootMetricKey.AppealsTotal,
    icon: 'bell' as const,
  },
  {
    href: '/analytics-appeals/voicemail',
    title: 'Голосовые',
    metricKey: CitizenAppealsRootMetricKey.VoicemailTotal,
    icon: 'bell' as const,
  },
  {
    href: '/analytics-appeals/voicemail-unprocessed',
    title: 'Необработанные голосовые',
    metricKey: CitizenAppealsRootMetricKey.VoicemailUnprocessedTotal,
    icon: 'bell' as const,
  },
  {
    href: '/analytics-appeals/calls',
    title: 'Всего звонков',
    metricKey: CitizenAppealsRootMetricKey.CallsTotal,
    icon: 'phone' as const,
  },
  {
    href: '/analytics-appeals/calls-unanswered',
    title: 'Неотвечено звонков',
    metricKey: CitizenAppealsRootMetricKey.CallsUnansweredTotal,
    icon: 'phone' as const,
  },
] as const;

export default function AnalyticsPage() {
  const { dashboardData } = useAppSelector((state) => state.analyticsAppeals);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];

  return (
    <>
      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {APPEALS_KPI_CARDS.map(({ href, title, metricKey, icon }) => {
          const series = extractRootMetricTrend(weeks, metricKey);
          const lastValue = lastWeek ? rootMetricValue(lastWeek.reports, metricKey) : null;
          const unit = lastWeek ? rootMetricUnit(lastWeek.reports, metricKey) : '';
          const delta = series.length ? periodOverPeriodDeltaPct(series) : null;

          return (
            <Link key={href} href={href} className="block">
              <KpiCard
                {...kpiIconStyle}
                icon={icon}
                title={title}
                value={lastValue ?? ''}
                unit={unit}
                delta={delta?.pct}
                deltaDir={delta?.dir}
                deltaSuffix="к прошлой неделе"
                spark={sparkSafe(series)}
                sparkColor="accent"
                deltaColor={delta?.dir === 'up' ? 'danger' : delta?.dir === 'down' ? 'success' : 'muted'}
                isHoverEffect
              />
            </Link>
          );
        })}
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AppealsFullTable />
      </div>
    </>
  );
}
