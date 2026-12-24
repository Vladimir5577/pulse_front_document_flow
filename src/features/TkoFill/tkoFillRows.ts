import type { TkoFillMetric, TkoWeekMachineryRow } from '@/types/features/tkoFill';

import { parseTkoNumber } from './utils';

export type DraftGrid = Record<string, Record<string, string>>;

export type ErrorCell = {
  date: string;
  metric: string;
  message?: string;
};

export type FillTableRow =
  | { kind: 'metric'; metric: TkoFillMetric }
  | { kind: 'machinery'; vehicle: TkoWeekMachineryRow };

export type BulkEditInputKind = 'number' | 'text';

export interface BulkEditRowDescriptor {
  key: string;
  title: string;
  kind: 'metric' | 'machinery';
  metricKey?: string;
  vehicleId?: number;
  inputKind: BulkEditInputKind;
  /** Значения строки по датам (черновик на момент открытия модалки). */
  values: Record<string, string>;
}

export interface BulkEditFieldChange {
  kind: 'metric' | 'machinery';
  metricKey?: string;
  vehicleId?: number;
  date: string;
  value: string;
}

export interface GridUpdate {
  date: string;
  key: string;
  value: string;
}

export interface TimedEditorRequest {
  date: string;
  token: number;
}

export const MACHINERY_PANEL_KEY = 'machinery';

export function machineryMetricId(vehicleId: number): string {
  return `machinery_${vehicleId}`;
}

export function cellKey(date: string, metricKey: string): string {
  return `${date}:${metricKey}`;
}

export function fillRowKey(row: FillTableRow): string {
  return row.kind === 'metric' ? row.metric.key : machineryMetricId(row.vehicle.id);
}

export function fillRowTitle(row: FillTableRow): string {
  return row.kind === 'metric' ? row.metric.label : `${row.vehicle.name} (ч)`;
}

/** Валидация значения метрики: числовые проверяются как при сохранении, текстовые/timed — без проверки. */
export function isTkoMetricValueValid(metric: TkoFillMetric, raw: string): boolean {
  return metric.type !== 'num' || parseTkoNumber(raw).valid;
}

export function isBulkValueValid(inputKind: BulkEditInputKind, raw: string): boolean {
  return inputKind !== 'number' || parseTkoNumber(raw).valid;
}

/** Точечно обновляет значения сетки, не клонируя дни, которые не изменились. */
export function applyGridUpdates(grid: DraftGrid, updates: readonly GridUpdate[]): DraftGrid {
  let next: DraftGrid | null = null;

  for (const update of updates) {
    const current = (next ?? grid)[update.date]?.[update.key] ?? '';
    if (current === update.value) continue;
    if (!next) next = { ...grid };
    next[update.date] = {
      ...(next[update.date] ?? {}),
      [update.key]: update.value,
    };
  }

  return next ?? grid;
}

export function cloneGrid(grid: DraftGrid): DraftGrid {
  const next: DraftGrid = {};
  for (const [date, values] of Object.entries(grid)) {
    next[date] = { ...values };
  }
  return next;
}
