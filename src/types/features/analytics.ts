/** Ответ `GET /spa/api/analytics/finance/reports`. */
export interface FinanceReportsApiResponse {
  availableWeeks: { startDate: string; endDate: string }[];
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
  Salary: 'finance_salary',
  Taxes: 'finance_taxes',
  Inflow: 'finance_inflow',
  Outflow: 'finance_outflow',
} as const;

export type AnalyticsOverviewPeriod = 'month' | 'quarter' | 'year';

export type AnalyticsOverviewSeason = 'winter' | 'spring' | 'summer' | 'autumn';

export interface AnalyticsOverviewPeriodRange {
  startDate: string;
  endDate: string;
}

export interface AnalyticsOverviewQuarterRange extends AnalyticsOverviewPeriodRange {
  season: AnalyticsOverviewSeason;
}

export interface AnalyticsOverviewMetricPeriodStats {
  average: number | null;
  trend: number[];
}

export interface AnalyticsOverviewMetric {
  metric_key: string;
  name: string;
  unit: string | null;
  currentValue: number | null;
  periods: Record<AnalyticsOverviewPeriod, AnalyticsOverviewMetricPeriodStats>;
}

/** Ответ `GET /spa/api/analytics/{category}/overview`. */
export interface AnalyticsOverviewApiResponse {
  actualDate: string | null;
  periods: {
    month: AnalyticsOverviewPeriodRange;
    quarter: AnalyticsOverviewQuarterRange;
    year: AnalyticsOverviewPeriodRange;
  } | null;
  metrics: AnalyticsOverviewMetric[];
}

export interface AnalyticsState {
  dashboardData: FinanceReportsApiResponse | null;
  loading: boolean;
  error: string | null;
  overviewData: AnalyticsOverviewApiResponse | null;
  overviewLoading: boolean;
  overviewError: string | null;
  overviewPeriod: AnalyticsOverviewPeriod;
}
