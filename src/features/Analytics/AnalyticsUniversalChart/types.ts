export type AnalyticsUniversalChartMetricNode = {
  metric_key: string;
  name: string;
  unit: string | null;
  valueNumber: number | null;
  children?: AnalyticsUniversalChartMetricNode[];
};

export type AnalyticsUniversalChartWeek = {
  startDate: string;
  endDate: string;
  reports: AnalyticsUniversalChartMetricNode[];
};

export type AnalyticsUniversalChartProps = {
  periods: AnalyticsUniversalChartWeek[];
  metricKey: string;
  unit?: string;
  /** Допуск сравнения итога с суммой детей; `false` — отключить проверку. По умолчанию `0.1` */
  compareChildMetricsEpsilon?: number | false;
  /** Скрыть числовую шкалу оси Y у графика. По умолчанию `false` */
  hideYAxis?: boolean;
  /** Данные ещё не пришли: вместо пустоты показать скелетон той же раскладки */
  isLoading?: boolean;
};

export type BreakdownSeries = Record<string, number[]>;
export type BreakdownLabels = Record<string, string>;

export type PeriodTotal = { label: string; value: number };

export type RadialSlice = { label: string; value: number; fill: string };

export type ChildrenSumMismatch = {
  periodLabel: string;
  parentValue: number;
  childrenSum: number;
};
