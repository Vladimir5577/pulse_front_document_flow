import type { ArchiveUserRef } from '@/types/features/archive';

export function formatArchiveUser(user: ArchiveUserRef | null): string {
  if (!user) return '—';
  const parts = [user.lastname, user.firstname, user.patronymic].filter((part) => part && part !== '-');
  return parts.length > 0 ? parts.join(' ') : (user.login ?? '—');
}

export function formatArchiveDate(date: string | null): string {
  if (!date) return '—';
  const [year, month, day] = date.slice(0, 10).split('-');
  return year && month && day ? `${day}.${month}.${year}` : date;
}
