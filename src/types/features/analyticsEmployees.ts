/** Ответ `GET /spa/api/analytics/hr/reports`. */
export interface AnalyticsHrReportsApiResponse {
  weeks: AnalyticsHrReportWeek[];
}

export interface AnalyticsHrReportWeek {
  startDate: string;
  endDate: string;
  reports: AnalyticsHrMetricNode[];
}

export interface AnalyticsHrMetricNode {
  metric_key: string;
  name: string;
  unit: string | null;
  valueNumber: number | null;
  valueJSON: unknown | null;
  children: AnalyticsHrMetricNode[];
}

/** Корневые метрики HR-доски. */
export const HrRootMetricKey = {
  StaffActualTotal: 'hr_staff_actual_total',
  HiredTotal: 'hr_hired_total',
  FiredTotal: 'hr_fired_total',
  StaffingLevelTotal: 'hr_staffing_level_total',
} as const;

export type HrRootMetricKeyValue = (typeof HrRootMetricKey)[keyof typeof HrRootMetricKey];

/** Данные дашборда в store (совпадают с ответом API). */
export type AnalyticsHrDashboardData = AnalyticsHrReportsApiResponse;

export interface AnalyticsEmployeesState {
  dashboardData: AnalyticsHrDashboardData | null;
  loading: boolean;
  error: string | null;
}
