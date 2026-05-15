/** Ответ `GET /spa/api/analytics/citizen-appeals/dashboard/data`. */
export interface AnalyticsCitizenAppealsCity {
  key: string;
  name: string;
}

export interface AnalyticsCitizenAppealsCityMetrics {
  calls: number;
  appeals: number;
}

export interface AnalyticsCitizenAppealsWeek {
  year: number;
  week: number;
  startDate: string;
  endDate: string;
  label: string;
  cities: Record<string, AnalyticsCitizenAppealsCityMetrics>;
}

/** Сырой ответ API. */
export interface AnalyticsCitizenAppealsDashboardApiData {
  cities: AnalyticsCitizenAppealsCity[];
  weeks: AnalyticsCitizenAppealsWeek[];
}

export type AnalyticsCitizenAppealsWeekBase = AnalyticsCitizenAppealsWeek;

/** Неделя с суммарными показателями по всем городам (нормализация на клиенте). */
export interface AnalyticsCitizenAppealsWeekEnriched extends AnalyticsCitizenAppealsWeek {
  totalCalls: number;
  totalAppeals: number;
}

/** Данные дашборда в store после нормализации. */
export interface AnalyticsCitizenAppealsDashboardData {
  cities: AnalyticsCitizenAppealsCity[];
  weeks: AnalyticsCitizenAppealsWeekEnriched[];
}

export interface AnalyticsAppealsState {
  dashboardData: AnalyticsCitizenAppealsDashboardData | null;
  loading: boolean;
  error: string | null;
}
