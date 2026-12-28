import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from './analytics';

/** Ответ `GET /spa/api/analytics/citizen-appeals/reports`. */
export interface AnalyticsCitizenAppealsReportsApiResponse {
  availableWeeks: { startDate: string; endDate: string }[];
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
  VoicemailTotal: 'citizen_appeal_voicemail_total',
  VoicemailUnprocessedTotal: 'citizen_appeal_voicemail_unprocessed_total',
  CallsTotal: 'citizen_appeal_calls_total',
  CallsUnansweredTotal: 'citizen_appeal_calls_unanswered_total',
} as const;

export type CitizenAppealsRootMetricKeyValue =
  (typeof CitizenAppealsRootMetricKey)[keyof typeof CitizenAppealsRootMetricKey];

export interface AnalyticsAppealsState {
  dashboardData: AnalyticsCitizenAppealsReportsApiResponse | null;
  loading: boolean;
  error: string | null;
  overviewData: AnalyticsOverviewApiResponse | null;
  overviewLoading: boolean;
  overviewError: string | null;
  overviewPeriod: AnalyticsOverviewPeriod;
}
