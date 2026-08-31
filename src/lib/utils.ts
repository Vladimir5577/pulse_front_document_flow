import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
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

/** Полное число с разделителем тысяч (пробел), без сокращений «тыс.» / «млн.» */
export function formatValueMillionsFull(
  value: number,
  maxDecimalPointsCount: number = 1,
): string {
  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: maxDecimalPointsCount,
    minimumFractionDigits: 0,
  })
    .format(value)
    .replace(/[\u00A0\u202F]/g, ' ');
}

// DATES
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

/**
 * Компактный формат для списков: «сегодня 21:04» / «вчера 19:30» /
 * «22 июл. 21:04» (текущий год) / «22 июл. 2025 21:04» (другой год).
 */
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

export function formatUserRole(user: { roles?: string[] } | null | undefined): string {
  let localizedRole = 'Пользователь';
  if (user?.roles?.includes('ROLE_ANALYTIC')) {
    localizedRole = 'Аналитик';
  }
  if (user?.roles?.includes('ROLE_ADMIN')) {
    localizedRole = 'Администратор';
  }
  return localizedRole;
}
