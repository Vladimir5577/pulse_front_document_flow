import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from './analytics';

/** Ответ `GET /spa/api/analytics/clients-department/reports`. */
export interface AnalyticsClientsDepartmentReportsApiResponse {
  availableWeeks: { startDate: string; endDate: string }[];
  weeks: AnalyticsClientsDepartmentReportWeek[];
}

export interface AnalyticsClientsDepartmentReportWeek {
  startDate: string;
  endDate: string;
  reports: AnalyticsClientsDepartmentMetricNode[];
}

export interface AnalyticsClientsDepartmentMetricNode {
  metric_key: string;
  name: string;
  unit: string | null;
  valueNumber: number | null;
  valueJSON: unknown | null;
  children: AnalyticsClientsDepartmentMetricNode[];
}

/** Корневая метрика доски «Абонентский отдел». */
export const ClientsDepartmentRootMetricKey = {
  ContractApplicationsApplyCount: 'clients_department_contract_applications_apply_count',
} as const;

export interface AnalyticsClientsDepartmentState {
  dashboardData: AnalyticsClientsDepartmentReportsApiResponse | null;
  loading: boolean;
  error: string | null;
  overviewData: AnalyticsOverviewApiResponse | null;
  overviewLoading: boolean;
  overviewError: string | null;
  overviewPeriod: AnalyticsOverviewPeriod;
}
