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

/** Данные для `KpiCard` на главной финансовой аналитики. */
export type FinanceKpiCardData = {
  kpiCurrent: string;
  kpiChangePercent: string;
  kpiChangeDirection: 'up' | 'down' | 'flat';
  kpiTrend: number[];
};

export interface AnalyticsState {
  dashboardData: FinanceReportsApiResponse | null;
  visualDataKpi: {
    actualDate: string;
    kpi: {
      debit: FinanceKpiCardData;
      credit: FinanceKpiCardData;
      salary: FinanceKpiCardData;
      taxes: FinanceKpiCardData;
      inflow: FinanceKpiCardData;
      outflow: FinanceKpiCardData;
    };
  } | null;
  loading: boolean;
  error: string | null;
}
