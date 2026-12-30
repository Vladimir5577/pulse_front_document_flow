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

export interface GridUpdate {
  date: string;
  key: string;
  value: string;
}

export interface TimedEditorRequest {
  date: string;
  token: number;
}

export function machineryMetricId(vehicleId: number): string {
  return `machinery_${vehicleId}`;
}

export function cellKey(date: string, metricKey: string): string {
  return `${date}:${metricKey}`;
}

/** Валидация значения метрики: числовые проверяются как при сохранении, текстовые/timed — без проверки. */
export function isTkoMetricValueValid(metric: TkoFillMetric, raw: string): boolean {
  return metric.type !== 'num' || parseTkoNumber(raw).valid;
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
