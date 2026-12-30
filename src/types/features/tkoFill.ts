export interface TkoFillPolygon {
  id: number;
  name: string;
  filledDays?: number;
}

export interface TkoFillMetric {
  key: string;
  label: string;
  name?: string;
  unit: string;
  type: 'num' | 'text';
}

export interface TkoMachineryVehicleItem {
  id: number;
  name: string;
  is_active: boolean;
  sort_order: number;
  default_polygon_ids: number[];
  works_count: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface TkoMachineryVehiclesListResponse {
  items: TkoMachineryVehicleItem[];
}

export interface TkoMachineryVehicleDetailResponse {
  data: TkoMachineryVehicleItem;
}

export interface TkoMachineryVehicleWritePayload {
  name: string;
  is_active: boolean;
  sort_order: number;
  default_polygon_ids: number[];
}

export interface TkoWeekMachineryRow {
  id: number;
  name: string;
  is_active: boolean;
  sort_order: number;
}

export interface TkoFillAuthor {
  id: number;
  lastname: string | null;
  firstname: string | null;
  patronymic?: string | null;
}

export interface TkoFillDay {
  date: string;
  dow: string;
  short: string;
  values: Record<string, string>;
  machineryValues?: Record<string, string>;
  createdBy?: TkoFillAuthor | null;
  createdAt?: string | null;
  updatedAt?: string | null;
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
  machineryRows: TkoWeekMachineryRow[];
  days: TkoFillDay[];
  totals?: Record<string, string>;
}

/** Тело `PUT /spa/api/tko/analytics`. */
export interface TkoSaveWeekPayload {
  polygon_id: number;
  days: Record<string, Record<string, string>>;
  machinery_works: Record<string, Record<string, string>>;
  machinery_order: number[];
}

/** Ответ `PUT /spa/api/tko/analytics`. */
export interface TkoSaveWeekResponse {
  ok: boolean;
  saved: number;
}

/** Неделя Пт–Чт: количество активных полигонов с данными и всего активных. */
export interface TkoWeekPolygonCount {
  week: string;
  filledPolygons: number;
  totalPolygons: number;
}

/** Ответ `GET /spa/api/tko/analytics/filled-polygons?startDate=&endDate=`. */
export interface TkoFilledPolygonsResponse {
  weeks: TkoWeekPolygonCount[];
}

export interface TkoFillState {
  fillData: TkoDayReportResponse | null;
  fillLoading: boolean;
  fillError: string | null;
  fillSaving: boolean;

  machineryVehicles: TkoMachineryVehicleItem[];
  machineryVehiclesLoading: boolean;
  machineryVehiclesError: string | null;
  machineryVehicleSaving: boolean;

  weekPolygonCounts: Record<string, TkoWeekPolygonCount>;
  weekPolygonCountsLoading: boolean;
  weekPolygonCountsError: string | null;
}
