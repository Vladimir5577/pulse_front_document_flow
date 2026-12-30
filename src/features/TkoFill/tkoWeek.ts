import { CalendarDate, parseDate, startOfWeek } from '@internationalized/date';

/**
 * Отчётная неделя ТКО всегда начинается в пятницу и длится 7 дней (Пт–Чт).
 * Бэкенд (`week_start=friday`) приводит любую дату к пятнице той же недели.
 */
const TKO_WEEK_LOCALE = 'ru-RU';
const TKO_WEEK_FIRST_DAY = 'fri';
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Строгая дата `YYYY-MM-DD` → CalendarDate без привязки к часовому поясу. */
export function parseIsoCalendarDate(raw: string | null | undefined): CalendarDate | null {
  if (!raw || !ISO_DATE_PATTERN.test(raw)) return null;
  try {
    const parsed = parseDate(raw);
    return parsed.toString() === raw ? parsed : null;
  } catch {
    return null;
  }
}

/** Пятница отчётной недели, содержащей дату. */
export function tkoWeekStartOf(date: CalendarDate): CalendarDate {
  return startOfWeek(date, TKO_WEEK_LOCALE, TKO_WEEK_FIRST_DAY);
}

/** Последний день (четверг) отчётной недели, начинающейся с `weekStart`. */
export function tkoWeekEndOf(weekStart: CalendarDate): CalendarDate {
  return weekStart.add({ days: 6 });
}

/** Входит ли дата в фиксированную неделю Пт–Чт. */
export function isDateInTkoWeek(date: CalendarDate, weekStart: CalendarDate): boolean {
  const weekEnd = tkoWeekEndOf(weekStart);
  return date.compare(weekStart) >= 0 && date.compare(weekEnd) <= 0;
}

/** Полные недели Пт–Чт, из которых состоит сетка календаря для месяца `monthDate`. */
export function getTkoMonthWeeks(monthDate: CalendarDate): Array<{
  start: CalendarDate;
  end: CalendarDate;
}> {
  const monthStart = new CalendarDate(monthDate.year, monthDate.month, 1);
  const monthEnd = monthStart.add({ months: 1 }).subtract({ days: 1 });
  const firstWeekStart = tkoWeekStartOf(monthStart);
  const weeks: Array<{ start: CalendarDate; end: CalendarDate }> = [];

  for (let cursor = firstWeekStart; cursor.compare(monthEnd) <= 0; cursor = cursor.add({ days: 7 })) {
    weeks.push({ start: cursor, end: tkoWeekEndOf(cursor) });
  }
  return weeks;
}
