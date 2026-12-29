import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/////////////////////////////////////////////////////////////////////
////////////////////////////////Стили////////////////////////////////
/////////////////////////////////////////////////////////////////////

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/////////////////////////////////////////////////////////////////////
////////////////////////////////Числа////////////////////////////////
/////////////////////////////////////////////////////////////////////

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const formatValueMillions = (value: number, maxDecimalPointsCount: number = 1) => {
  const formatted = (n: number) =>
    Number(n.toFixed(maxDecimalPointsCount)).toString();

  if (value < 10000) {
    return formatted(value);
  }
  if (value < 1000000) {
    return `${formatted(value / 1000)} тыс.`;
  }
  return `${formatted(value / 1_000_000)} млн.`;
};

const fullNumberFormats = new Map<number, Intl.NumberFormat>();

/** Полное число с разделителем тысяч (пробел), без сокращений «тыс.» / «млн.» */
export function formatValueMillionsFull(
  value: number,
  maxDecimalPointsCount: number = 1,
): string {
  let format = fullNumberFormats.get(maxDecimalPointsCount);
  if (!format) {
    format = new Intl.NumberFormat('ru-RU', {
      maximumFractionDigits: maxDecimalPointsCount,
      minimumFractionDigits: 0,
    });
    fullNumberFormats.set(maxDecimalPointsCount, format);
  }
  return format.format(value).replace(/[\u00A0\u202F]/g, ' ');
}

/////////////////////////////////////////////////////////////////////
////////////////////////////////Даты/////////////////////////////////
/////////////////////////////////////////////////////////////////////

export const DUE_DATE_WARNING_MS = 3 * 24 * 60 * 60 * 1000;

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function formatDateHumanized(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date
    .toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    .replace(/\s*г\.?\s*$/, '');
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTimeHumanized(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date
    .toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(/(\d{4})\s*г\.\s*,/, '$1,')
    .replace(/\s*г\.?\s*$/, '');
}

export function formatDateTimeCompact(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const time = date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfDate.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (diffDays === 0) return `сегодня ${time}`;
  if (diffDays === 1) return `вчера ${time}`;
  if (date.getFullYear() === now.getFullYear()) {
    return `${formatDayMonthHumanized(iso)} ${time}`;
  }
  return formatDateTimeHumanized(iso).replace(',', '');
}

export function formatDayMonthHumanized(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
  });
}

/** Период «2 - 9 нояб.»; если месяцы разные — «27 окт. - 2 нояб.». */
export function formatDayMonthRangeHumanized(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): string {
  const start = new Date(startIso ?? NaN);
  const end = new Date(endIso ?? NaN);
  const sameMonth =
    !Number.isNaN(start.getTime()) &&
    !Number.isNaN(end.getTime()) &&
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();
  const startLabel = sameMonth ? String(start.getDate()) : formatDayMonthHumanized(startIso);
  return `${startLabel} - ${formatDayMonthHumanized(endIso)}`;
}

export function formatDayMonthTimeHumanized(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date
    .toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(/,\s*/, ' ');
}

/////////////////////////////////////////////////////////////////////
//////////////////Продолжительность времени//////////////////////////
/////////////////////////////////////////////////////////////////////

/** Минуты в строке `2д 3ч 30м`. Сутки — 8 часов. */
const HOUR = 60;
const DAY = 8 * HOUR;
const MAX_TIME_MINUTES = 10000 * HOUR;

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0';
  const whole = Math.floor(minutes);
  const days = Math.floor(whole / DAY);
  const hours = Math.floor((whole % DAY) / HOUR);
  const mins = whole % HOUR;
  const parts: string[] = [];
  if (days) parts.push(`${days}д`);
  if (hours) parts.push(`${hours}ч`);
  if (mins) parts.push(`${mins}м`);
  return parts.join(' ') || '0';
}

/** null — строка не разбирается или сумма не в (0, 10000 ч]. */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  const match = /^(?:(\d+)\s*д)?\s*(?:(\d+)\s*ч)?\s*(?:(\d+)\s*м)?$/.exec(text);
  if (!match || (match[1] == null && match[2] == null && match[3] == null)) return null;
  const total = Number(match[1] ?? 0) * DAY + Number(match[2] ?? 0) * HOUR + Number(match[3] ?? 0);
  if (total <= 0 || total > MAX_TIME_MINUTES) return null;
  return total;
}

export function durationPair(logged: number, estimate: number | null | undefined): string | null {
  const hasLogged = logged > 0;
  const hasEstimate = (estimate ?? 0) > 0;
  if (!hasLogged && !hasEstimate) return null;
  const spent = hasLogged ? formatDuration(logged) : '0';
  const planned = hasEstimate ? formatDuration(estimate ?? 0) : '0';
  return `${spent} / ${planned}`;
}
