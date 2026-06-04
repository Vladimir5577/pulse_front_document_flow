/** Метрика суточной отчётности ТКО (справочник строк таблицы). */
export type AnalyticsTkoMetric = {
  key: string;
  label: string;
  type: 'num' | 'text';
};

/** Полигон в ответе API. */
export type AnalyticsTkoPolygon = {
  id: number;
  name: string;
};

/** Один день недели в сетке. */
export type AnalyticsTkoDay = {
  date: string;
  dow: string;
  short: string;
  values: Record<string, string>;
};

/** Ответ `GET /spa/api/analytics/tko`. */
export type AnalyticsTkoWeekApiResponse = {
  polygons: AnalyticsTkoPolygon[];
  selectedPolygonId: number | null;
  week: string;
  weekLabel: string;
  prevWeek: string;
  nextWeek: string;
  metrics: AnalyticsTkoMetric[];
  days: AnalyticsTkoDay[];
};

export type AnalyticsTkoState = {
  dashboardData: any;
  weekData: AnalyticsTkoWeekApiResponse | null;
  loading: boolean;
  error: string | null;
};
