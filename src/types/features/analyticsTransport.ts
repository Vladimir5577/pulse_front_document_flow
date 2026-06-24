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

/** Корневая метрика доски «Аналитика транспорта». */
export const TransportRootMetricKey = {
  MechanicFuelConsumption: 'mechanic_fuel_consumption',
} as const;

export type TransportRootMetricKeyValue =
  (typeof TransportRootMetricKey)[keyof typeof TransportRootMetricKey];

export interface AnalyticsTransportState {
  dashboardData: AnalyticsTransportReportsApiResponse | null;
  loading: boolean;
  error: string | null;
}
