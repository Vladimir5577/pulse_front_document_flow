import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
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

export const formatValueMillions = (value: number, decimalPointsCount:number = 1) => {
  if (value < 1000) {
    return `${(value).toFixed(decimalPointsCount)}`;
  } else if (value < 1000000) {
    return `${(value / 1000).toFixed(decimalPointsCount)} тыс.`;
  } else {
    return `${(value / 1000000).toFixed(decimalPointsCount)} млн.`;
  }
};
