'use client';

import { KpiCard } from '@/components/KpiCard';
import { TransportFullTable } from './TransportFullTable';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
import {
  TransportRootMetricKey,
  type AnalyticsTransportMetricNode,
} from '@/types/features/analyticsTransport';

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

function rootMetricNode(
  reports: AnalyticsTransportMetricNode[],
  metricKey: string,
): AnalyticsTransportMetricNode | undefined {
  return reports.find((node) => node.metric_key === metricKey);
}

function rootMetricValue(
  reports: AnalyticsTransportMetricNode[],
  metricKey: string,
): number | null {
  return rootMetricNode(reports, metricKey)?.valueNumber ?? null;
}

function rootMetricUnit(
  reports: AnalyticsTransportMetricNode[],
  metricKey: string,
): string {
  return rootMetricNode(reports, metricKey)?.unit ?? '';
}

function extractRootMetricTrend(
  weeks: { reports: AnalyticsTransportMetricNode[] }[],
  metricKey: string,
): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
}

const kpiIcon = {
  icon: 'truck' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

export default function AnalyticsTransport() {
  const { dashboardData } = useAppSelector((state) => state.analyticsTransport);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const mechanicFuelSeries = extractRootMetricTrend(weeks, TransportRootMetricKey.MechanicFuelConsumption);
  const lastWeekMechanicFuel = lastWeek
    ? rootMetricValue(lastWeek.reports, TransportRootMetricKey.MechanicFuelConsumption)
    : null;
  const mechanicFuelUnit = lastWeek
    ? rootMetricUnit(lastWeek.reports, TransportRootMetricKey.MechanicFuelConsumption)
    : '';
  const mechanicFuelDelta = mechanicFuelSeries.length
    ? periodOverPeriodDeltaPct(mechanicFuelSeries)
    : null;

  return (
    <>
      <div className="mb-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4 md:mb-6 md:gap-5">
        <Link href={'/analytics-transport/fuel'} className="block">
          <KpiCard
            {...kpiIcon}
            title="Расход топлива"
            value={lastWeekMechanicFuel ?? ''}
            unit={mechanicFuelUnit}
            delta={mechanicFuelDelta?.pct}
            deltaDir={mechanicFuelDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(mechanicFuelSeries)}
            sparkColor="accent"
            isHoverEffect
            dataNotActual
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <TransportFullTable />
      </div>
    </>
  );
}
