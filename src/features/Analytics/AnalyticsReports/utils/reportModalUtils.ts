import type { BulkReportExistingReport } from '@/types/features/analyticsReports';

export const MAX_REPORT_WEEKS = 52;

const countFormatter = new Intl.NumberFormat('ru-RU');
const amountFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatReportCount(value: number): string {
  return countFormatter.format(value).replace(/[\u00A0\u202F]/g, ' ');
}

export function formatReportAmount(value: number): string {
  const normalized = Math.abs(value) < 0.005 ? 0 : value;
  return amountFormatter.format(normalized).replace(/[\u00A0\u202F]/g, ' ');
}

export function parseAccountsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(/[\s,;]+/)) {
    const code = part.trim();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    result.push(code);
  }

  return result;
}

export function getExistingMetricValue(
  existingReport: BulkReportExistingReport | null | undefined,
  metricKey: string,
): number | null | undefined {
  if (!existingReport?.values) return undefined;
  const val = existingReport.values[metricKey];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export function getFooterPreviousTotal<
  T extends { existingReport: BulkReportExistingReport | null },
>(
  weeks: readonly T[],
  getNewValue: (week: T) => number,
  metricKey: string,
): number | undefined {
  if (!weeks.some((week) => week.existingReport?.values !== undefined)) {
    return undefined;
  }

  return weeks.reduce((acc, week) => {
    const previous = getExistingMetricValue(week.existingReport, metricKey);
    if (previous === undefined) return acc + getNewValue(week);
    return acc + (previous ?? 0);
  }, 0);
}

export function getTodayMoscowDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getIsoWeekMondayUtcMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() - day + 1);
  return dt.getTime();
}

function countIntersectingWeeks(dateFrom: string, dateTo: string): number {
  const startMs = getIsoWeekMondayUtcMs(dateFrom);
  const endMs = getIsoWeekMondayUtcMs(dateTo);
  return Math.round((endMs - startMs) / (7 * 86400 * 1000)) + 1;
}

function countInclusiveDays(dateFrom: string, dateTo: string): number {
  const [fy, fm, fd] = dateFrom.split('-').map(Number);
  const [ty, tm, td] = dateTo.split('-').map(Number);
  const fromMs = Date.UTC(fy!, fm! - 1, fd!);
  const toMs = Date.UTC(ty!, tm! - 1, td!);
  return Math.round((toMs - fromMs) / 86_400_000) + 1;
}

export function validateWeeklyDateRange(
  dateFrom: string,
  dateTo: string,
  options?: { maxDays?: number },
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    return 'Укажите корректные начальную и конечную даты.';
  }

  if (dateTo < dateFrom) {
    return 'Конечная дата не может быть раньше начальной.';
  }

  if (getIsoWeekMondayUtcMs(dateTo) > getIsoWeekMondayUtcMs(getTodayMoscowDate())) {
    return 'Нельзя формировать отчёт за будущую неделю.';
  }

  if (options?.maxDays !== undefined) {
    const days = countInclusiveDays(dateFrom, dateTo);
    if (days > options.maxDays) {
      return `Максимальный период выгрузки — ${options.maxDays} день (выбрано ${days}).`;
    }
  }

  if (countIntersectingWeeks(dateFrom, dateTo) > MAX_REPORT_WEEKS) {
    return `Слишком большой диапазон (максимум ${MAX_REPORT_WEEKS} недели за один запрос).`;
  }

  return null;
}
