export { formatDateTime } from '@/lib/utils';

export function fmt(value: string | null | undefined): string {
  return value?.trim() || '—';
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
}