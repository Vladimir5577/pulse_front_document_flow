import { fmt } from '@/features/Organizations/OrganizationItem/utils';
import { formatDate, formatDateTime } from '@/lib/utils';

export { fmt, formatDate, formatDateTime };

export function formatDocumentDeadline(value?: string | null): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }
  return formatDate(value);
}

/** Статусы, в которых просрочка уже не имеет значения. */
const FINISHED_DOCUMENT_STATUSES = new Set([
  'DONE',
  'COMPLETED',
  'APPROVED',
  'CANCELLED',
  'REJECTED',
]);

export function isDocumentOverdue(
  deadline?: string | null,
  status?: string | null,
): boolean {
  if (!deadline) return false;
  if (status && FINISHED_DOCUMENT_STATUSES.has(status.toUpperCase())) return false;

  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? `${deadline}T23:59:59` : deadline,
  );
  if (Number.isNaN(date.getTime())) return false;

  return date.getTime() < Date.now();
}
