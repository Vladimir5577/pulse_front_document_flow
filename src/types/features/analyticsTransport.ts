import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from './analytics';

/** Ответ `GET /spa/api/analytics/mechanics/reports`. */
export interface AnalyticsTransportReportsApiResponse {
  availableWeeks: { startDate: string; endDate: string }[];
  weeks: AnalyticsTransportReportWeek[];
}

export interface AnalyticsTransportReportWeek {
  startDate: string;
  endDate: string;
  reports: AnalyticsTransportMetricNode[];
}

export interface AnalyticsTransportMetricNode {
  metric_key: string;
  name: string;
  unit: string | null;
  valueNumber: number | null;
  valueJSON: unknown | null;
  children: AnalyticsTransportMetricNode[];
}

/** Корневые метрики доски «Аналитика транспорта». */
export const TransportRootMetricKey = {
  FuelCost: 'mechanic_fuel_cost',
  LubricantsCost: 'mechanic_lubricants_cost',
} as const;

export interface AnalyticsTransportState {
  dashboardData: AnalyticsTransportReportsApiResponse | null;
  loading: boolean;
  error: string | null;
  overviewData: AnalyticsOverviewApiResponse | null;
  overviewLoading: boolean;
  overviewError: string | null;
  overviewPeriod: AnalyticsOverviewPeriod;
}
