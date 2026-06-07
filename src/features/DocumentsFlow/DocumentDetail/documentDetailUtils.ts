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
