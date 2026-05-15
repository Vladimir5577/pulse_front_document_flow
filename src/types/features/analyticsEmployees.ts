/** Ответ `GET /spa/api/analytics/hr/dashboard/data`. */
export interface AnalyticsHrDashboardKpis {
  headcount: number;
  fillRatePct: number;
  hired: number;
  fired: number;
  netChange: number;
  turnoverPct: number;
}

export interface AnalyticsHrDashboardSeries {
  headcount: number[];
  hired: number[];
  fired: number[];
  fillRatePct: number[];
}

export interface AnalyticsHrDashboardData {
  scale: string;
  labels: string[];
  hr: {
    kpis: AnalyticsHrDashboardKpis;
    series: AnalyticsHrDashboardSeries;
  };
}

export interface AnalyticsEmployeesState {
  dashboardData: AnalyticsHrDashboardData | null;
  loading: boolean;
  error: string | null;
}
