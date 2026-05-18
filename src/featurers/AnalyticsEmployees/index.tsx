'use client';

import HeaderDashboard from '@/featurers/HeaderDashboard';
import { KpiCard } from '@/components/KpiCard';

import { useAppSelector } from '@/redux/hooks';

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

function lastSeriesValue(values: number[] | undefined): number | undefined {
  if (!values?.length) {
    return undefined;
  }
  return values[values.length - 1];
}

function lastActualLabel(labels: string[] | undefined): string | null {
  if (!labels?.length) {
    return null;
  }
  const raw = labels[labels.length - 1]!;
  return raw.includes('–') ? (raw.split('–')[1]?.trim() ?? raw) : raw;
}

function sparkSafe(values: number[] | undefined): number[] | undefined {
  if (!values || !values.length) {
    return;
  }
  if (values.length < 2) {
    return [0, values[0]];
  }
  return values;
}

function sparkSafeInverted(values: number[] | undefined): number[] | undefined {
  const safeValues = sparkSafe(values);
  if (safeValues) {
    return safeValues.map(it => -it);
  }
}

const kpiIcon = {
  icon: 'users' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};
export default function AnalyticsPage() {
  const { dashboardData, loading, error } = useAppSelector((state) => state.analyticsEmployees);

  const series = dashboardData?.hr.series;

  const headcountValue = lastSeriesValue(series?.headcount);
  const headcountDelta = series?.headcount ? periodOverPeriodDeltaPct(series.headcount) : null;
  const hiredValue = lastSeriesValue(series?.hired);
  const hiredDelta = series?.hired ? periodOverPeriodDeltaPct(series.hired) : null;
  const firedValue = lastSeriesValue(series?.fired);
  const firedDelta = series?.fired ? periodOverPeriodDeltaPct(series.fired) : null;
  const fillRateValue = lastSeriesValue(series?.fillRatePct);
  const fillRateDelta = series?.fillRatePct ? periodOverPeriodDeltaPercentagePoints(series.fillRatePct) : null;
  const actualDateLabel = lastActualLabel(dashboardData?.labels);

  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-6">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          <KpiCard
            {...kpiIcon}
            title="Всего Сотрудников"
            value={headcountValue ?? ''}
            unit="человек"
            delta={headcountDelta?.pct}
            deltaDir={headcountDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(series?.headcount)}
            sparkColor="accent"
          />
          <KpiCard
            {...kpiIcon}
            title="Принято Сотрудников"
            value={hiredValue ?? ''}
            unit="человек"
            delta={hiredDelta?.pct}
            deltaDir={hiredDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(series?.hired)}
            deltaColor="muted"
            sparkColor="accent"
          />
          <KpiCard
            {...kpiIcon}
            title="Уволено Сотрудников"
            value={firedValue ?? ''}
            unit="человек"
            delta={firedDelta?.pct}
            deltaDir={firedDelta?.dir}
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(series?.fired)}
            deltaColor="muted"
            sparkColor="accent"
          />
          <KpiCard
            {...kpiIcon}
            title="Кадровая нагрузка"
            value={fillRateValue != null ? fillRateValue.toFixed(1) : ''}
            unit="%"
            delta={fillRateDelta?.text}
            deltaDir={fillRateDelta?.dir}
            deltaColor="muted"
            deltaSuffix="к прошлой неделе"
            spark={sparkSafe(series?.fillRatePct)}
            sparkColor="accent"
          />
        </div>
        <div className="text-muted mt-4 text-xs">
          Актуальность данных: {actualDateLabel ?? (loading ? '…' : '—')}
        </div>
      </div>
    </>
  );
}
