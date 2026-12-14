import type { AnalyticsTkoWeekPolygonsApiResponse } from './analyticsTko';

export type TkoFillTabKey = 'fill' | 'view' | 'summary';
export type TkoViewLevel = 'month' | 'week' | 'day';
export type TkoExportLevel = 'day' | 'week' | 'month' | 'summary';

export interface TkoFillPolygon {
  id: number;
  name: string;
}

export interface TkoFillMetric {
  key: string;
  label: string;
  name?: string;
  unit: string;
  type: 'num' | 'text';
}

export interface TkoFillDay {
  date: string;
  dow: string;
  short: string;
  values: Record<string, string>;
}

/** Ответ `GET /spa/api/tko/analytics?polygon_id=&week=`. */
export interface TkoDayReportResponse {
  polygons: TkoFillPolygon[];
  selectedPolygonId: number | null;
  week: string;
  weekLabel: string;
  prevWeek: string;
  nextWeek: string;
  metrics: TkoFillMetric[];
  days: TkoFillDay[];
  totals?: Record<string, string>;
}

/** Тело `PUT /spa/api/tko/analytics`. */
export interface TkoSaveWeekPayload {
  polygon_id: number;
  days: Record<string, Record<string, string>>;
}

/** Ответ `PUT /spa/api/tko/analytics`. */
export interface TkoSaveWeekResponse {
  ok: boolean;
  saved: number;
}

export interface TkoPeriodColumn {
  key: string;
  label: string;
  sublabel: string;
  values: Record<string, string>;
}

/** Ответ `GET /spa/api/tko/analytics/view/weeks` и `GET /spa/api/tko/analytics/view/months`. */
export interface TkoPeriodViewResponse {
  polygons: TkoFillPolygon[];
  selectedPolygonId: number | null;
  period: string;
  periodLabel: string;
  prevPeriod: string;
  nextPeriod: string;
  metrics: TkoFillMetric[];
  columns: TkoPeriodColumn[];
  totals: Record<string, string>;
}

export interface TkoFillState {
  fillData: TkoDayReportResponse | null;
  fillLoading: boolean;
  fillError: string | null;
  fillSaving: boolean;

  viewDayData: TkoDayReportResponse | null;
  viewPeriodData: TkoPeriodViewResponse | null;
  viewLoading: boolean;
  viewError: string | null;

  summaryData: AnalyticsTkoWeekPolygonsApiResponse | null;
  summaryLoading: boolean;
  summaryError: string | null;
}
