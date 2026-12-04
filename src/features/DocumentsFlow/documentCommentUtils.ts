import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { DocumentCommentFileDto } from '@/types/features/documentsFlow';
import { documentsFlowUrl } from './documentsFlowApi';

/** Лимит размера файла в комментарии (25 МБ), как на бэкенде. */
export const MAX_DOCUMENT_COMMENT_FILE_SIZE_BYTES = 25 * 1024 * 1024;

export function documentCommentsPath(documentId: number): string {
  return documentsFlowUrl(`/documents/${documentId}/comments`);
}

export function documentCommentFileEditPath(
  documentId: number,
  fileId: number,
  direction: 'incoming' | 'outgoing',
): string {
  const from = direction === 'incoming' ? 'in' : 'out';
  return `/document-comment/${documentId}/files/${fileId}/edit/${from}`;
}

export function documentCommentFileDownloadPath(
  documentId: number,
  fileId: number,
  inline = false,
): string {
  const query = inline ? '?inline=1' : '';
  return documentsFlowUrl(`/documents/${documentId}/comments/files/${fileId}/download${query}`);
}

export function getOversizedDocumentCommentFiles(files: File[]): File[] {
  return files.filter((file) => file.size > MAX_DOCUMENT_COMMENT_FILE_SIZE_BYTES);
}

export function renameDocumentCommentFile(
  documentId: number,
  fileId: number,
  filename: string,
): Promise<DocumentCommentFileDto> {
  const accessToken = store.getState().auth.accessToken;

  return apiFetch<DocumentCommentFileDto>(
    documentsFlowUrl(`/documents/${documentId}/comments/files/${fileId}`),
    {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ filename }),
    },
  );
}

export async function downloadDocumentCommentFile(
  documentId: number,
  file: DocumentCommentFileDto,
): Promise<void> {
  const accessToken = store.getState().auth.accessToken;

  const blob = await apiFetch<Blob>(documentCommentFileDownloadPath(documentId, file.id), {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    responseType: 'blob',
  });

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function isDocumentCommentEdited(comment: {
  createdAt?: string | null;
  updatedAt?: string | null;
}): boolean {
  if (!comment.updatedAt) return false;
  if (!comment.createdAt) return true;

  const createdTs = Date.parse(comment.createdAt);
  const updatedTs = Date.parse(comment.updatedAt);
  if (!Number.isNaN(createdTs) && !Number.isNaN(updatedTs)) {
    return updatedTs !== createdTs;
  }

  return String(comment.updatedAt) !== String(comment.createdAt);
}

export function formatDocumentCommentDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return `${date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
}
