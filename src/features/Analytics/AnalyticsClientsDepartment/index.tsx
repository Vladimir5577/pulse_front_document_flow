'use client';

import { KpiCard } from '@/components/KpiCard';
import { ClientsDepartmentFullTable } from './ClientsDepartmentFullTable';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
import {
  ClientsDepartmentRootMetricKey,
  type AnalyticsClientsDepartmentMetricNode,
} from '@/types/features/analyticsClientsDepartment';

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
  reports: AnalyticsClientsDepartmentMetricNode[],
  metricKey: string,
): AnalyticsClientsDepartmentMetricNode | undefined {
  return reports.find((node) => node.metric_key === metricKey);
}

function rootMetricValue(
  reports: AnalyticsClientsDepartmentMetricNode[],
  metricKey: string,
): number | null {
  return rootMetricNode(reports, metricKey)?.valueNumber ?? null;
}

function rootMetricUnit(
  reports: AnalyticsClientsDepartmentMetricNode[],
  metricKey: string,
): string {
  return rootMetricNode(reports, metricKey)?.unit ?? '';
}

function extractRootMetricTrend(
  weeks: { reports: AnalyticsClientsDepartmentMetricNode[] }[],
  metricKey: string,
): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
}

const kpiIcon = {
  icon: 'inbox' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

export default function AnalyticsClientsDepartment() {
  const { dashboardData } = useAppSelector((state) => state.analyticsClientsDepartment);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const metricKey = ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount;
  const applyCountSeries = extractRootMetricTrend(weeks, metricKey);
  const lastWeekApplyCount = lastWeek ? rootMetricValue(lastWeek.reports, metricKey) : null;
  const applyCountUnit = lastWeek ? rootMetricUnit(lastWeek.reports, metricKey) : 'шт.';
  const applyCountTitle = 'Заявки на договор';
  const applyCountDelta = applyCountSeries.length ? periodOverPeriodDeltaPct(applyCountSeries) : null;

  return (
    <>
      <div className="mb-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4 md:mb-6 md:gap-5">
        <Link href="/analytics-clients-department/contract-applications" className="block">
          <KpiCard
            {...kpiIcon}
            title={applyCountTitle}
            value={lastWeekApplyCount ?? ''}
            unit={applyCountUnit}
            delta={applyCountDelta?.pct}
            deltaDir={applyCountDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(applyCountSeries)}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <ClientsDepartmentFullTable />
      </div>
    </>
  );
}
