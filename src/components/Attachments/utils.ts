import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { BoardCardAttachment } from '@/types/features/projects';

function kanbanAttachmentDownloadPath(
  cardId: number,
  attachmentId: number,
  inline = false,
): string {
  const query = inline ? '?inline=1' : '';
  return `/spa/api/cards/${cardId}/attachments/${attachmentId}/download${query}`;
}

function kanbanAttachmentPreviewPath(cardId: number, attachmentId: number): string {
  return `/spa/api/cards/${cardId}/attachments/${attachmentId}/preview`;
}

export async function fetchKanbanAttachmentPreviewBlob(
  cardId: number,
  attachmentId: number,
): Promise<Blob> {
  const accessToken = store.getState().auth.accessToken;

  return apiFetch<Blob>(kanbanAttachmentPreviewPath(cardId, attachmentId), {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    responseType: 'blob',
  });
}

export async function fetchKanbanAttachmentBlob(
  cardId: number,
  attachmentId: number,
  inline = false,
): Promise<Blob> {
  const accessToken = store.getState().auth.accessToken;

  return apiFetch<Blob>(kanbanAttachmentDownloadPath(cardId, attachmentId, inline), {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    responseType: 'blob',
  });
}

export async function downloadKanbanAttachment(
  cardId: number,
  attachmentId: number,
  filename: string,
): Promise<void> {
  const blob = await fetchKanbanAttachmentBlob(cardId, attachmentId, false);
  triggerBrowserDownload(blob, filename);
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Лимит размера одного вложения (10 МБ), как на бэкенде SPA API. */
export const MAX_ATTACHMENT_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export function getOversizedAttachmentFiles(files: File[]): File[] {
  return files.filter((file) => file.size > MAX_ATTACHMENT_FILE_SIZE_BYTES);
}

export function isImageAttachment(att: BoardCardAttachment): boolean {
  if (att.contentType?.startsWith('image/')) return true;
  const ext = att.filename.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

export function sortAttachmentsNewestFirst(
  attachments: BoardCardAttachment[],
): BoardCardAttachment[] {
  return [...attachments].sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });
}

export function filterAttachmentsByContext(
  attachments: BoardCardAttachment[],
  context?: string,
): BoardCardAttachment[] {
  if (!context) return attachments;
  return attachments.filter((attachment) => attachment.context === context);
}
