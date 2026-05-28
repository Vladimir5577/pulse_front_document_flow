'use client';

import HeaderDashboard from '@/features/HeaderDashboard';
import { KpiCard } from '@/components/KpiCard';
import { EmployeesFullTable } from './EmployeesFullTable';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
import {
  HrRootMetricKey,
  type AnalyticsHrMetricNode,
} from '@/types/features/analyticsEmployees';
import type { FinanceReportsApiResponse } from '@/types/features/analytics';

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

function periodOverPeriodDeltaPercentagePoints(
  series: number[],
): { text: string; dir: 'up' | 'down' | 'flat' } | null {
  if (series.length < 2) {
    return null;
  }
  const prev = series[series.length - 2]!;
  const last = series[series.length - 1]!;
  const diff = last - prev;
  const dir = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
  const sign = diff > 0 ? '+' : '';
  return { text: `${sign}${diff.toFixed(1)} п.п.`, dir };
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
  reports: AnalyticsHrMetricNode[],
  metricKey: string,
): number | null {
  return reports.find((node) => node.metric_key === metricKey)?.valueNumber ?? null;
}

function extractRootMetricTrend(
  weeks: { reports: AnalyticsHrMetricNode[] }[],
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
  icon: 'users' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

export default function AnalyticsPage() {
  const { dashboardData, loading } = useAppSelector((state) => state.analyticsEmployees);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];

  const headcountSeries = extractRootMetricTrend(weeks, HrRootMetricKey.StaffActualTotal);
  const hiredSeries = extractRootMetricTrend(weeks, HrRootMetricKey.HiredTotal);
  const firedSeries = extractRootMetricTrend(weeks, HrRootMetricKey.FiredTotal);
  const staffingLevelSeries = extractRootMetricTrend(weeks, HrRootMetricKey.StaffingLevelTotal);

  const lastWeekHeadcount = lastWeek
    ? rootMetricValue(lastWeek.reports, HrRootMetricKey.StaffActualTotal)
    : null;
  const lastWeekHired = lastWeek
    ? rootMetricValue(lastWeek.reports, HrRootMetricKey.HiredTotal)
    : null;
  const lastWeekFired = lastWeek
    ? rootMetricValue(lastWeek.reports, HrRootMetricKey.FiredTotal)
    : null;
  const lastWeekStaffingLevel = lastWeek
    ? rootMetricValue(lastWeek.reports, HrRootMetricKey.StaffingLevelTotal)
    : null;

  const headcountDelta = headcountSeries.length ? periodOverPeriodDeltaPct(headcountSeries) : null;
  const hiredDelta = hiredSeries.length ? periodOverPeriodDeltaPct(hiredSeries) : null;
  const firedDelta = firedSeries.length ? periodOverPeriodDeltaPct(firedSeries) : null;
  const staffingLevelDelta = staffingLevelSeries.length
    ? periodOverPeriodDeltaPercentagePoints(staffingLevelSeries)
    : null;

  const actualDateLabel = lastWeekEndDateLabel(weeks);

  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-6">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          <KpiCard
            {...kpiIcon}
            title="Всего Сотрудников"
            value={lastWeekHeadcount ?? ''}
            unit="человек"
            delta={headcountDelta?.pct}
            deltaDir={headcountDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(headcountSeries)}
            sparkColor="accent"
          />
          <KpiCard
            {...kpiIcon}
            title="Принято Сотрудников"
            value={lastWeekHired ?? ''}
            unit="человек"
            delta={hiredDelta?.pct}
            deltaDir={hiredDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(hiredSeries)}
            deltaColor="muted"
            sparkColor="accent"
          />
          <KpiCard
            {...kpiIcon}
            title="Уволено Сотрудников"
            value={lastWeekFired ?? ''}
            unit="человек"
            delta={firedDelta?.pct}
            deltaDir={firedDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(firedSeries)}
            deltaColor="muted"
            sparkColor="accent"
          />
          <KpiCard
            {...kpiIcon}
            title="Кадровая нагрузка"
            value={lastWeekStaffingLevel != null ? lastWeekStaffingLevel.toFixed(1) : ''}
            unit="%"
            delta={staffingLevelDelta?.text}
            deltaDir={staffingLevelDelta?.dir}
            deltaColor="muted"
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(staffingLevelSeries)}
            sparkColor="accent"
          />
        </div>
        <div className="flex flex-col gap-2">
          <div>
            <Link
              className="mt-2 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
              href="/analytics-employees/employees-turnover"
            >
              Текучесть кадров
            </Link>
          </div>
          <EmployeesFullTable />
        </div>
        <div className="text-muted mt-4 text-xs">
          Актуальность данных: {actualDateLabel ?? (loading ? '…' : '—')}
        </div>
      </div>
    </>
  );
}
