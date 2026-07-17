import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { resolveColor } from '@/features/Projects/utils/columnColor';

/**
 * Модель диаграммы Ганта по данным канбан-доски.
 *
 * У карточки есть только `dueDate` (дедлайн) — отдельного поля «дата старта»
 * в API нет, поэтому начало бара выводится из реальных данных карточки:
 * `updatedAt` (последняя активность по задаче), ограниченное дедлайном.
 * См. `deriveCardRange`. Перетаскивание бара меняет `dueDate` — единственный
 * персистентный temporal-факт карточки.
 */

export type GanttZoom = 'day' | 'week' | 'month';

export interface GanttZoomConfig {
  pxPerDay: number;
  label: string;
}

export const GANTT_ZOOMS: Record<GanttZoom, GanttZoomConfig> = {
  day: { pxPerDay: 34, label: 'Дни' },
  week: { pxPerDay: 12, label: 'Недели' },
  month: { pxPerDay: 4, label: 'Месяцы' },
};

export const GANTT_ZOOM_ORDER: GanttZoom[] = ['day', 'week', 'month'];

export const GANTT_ROW_HEIGHT = 40;
export const GANTT_GROUP_ROW_HEIGHT = 36;
export const GANTT_HEADER_HEIGHT = 52;
/** Ширина левой таблицы (название / исп. / даты / дни). */
export const GANTT_LEFT_WIDTH = 472;

// ---------------------------------------------------------------------------
// Даты
// ---------------------------------------------------------------------------

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Разница `b - a` в целых календарных днях (DST-safe через UTC-полночи). */
export function diffDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / MS_PER_DAY);
}

