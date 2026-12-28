import type { KpiColor } from '@/components/KpiCard';
import {
  formatDateHumanized,
  formatDayMonthRangeHumanized,
  formatValueMillions,
} from '@/lib/utils';
import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewMetric,
  AnalyticsOverviewPeriod,
  AnalyticsOverviewSeason,
} from '@/types/features/analytics';

export const OVERVIEW_PERIOD_OPTIONS: { id: AnalyticsOverviewPeriod; label: string }[] = [
  { id: 'month', label: 'Месяц' },
  { id: 'quarter', label: 'Сезон' },
  { id: 'year', label: 'Год' },
];

const OVERVIEW_PERIOD_MONTH_WEEKS = 4;
const OVERVIEW_PERIOD_QUARTER_MIN_WEEKS = 3;
const OVERVIEW_PERIOD_QUARTER_FALLBACK_WEEKS = 13;
const OVERVIEW_PERIOD_YEAR_WEEKS = 52;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function resolveOverviewPeriodWeeks(
  period: AnalyticsOverviewPeriod,
  overviewData: AnalyticsOverviewApiResponse | null,
): number {
  if (period === 'month') {
    return OVERVIEW_PERIOD_MONTH_WEEKS;
  }
  if (period === 'year') {
    return OVERVIEW_PERIOD_YEAR_WEEKS;
  }

  const trendWeeks = (overviewData?.metrics ?? []).reduce(
    (max, metric) => Math.max(max, metric.periods.quarter.trend.length),
    0,
  );
  if (trendWeeks > 0) {
    return Math.max(OVERVIEW_PERIOD_QUARTER_MIN_WEEKS, trendWeeks);
  }

  const quarterRange = overviewData?.periods?.quarter;
  if (quarterRange) {
    const startMs = Date.parse(quarterRange.startDate);
    const endMs = Date.parse(quarterRange.endDate);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      const approxWeeks = Math.floor((endMs - startMs) / WEEK_MS) + 1;
      return Math.max(OVERVIEW_PERIOD_QUARTER_MIN_WEEKS, approxWeeks);
    }
  }

  return OVERVIEW_PERIOD_QUARTER_FALLBACK_WEEKS;
}

const SEASON_LABELS: Record<AnalyticsOverviewSeason, string> = {
  winter: 'Зима',
  spring: 'Весна',
  summer: 'Лето',
  autumn: 'Осень',
};

export type OverviewDeltaColorMode = 'positive-up' | 'positive-down' | 'neutral';

export function resolveOverviewDeltaColor(
  dir: 'up' | 'down' | 'flat' | undefined,
  mode: OverviewDeltaColorMode,
): KpiColor {
  if (!dir || dir === 'flat' || mode === 'neutral') {
    return 'muted';
  }
  if (mode === 'positive-up') {
    return dir === 'up' ? 'success' : 'danger';
  }
  return dir === 'up' ? 'danger' : 'success';
}

export function formatOverviewPeriodLabel(
  periods: AnalyticsOverviewApiResponse['periods'],
  period: AnalyticsOverviewPeriod,
): string {
  if (!periods) {
    return '';
  }
  const range = periods[period];
  const startYear = new Date(range.startDate).getFullYear();
  const endYear = new Date(range.endDate).getFullYear();
  const formatted =
    startYear !== endYear
      ? `${formatDateHumanized(range.startDate)} - ${formatDateHumanized(range.endDate)}`
      : formatDayMonthRangeHumanized(range.startDate, range.endDate);

  if (period === 'quarter') {
    return `${SEASON_LABELS[periods.quarter.season]} · ${formatted}`;
  }
  return formatted;
}

export interface BuildOverviewKpiMetricOptions {
  /** Как форматировать основное число карточки (по умолчанию `formatValueMillions`). */
  formatValue?: (value: number) => string;
  /** Единица измерения, если у метрики `unit === null`. */
  fallbackUnit?: string;
  /** Считать дельту в % к среднему (`percent`) или в процентных пунктах (`percentagePoints`). */
  deltaMode?: 'percent' | 'percentagePoints';
}

export type OverviewKpiMetricView = {
  kpiCurrent: string;
  kpiChangePercent?: string;
  kpiChangeDirection: 'up' | 'down' | 'flat';
  kpiTrend: number[];
  unit: string;
};

export function buildOverviewKpiMetric(
  metric: AnalyticsOverviewMetric | undefined,
  period: AnalyticsOverviewPeriod,
  options: BuildOverviewKpiMetricOptions = {},
): OverviewKpiMetricView {
  const {
    formatValue = (v) => formatValueMillions(v),
    fallbackUnit = '',
    deltaMode = 'percent',
  } = options;

  const unit = metric?.unit ?? fallbackUnit;
  const current = metric?.currentValue ?? null;
  const stats = metric?.periods[period];
  const average = stats?.average ?? null;
  const trend = stats?.trend ?? [];

  if (current === null) {
    return {
      kpiCurrent: '',
      kpiChangeDirection: 'flat',
      kpiTrend: trend,
      unit,
    };
  }

  const kpiCurrent = formatValue(current);

  if (average === null || (deltaMode === 'percent' && average === 0)) {
    return {
      kpiCurrent,
      kpiChangeDirection: 'flat',
      kpiTrend: trend,
      unit,
    };
  }

  if (deltaMode === 'percentagePoints') {
    const diff = Number((current - average).toFixed(1));
    const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
    const formattedDiff =
      diff > 0 ? `+${diff.toFixed(1)} п.п.` : `${(diff === 0 ? 0 : diff).toFixed(1)} п.п.`;

    return {
      kpiCurrent,
      kpiChangePercent: formattedDiff,
      kpiChangeDirection: direction,
      kpiTrend: trend,
      unit,
    };
  }

  const pct = ((current - average) / average) * 100;
  const rounded = Number(pct.toFixed(2));
  const direction = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat';
  const formattedPct =
    rounded > 0 ? `+${rounded.toFixed(2)}%` : `${(rounded === 0 ? 0 : rounded).toFixed(2)}%`;

  return {
    kpiCurrent,
    kpiChangePercent: formattedPct,
    kpiChangeDirection: direction,
    kpiTrend: trend,
    unit,
  };
}
