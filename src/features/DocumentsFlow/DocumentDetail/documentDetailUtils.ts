import { fmt } from '@/features/Organizations/OrganizationItem/utils';
import { DUE_DATE_WARNING_MS, formatDate, formatDateTime } from '@/lib/utils';

export { fmt, formatDate, formatDateTime };

const CLOSED_DOCUMENT_STATUSES = new Set([
  'ACKNOWLEDGED',
  'APPROVED',
  'ARCHIVED',
  'CANCELLED',
  'COMPLETED',
  'DONE',
  'REJECTED',
]);

export function formatDocumentDeadline(value?: string | null): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }
  return formatDate(value);
}

/** Календарный день из `YYYY-MM-DD` или из начала ISO-строки. Без сдвига через UTC. */
function deadlineLocalDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/**
 * Просрочен — danger, три дня и меньше — warning.
 * Закрытый статус без акцента: срок уже не горит.
 */
export function documentDeadlineClassName(
  value: string | null | undefined,
  status?: string | null,
  now = new Date(),
): string {
  if (!value || (status && CLOSED_DOCUMENT_STATUSES.has(status.toUpperCase()))) {
    return 'text-muted';
  }
  const day = deadlineLocalDay(value);
  if (!day) return 'text-muted';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  if (daysLeft < 0) return 'text-danger font-medium';
  if (daysLeft * 86_400_000 <= DUE_DATE_WARNING_MS) return 'text-warning font-medium';
  return 'text-muted';
}
