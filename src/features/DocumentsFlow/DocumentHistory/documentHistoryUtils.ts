import { formatDateTime } from '@/lib/utils';

/** Формат даты истории: `15.06.2026 13:05`. */
export function formatDocumentHistoryDateTime(value?: string | null): string {
  if (!value) return '—';
  return formatDateTime(value);
}

export function buildDocumentHistoryUrl(
  direction: 'incoming' | 'outgoing',
  documentId: number,
  userId: number,
): string {
  const base = direction === 'incoming' ? '/document-in/history' : '/document-out/history';
  const params = new URLSearchParams({
    doc: String(documentId),
    user: String(userId),
  });
  return `${base}?${params.toString()}`;
}

export function parseDocumentHistorySearchParams(
  docParam: string | null,
  userParam: string | null,
): { documentId: number; userId: number } | null {
  const documentId = Number.parseInt(docParam ?? '', 10);
  const userId = Number.parseInt(userParam ?? '', 10);
  if (!Number.isFinite(documentId) || documentId <= 0) return null;
  if (!Number.isFinite(userId) || userId <= 0) return null;
  return { documentId, userId };
}
