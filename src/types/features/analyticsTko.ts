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

/** Период недели в календаре summary. */
export type AnalyticsTkoWeekPeriod = {
  startDate: string;
  endDate: string;
};

/** Узел series: метрика с разбивкой по полигонам. */
export type AnalyticsTkoSeriesNode = {
  metric_key: string;
  name: string;
  unit: string;
  valueNumber: number | null;
  children: AnalyticsTkoSeriesChildNode[];
};

/** Дочерний узел series — значение по одному полигону. */
export type AnalyticsTkoSeriesChildNode = {
  metric_key: string;
  name: string;
  unit: string;
  valueNumber: number | null;
};

/** Неделя в ответе summary с агрегатами. */
export type AnalyticsTkoSummaryWeek = {
  startDate: string;
  endDate: string;
  series: AnalyticsTkoSeriesNode[];
};

/** Ответ `GET /spa/api/analytics/tko/summary`. */
export type AnalyticsTkoSummaryApiResponse = {
  availableWeeks: AnalyticsTkoWeekPeriod[];
  weeks: AnalyticsTkoSummaryWeek[];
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
  dashboardData: AnalyticsTkoSummaryApiResponse | null;
  weekData: AnalyticsTkoWeekApiResponse | null;
  loading: boolean;
  error: string | null;
};
