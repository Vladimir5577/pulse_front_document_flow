/** Ответ `GET /spa/api/analytics/citizen-appeals/reports`. */
export interface AnalyticsCitizenAppealsReportsApiResponse {
  weeks: AnalyticsCitizenAppealsReportWeek[];
}

export interface AnalyticsCitizenAppealsReportWeek {
  startDate: string;
  endDate: string;
  reports: AnalyticsCitizenAppealsMetricNode[];
}

export interface AnalyticsCitizenAppealsMetricNode {
  metric_key: string;
  name: string;
  unit: string | null;
  valueNumber: number | null;
  valueJSON: unknown | null;
  children: AnalyticsCitizenAppealsMetricNode[];
}

/** Корневые метрики доски «Обращение граждан». */
export const CitizenAppealsRootMetricKey = {
  AppealsTotal: 'citizen_appeal_public_request_total',
  CallsTotal: 'citizen_appeal_calls_total',
} as const;

export type CitizenAppealsRootMetricKeyValue =
  (typeof CitizenAppealsRootMetricKey)[keyof typeof CitizenAppealsRootMetricKey];

/** Данные дашборда в store (совпадают с ответом API). */
export type AnalyticsCitizenAppealsDashboardData = AnalyticsCitizenAppealsReportsApiResponse;

/** @deprecated Используйте `AnalyticsCitizenAppealsReportsApiResponse`. */
export type AnalyticsCitizenAppealsDashboardApiData = AnalyticsCitizenAppealsReportsApiResponse;

export interface AnalyticsAppealsState {
  dashboardData: AnalyticsCitizenAppealsDashboardData | null;
  loading: boolean;
  error: string | null;
}
