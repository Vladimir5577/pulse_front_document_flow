/** Метрика суточной отчётности ТКО (справочник строк таблицы). */
export type AnalyticsTkoMetric = {
  key: string;
  label: string;
  unit: string;
  type: 'num' | 'text';
};

/** Полигон в ответе API. */
export type AnalyticsTkoPolygon = {
  id: number;
  name: string;
};

/** Строка вида техники в недельной сетке. */
export type AnalyticsTkoMachineryRow = {
  id: number;
  name: string;
  is_active: boolean;
  sort_order: number;
};

/** Один день недели в сетке. */
export type AnalyticsTkoDay = {
  date: string;
  dow: string;
  short: string;
  values: Record<string, string>;
  machineryValues?: Record<string, string>;
};

/** Узел reports: метрика с разбивкой по полигонам. */
export type AnalyticsTkoReportNode = {
  metric_key: string;
  name: string;
  unit: string;
  valueNumber: number | null;
  children: AnalyticsTkoReportChildNode[];
};

/** Дочерний узел reports — значение по одному полигону. */
export type AnalyticsTkoReportChildNode = {
  metric_key: string;
  name: string;
  unit: string;
  valueNumber: number | null;
};

/** Неделя в ответе summary с агрегатами. */
export type AnalyticsTkoSummaryWeek = {
  startDate: string;
  endDate: string;
  reports: AnalyticsTkoReportNode[];
};

/** Корневые метрики summary (порядок как в API). */
export const TkoRootMetricKey = {
  GarbageTrucksVolume: 'garbage_trucks_volume',
  GarbageTrucksWeight: 'garbage_trucks_weight',
  ContainersVolume: 'containers_volume',
  ScrapTrucksVolume: 'scrap_trucks_volume',
  ContainersScrapWeight: 'containers_scrap_weight',
  VegetationVolume: 'vegetation_volume',
  ConstructionVolume: 'construction_volume',
  TerminalVolume: 'terminal_volume',
  MachineryWork: 'machinery_work',
  FireCondition: 'fire_with_mchs',
} as const;

export type TkoRootMetricKeyValue = (typeof TkoRootMetricKey)[keyof typeof TkoRootMetricKey];

/** KPI на главной — все метрики summary. */
export const TKO_KPI_DEFINITIONS: { 
  metricKey: TkoRootMetricKeyValue; 
  title: string; 
  dataNotActual?: boolean 
}[] = [
  { metricKey: TkoRootMetricKey.GarbageTrucksVolume, title: 'Мусоровозы' },
  { metricKey: TkoRootMetricKey.GarbageTrucksWeight, title: 'Вес ТКО мусоровозы' },
  { metricKey: TkoRootMetricKey.ContainersVolume, title: 'Контейнеры' },
  { metricKey: TkoRootMetricKey.ScrapTrucksVolume, title: 'Ломовозы' },
  { metricKey: TkoRootMetricKey.ContainersScrapWeight, title: 'Вес ТКО конт., ломов' },
  { metricKey: TkoRootMetricKey.VegetationVolume, title: 'Растительные' },
  { metricKey: TkoRootMetricKey.ConstructionVolume, title: 'Строительные' },
  { metricKey: TkoRootMetricKey.TerminalVolume, title: 'Терминал' },
  { metricKey: TkoRootMetricKey.MachineryWork, title: 'Работа техники' },
  { metricKey: TkoRootMetricKey.FireCondition, title: 'Возгорания' },
];

/** Ответ `GET /spa/api/tko/analytics/summary`. */
export type AnalyticsTkoSummaryApiResponse = {
  availableWeeks: { startDate: string; endDate: string }[];
  weeks: AnalyticsTkoSummaryWeek[];
};

/** Ответ `GET /spa/api/tko/analytics`. */
export type AnalyticsTkoWeekApiResponse = {
  polygons: AnalyticsTkoPolygon[];
  selectedPolygonId: number | null;
  week: string;
  weekLabel: string;
  prevWeek: string;
  nextWeek: string;
  metrics: AnalyticsTkoMetric[];
  machineryRows?: AnalyticsTkoMachineryRow[];
  days: AnalyticsTkoDay[];
};

/** Метрика (колонка) недельной сводки по полигонам. */
export type AnalyticsTkoWeekMetric = {
  key: string;
  name: string;
  unit: string;
  agg: 'sum' | 'daysCount';
};

/** Строка недельной сводки — один полигон. */
export type AnalyticsTkoWeekPolygonRow = {
  polygonId: number;
  name: string;
  values: Record<string, number | null>;
};

/** Границы и навигация недели. */
export type AnalyticsTkoWeekRange = {
  start: string;
  end: string;
  prev: string;
  next: string;
};

/** Ответ `GET /spa/api/tko/analytics/week`. */
export type AnalyticsTkoWeekPolygonsApiResponse = {
  week: AnalyticsTkoWeekRange;
  metrics: AnalyticsTkoWeekMetric[];
  rows: AnalyticsTkoWeekPolygonRow[];
  totals: Record<string, number | null>;
};

/** Ответ `GET /spa/api/tko/analytics/custom-period`. */
export type AnalyticsTkoCustomPeriodApiResponse = {
  polygons: AnalyticsTkoPolygon[];
  selectedPolygonId: number | null;
  startDate: string;
  endDate: string;
  periodLabel: string;
  metrics: AnalyticsTkoMetric[];
  machineryRows?: AnalyticsTkoMachineryRow[];
  days: AnalyticsTkoDay[];
};

export type AnalyticsTkoState = {
  dashboardData: AnalyticsTkoSummaryApiResponse | null;
  weekData: AnalyticsTkoWeekApiResponse | null;
  weekPolygonsData: AnalyticsTkoWeekPolygonsApiResponse | null;
  customPeriodData: AnalyticsTkoCustomPeriodApiResponse | null;
  showAllKpi: boolean;
  loading: boolean;
  error: string | null;
  weekLoading: boolean;
  weekError: string | null;
  weekPolygonsLoading: boolean;
  weekPolygonsError: string | null;
  customPeriodLoading: boolean;
  customPeriodError: string | null;
};
