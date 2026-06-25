import type { AnalyticsHrReportsApiResponse } from '@/types/features/analyticsEmployees';

/** Ответ `GET /spa/api/analytics/hr/reports` для сводки аналитики. */
export type AnalyticsSummaryApiResponse = AnalyticsHrReportsApiResponse;

export interface AnalyticsSummaryState {
  dashboardData: AnalyticsSummaryApiResponse | null;
  loading: boolean;
  error: string | null;
}
