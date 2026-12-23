import type {
  CallsStatsDepartment,
  CallsStatsQuerySnapshot,
} from '@/types/features/citizenAppeals';

export const MAX_CALLS_STATS_RANGE_DAYS = 31;

export type CallsStatsPresetId =
  | 'today'
  | 'yesterday'
  | 'currentWeek'
  | 'previousWeek'
  | 'last7Days';

export const CALLS_STATS_PRESETS: ReadonlyArray<{
  id: CallsStatsPresetId;
  label: string;
}> = [
  { id: 'today', label: 'Сегодня' },
  { id: 'yesterday', label: 'Вчера' },
  { id: 'currentWeek', label: 'Текущая неделя' },
  { id: 'previousWeek', label: 'Прошлая неделя' },
  { id: 'last7Days', label: 'Последние 7 дней' },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const OTHER_DISPOSITION_LABELS: Record<string, string> = {
  BUSY: 'Занято',
  FAILED: 'Ошибка',
  CONGESTION: 'Перегрузка',
  UNKNOWN: 'Прочее',
};

export function getTodayMoscowDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function parseIsoUtcMs(iso: string): number | null {
  if (!ISO_DATE_RE.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  if (
    dt.getUTCFullYear() !== y
    || dt.getUTCMonth() !== m! - 1
    || dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

function formatUtcMsToIso(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCallsStatsPresetRange(
  preset: CallsStatsPresetId,
  today: string = getTodayMoscowDate(),
): { dateFrom: string; dateTo: string } {
  const todayMs = parseIsoUtcMs(today);
  if (todayMs === null) {
    return { dateFrom: today, dateTo: today };
  }

  const isoDay = new Date(todayMs).getUTCDay() || 7;
  const mondayMs = todayMs - (isoDay - 1) * DAY_MS;

  switch (preset) {
    case 'today':
      return { dateFrom: today, dateTo: today };
    case 'yesterday': {
      const yesterday = formatUtcMsToIso(todayMs - DAY_MS);
      return { dateFrom: yesterday, dateTo: yesterday };
    }
    case 'currentWeek':
      return { dateFrom: formatUtcMsToIso(mondayMs), dateTo: today };
    case 'previousWeek':
      return {
        dateFrom: formatUtcMsToIso(mondayMs - 7 * DAY_MS),
        dateTo: formatUtcMsToIso(mondayMs - DAY_MS),
      };
    case 'last7Days':
      return { dateFrom: formatUtcMsToIso(todayMs - 6 * DAY_MS), dateTo: today };
  }
}

export function validateCallsStatsPeriod(
  dateFrom: string,
  dateTo: string,
): string | null {
  const fromMs = parseIsoUtcMs(dateFrom);
  const toMs = parseIsoUtcMs(dateTo);
  if (fromMs === null || toMs === null) {
    return 'Укажите корректные даты начала и окончания периода.';
  }
  if (toMs < fromMs) {
    return 'Дата окончания не может быть раньше даты начала.';
  }
  const days = Math.round((toMs - fromMs) / DAY_MS) + 1;
  if (days > MAX_CALLS_STATS_RANGE_DAYS) {
    return `Максимальный период отчёта — ${MAX_CALLS_STATS_RANGE_DAYS} день (выбрано ${days}).`;
  }
  return null;
}

/** Приводит выбор подразделений к каноническому виду для запроса и сравнения. */
export function resolveEffectiveNumbers(
  selectedCodes: string[] | null,
  departments: CallsStatsDepartment[],
): string[] | null {
  if (selectedCodes === null) return null;
  if (departments.length === 0) return selectedCodes;

  const selectedSet = new Set(selectedCodes);
  const ordered = departments
    .filter((dept) => selectedSet.has(dept.code))
    .map((dept) => dept.code);

  return ordered.length === departments.length ? null : ordered;
}

export function isCallsStatsQueryDirty(
  lastQuery: CallsStatsQuerySnapshot | null,
  dateFrom: string,
  dateTo: string,
  effectiveNumbers: string[] | null,
): boolean {
  if (!lastQuery) return false;
  if (lastQuery.dateFrom !== dateFrom || lastQuery.dateTo !== dateTo) {
    return true;
  }
  if (lastQuery.numbers === null && effectiveNumbers === null) {
    return false;
  }
  if (lastQuery.numbers === null || effectiveNumbers === null) {
    return true;
  }
  if (lastQuery.numbers.length !== effectiveNumbers.length) {
    return true;
  }
  return lastQuery.numbers.some((code, index) => code !== effectiveNumbers[index]);
}

export function formatOtherDispositions(
  byDisposition: Record<string, number> | undefined,
): string | null {
  if (!byDisposition) return null;
  const parts: string[] = [];
  for (const [key, count] of Object.entries(byDisposition)) {
    if (key === 'ANSWERED' || key === 'NO ANSWER' || count <= 0) continue;
    const label = OTHER_DISPOSITION_LABELS[key] ?? key;
    parts.push(`${label}: ${count}`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function buildCallsStatsTxtFilename(dateFrom: string, dateTo: string): string {
  if (dateFrom === dateTo) {
    return `calls-stats-${dateFrom}.txt`;
  }
  return `calls-stats-${dateFrom}_${dateTo}.txt`;
}
