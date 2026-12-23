export const MAX_REPORT_WEEKS = 52;

const countFormatter = new Intl.NumberFormat('ru-RU');

export function formatReportCount(value: number): string {
  return countFormatter.format(value).replace(/[\u00A0\u202F]/g, ' ');
}

export function getTodayMoscowDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getIsoWeekMondayUtcMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() - day + 1);
  return dt.getTime();
}

export function countIntersectingWeeks(dateFrom: string, dateTo: string): number {
  const startMs = getIsoWeekMondayUtcMs(dateFrom);
  const endMs = getIsoWeekMondayUtcMs(dateTo);
  return Math.round((endMs - startMs) / (7 * 86400 * 1000)) + 1;
}

export function countInclusiveDays(dateFrom: string, dateTo: string): number {
  const [fy, fm, fd] = dateFrom.split('-').map(Number);
  const [ty, tm, td] = dateTo.split('-').map(Number);
  const fromMs = Date.UTC(fy!, fm! - 1, fd!);
  const toMs = Date.UTC(ty!, tm! - 1, td!);
  return Math.round((toMs - fromMs) / 86_400_000) + 1;
}

export function validateWeeklyDateRange(
  dateFrom: string,
  dateTo: string,
  options?: { disallowFutureWeeks?: boolean; maxDays?: number },
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    return 'Укажите корректные начальную и конечную даты.';
  }

  if (dateTo < dateFrom) {
    return 'Конечная дата не может быть раньше начальной.';
  }

  if (
    options?.disallowFutureWeeks
    && getIsoWeekMondayUtcMs(dateTo) > getIsoWeekMondayUtcMs(getTodayMoscowDate())
  ) {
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