export function parseIsoDay(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : startOfDay(d);
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/** Количество рабочих дней (пн–пт) включительно между start и end. */
export function workingDaysInclusive(start: Date, end: Date): number {
  if (end < start) return 0;
  let count = 0;
  let cur = startOfDay(start);
  const last = startOfDay(end);
  while (cur <= last) {
    if (!isWeekend(cur)) count += 1;
    cur = addDays(cur, 1);
  }
  return count;
}

export function pluralDays(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} дня`;
  return `${n} дней`;
}

/** «4 Мая» (первая буква заглавная, как в референсе). */
export function formatDayMonth(date: Date): string {
  const s = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «Июнь» / «Июнь 2027», если год не текущий. */
export function formatMonthName(date: Date, currentYear: number): string {
  const s = date.toLocaleDateString('ru-RU', { month: 'long' });
  const cap = s.charAt(0).toUpperCase() + s.slice(1);
  return date.getFullYear() === currentYear ? cap : `${cap} ${date.getFullYear()}`;
}

const RU_WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function weekdayShort(date: Date): string {
  return RU_WEEKDAYS_SHORT[date.getDay()] ?? '';
}

// ---------------------------------------------------------------------------
// Диапазоны и строки
// ---------------------------------------------------------------------------

export interface GanttRange {
  start: Date;
  end: Date;
}

/**
 * Диапазон бара карточки: [последняя активность … дедлайн].
 * Без `dueDate` диапазона нет — задача попадает в секцию «Без срока».
 */
export function deriveCardRange(card: KanbanItem): GanttRange | null {
  const end = parseIsoDay(card.dueDate);
  if (!end) return null;
  const updated = parseIsoDay(card.updatedAt);
  const start = updated && updated <= end ? updated : end;
  return { start, end };
}

export function rangeDurationDays(range: GanttRange): number {
  return diffDays(range.start, range.end) + 1;
}

export function formatRangeLabel(range: GanttRange): string {
  if (diffDays(range.start, range.end) === 0) {
    return formatDayMonth(range.end);
  }
  return `${formatDayMonth(range.start)} — ${formatDayMonth(range.end)}`;
}

export interface GanttTaskRow {
  kind: 'task';
  id: string;
  card: KanbanItem;
  range: GanttRange | null;
  /** Дедлайн прошёл, задача не завершена. */
  overdue: boolean;
}

export interface GanttGroup {
  /** null для виртуальной группы «Без срока». */
  column: BoardColumn | null;
  key: string;
  title: string;
  /** Разрешённый цвет колонки; для «Без срока» — нейтральный. */
  color: string;
  tasks: GanttTaskRow[];
  /** Объединение диапазонов задач (сводный бар группы). */
  range: GanttRange | null;
}

export type GanttRow =
  | { kind: 'group'; id: string; group: GanttGroup }
  | GanttTaskRow;

export const UNSCHEDULED_GROUP_KEY = 'unscheduled';

function unionRanges(a: GanttRange | null, b: GanttRange): GanttRange {
  if (!a) return { ...b };
  return {
    start: b.start < a.start ? b.start : a.start,
    end: b.end > a.end ? b.end : a.end,
  };
}

/** Группы = колонки доски; задачи без срока — отдельная виртуальная группа. */
export function buildGanttGroups(
  columns: BoardColumn[],
  items: KanbanItem[],
  today: Date,
): GanttGroup[] {
  const todayDay = startOfDay(today);

  const toTaskRow = (card: KanbanItem): GanttTaskRow => {
    const range = deriveCardRange(card);
    return {
      kind: 'task',
      id: `task-${card.id}`,
      card,
      range,
      overdue: range != null && card.completedAt == null && range.end < todayDay,
    };
  };

  const groups: GanttGroup[] = columns.map((column) => {
    const tasks = items
      .filter((item) => item.status === String(column.id))
      .map(toTaskRow);
    const scheduled = tasks.filter((t) => t.range != null);
    const range = scheduled.reduce<GanttRange | null>(
      (acc, t) => unionRanges(acc, t.range as GanttRange),
      null,
    );
    return {
      column,
      key: `col-${column.id}`,
      title: column.title,
      color: resolveColor(column.headerColor),
      tasks: tasks.filter((t) => t.range != null),
      range,
    };
  });

  const unscheduled = items.map(toTaskRow).filter((t) => t.range == null);
  if (unscheduled.length > 0) {
    groups.push({
      column: null,
      key: UNSCHEDULED_GROUP_KEY,
      title: 'Без срока',
      color: 'var(--color-default)',
      tasks: unscheduled,
      range: null,
    });
  }

  return groups;
}

/** Раскладывает группы в плоский список строк с учётом свёрнутых. */
export function flattenGanttRows(
  groups: GanttGroup[],
  collapsed: Record<string, boolean>,
): GanttRow[] {
  const rows: GanttRow[] = [];
  for (const group of groups) {
    rows.push({ kind: 'group', id: `group-${group.key}`, group });
    if (!collapsed[group.key]) {
      rows.push(...group.tasks);
    }
  }
  return rows;
}

/** Временной домен диаграммы: от самой ранней задачи до самой поздней + поля. */
export function computeGanttDomain(groups: GanttGroup[], today: Date): GanttRange {
  const todayDay = startOfDay(today);
  let min: Date | null = null;
  let max: Date | null = null;

  for (const group of groups) {
    if (!group.range) continue;
    if (min === null || group.range.start < min) min = group.range.start;
    if (max === null || group.range.end > max) max = group.range.end;
  }

  if (min == null || max == null) {
    return { start: addDays(todayDay, -14), end: addDays(todayDay, 42) };
  }

  let start = addDays(min, -7);
  let end = addDays(max, 21);
  if (todayDay < start) start = addDays(todayDay, -7);
  if (todayDay > end) end = addDays(todayDay, 14);
  return { start, end };
}

// ---------------------------------------------------------------------------
// Шапка таймлайна
// ---------------------------------------------------------------------------

export interface MonthSegment {
  key: string;
  label: string;
  /** Смещение от начала домена в днях. */
  offsetDays: number;
  /** Ширина сегмента в днях. */
  spanDays: number;
}

export function buildMonthSegments(domain: GanttRange, currentYear: number): MonthSegment[] {
  const segments: MonthSegment[] = [];
  let cur = new Date(domain.start.getFullYear(), domain.start.getMonth(), 1);

  while (cur <= domain.end) {
    const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
    const segStart = cur < domain.start ? domain.start : cur;
    const segEnd = next > domain.end ? addDays(domain.end, 1) : next;
    segments.push({
      key: `${cur.getFullYear()}-${cur.getMonth()}`,
      label: formatMonthName(cur, currentYear),
      offsetDays: diffDays(domain.start, segStart),
      spanDays: diffDays(segStart, segEnd),
    });
    cur = next;
  }

  return segments;
}

export interface DayCell {
  key: string;
  date: Date;
  offsetDays: number;
  weekend: boolean;
  isToday: boolean;
}

export function buildDayCells(domain: GanttRange, today: Date): DayCell[] {
  const todayDay = startOfDay(today);
  const total = diffDays(domain.start, domain.end) + 1;
  const cells: DayCell[] = [];
  for (let i = 0; i < total; i += 1) {
    const date = addDays(domain.start, i);
    cells.push({
      key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      date,
      offsetDays: i,
      weekend: isWeekend(date),
      isToday: date.getTime() === todayDay.getTime(),
    });
  }
  return cells;
}

export interface WeekCell {
  key: string;
  label: string;
  offsetDays: number;
  spanDays: number;
}

/** Недельные ячейки (пн–вс) для масштаба «Недели». */
export function buildWeekCells(domain: GanttRange): WeekCell[] {
  const cells: WeekCell[] = [];
  // Ближайший понедельник <= domain.start
  let cur = startOfDay(domain.start);
  const dow = (cur.getDay() + 6) % 7; // 0 = пн
  cur = addDays(cur, -dow);

  while (cur <= domain.end) {
    const next = addDays(cur, 7);
    const segStart = cur < domain.start ? domain.start : cur;
    const segEnd = next > domain.end ? addDays(domain.end, 1) : next;
    cells.push({
      key: `${cur.getTime()}`,
      label: formatDayMonth(cur),
      offsetDays: diffDays(domain.start, segStart),
      spanDays: diffDays(segStart, segEnd),
    });
    cur = next;
  }
  return cells;
}
