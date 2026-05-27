import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

/** Ответ `GET /spa/api/analytics/finance/reports`. */
export interface FinanceReportsApiResponse {
  weeks: FinanceReportWeek[];
}

export interface FinanceReportWeek {
  startDate: string;
  endDate: string;
  reports: FinanceMetricNode[];
}

export interface FinanceMetricNode {
  metric_key: string;
  name: string;
  unit: string | null;
  valueNumber: number | null;
  valueJSON: unknown | null;
  children: FinanceMetricNode[];
}

/** Корневые метрики финансовой доски. */
export const FinanceRootMetricKey = {
  Debit: 'finance_debit',
  Credit: 'finance_credit',
  Cash: 'finance_cash',
} as const;

export type FinanceRootMetricKeyValue =
  (typeof FinanceRootMetricKey)[keyof typeof FinanceRootMetricKey];

/** Данные для `KpiCard` на главной финансовой аналитики. */
export type FinanceKpiCardData = {
  kpiCurrent: string;
  kpiChangePercent: string;
  kpiChangeDirection: 'up' | 'down' | 'flat';
  kpiTrend: number[];
};

/** Блок визуализации тренда (area, radial) — без KPI. */
export type FinanceTrendVisualBlock = {
  areaChartPeriodTotals: {
    label: string;
    value: number;
  }[];
  areaChartCategoryStackSeries: StackedChartStackSeries[];
  areaChartStackedPoints: StackedChartDatum[];
  areaChartSelectedPeriodIndex: number;
  /** Показывать area chart с разбивкой по категориям (stacked). */
  showStacked: boolean;
  /** Выбранный индекс сегмента radial chart (-1 — не выбран). */
  currentSlice: number;
  radialChartCategorySlices: {
    label: string;
    fill: string;
    value: number;
  }[];
};

export interface AnalyticsState {
  dashboardData: FinanceReportsApiResponse | null;
  visualDataKpi: {
    actualDate: string;
    kpi: {
      debit: FinanceKpiCardData;
      credit: FinanceKpiCardData;
      cash: FinanceKpiCardData;
    };
  } | null;
  visualDataCurrentView: FinanceTrendVisualBlock | null;
  visualDataCurrentViewMetricKey: FinanceRootMetricKeyValue | null;
  loading: boolean;
  error: string | null;
}
