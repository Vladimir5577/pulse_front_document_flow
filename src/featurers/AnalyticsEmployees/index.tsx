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

function lastActualLabel(labels: string[] | undefined): string | null {
  if (!labels?.length) {
    return null;
  }
  const raw = labels[labels.length - 1]!;
  return raw.includes('–') ? (raw.split('–')[1]?.trim() ?? raw) : raw;
}

function netChangeDelta(net: number, headCount:number): { text: string; dir: 'up' | 'down' | 'flat' } | null {
  if (net === 0) {
    return null;
  }
  const dir = net > 0 ? 'up' : 'down';
  const percent = (net / headCount * 100).toFixed(2);
  const text = net > 0 ? `+${percent}` : String(percent);
  return { text, dir };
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

const kpiIcon = {
  icon: 'users' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'var(--color-accent)',
};
const sparkColor = 'var(--color-accent)';

export default function AnalyticsPage() {
  const { dashboardData, loading, error } = useAppSelector((state) => state.analyticsEmployees);

  const kpis = dashboardData?.hr.kpis;
  const series = dashboardData?.hr.series;

  const hiredDelta = series?.hired ? periodOverPeriodDeltaPct(series.hired) : null;
  const firedDelta = series?.fired ? periodOverPeriodDeltaPct(series.fired) : null;
  const fillRateDelta = series?.fillRatePct ? periodOverPeriodDeltaPercentagePoints(series.fillRatePct) : null;
  const headcountNetDelta = kpis != null ? netChangeDelta(kpis.netChange, kpis.headcount) : null;

  const actualDateLabel = lastActualLabel(dashboardData?.labels);

  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-7">
        {error ? (
          <div className="text-danger mb-4 text-sm" role="alert">
            {error}
          </div>
        ) : null}
        {loading && !dashboardData ? (
          <div className="text-muted mb-4 text-sm">Загрузка…</div>
        ) : null}
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          <KpiCard
            {...kpiIcon}
            title="Всего Сотрудников"
            value={kpis?.headcount ?? ''}
            unit="человек"
            delta={headcountNetDelta?.text}
            deltaDir={headcountNetDelta?.dir}
            deltaSuffix="%"
            spark={sparkSafe(series?.headcount)}
            sparkColor={sparkColor}
            status="Норма"
            statusTone="success"
          />
          <KpiCard
            {...kpiIcon}
            title="Принято Сотрудников"
            value={kpis?.hired ?? ''}
            unit="человек"
            delta={hiredDelta?.pct}
            deltaDir={hiredDelta?.dir}
            deltaSuffix="к периоду"
            spark={sparkSafe(series?.hired)}
            sparkColor={sparkColor}
            status="Норма"
            statusTone="success"
          />
          <KpiCard
            {...kpiIcon}
            title="Уволено Сотрудников"
            value={kpis?.fired ?? ''}
            unit="человек"
            delta={firedDelta?.pct}
            deltaDir={firedDelta?.dir}
            deltaSuffix="к периоду"
            spark={sparkSafe(series?.fired)}
            sparkColor={sparkColor}
            status="Норма"
            statusTone="success"
          />
          <KpiCard
            {...kpiIcon}
            title="Кадровая нагрузка"
            value={kpis != null ? kpis.fillRatePct.toFixed(1) : ''}
            unit="%"
            delta={fillRateDelta?.text}
            deltaDir={fillRateDelta?.dir}
            deltaSuffix="к периоду"
            spark={sparkSafe(series?.fillRatePct)}
            sparkColor={sparkColor}
            status="Норма"
            statusTone="success"
          />
        </div>
        <div className="text-muted mt-4 text-xs">
          Актуальность данных: {actualDateLabel ?? (loading ? '…' : '—')}
        </div>
      </div>
    </>
  );
}
