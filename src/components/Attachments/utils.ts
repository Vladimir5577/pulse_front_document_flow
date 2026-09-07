import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import type { BoardCardAttachment } from '@/types/features/projects';

export function kanbanAttachmentDownloadPath(
  cardId: number,
  attachmentId: number,
  inline = false,
): string {
  const query = inline ? '?inline=1' : '';
  return `/spa/api/kanban/cards/${cardId}/attachments/${attachmentId}/download${query}`;
}

export async function fetchKanbanAttachmentBlob(
  cardId: number,
  attachmentId: number,
  inline = false,
): Promise<Blob> {
  return fetchAuthedBlob(kanbanAttachmentDownloadPath(cardId, attachmentId, inline));
}

export async function downloadKanbanAttachment(
  cardId: number,
  attachmentId: number,
  filename: string,
): Promise<void> {
  return downloadAuthedFile(kanbanAttachmentDownloadPath(cardId, attachmentId, false), filename);
}

/** Лимит размера одного вложения (50 МБ), как на бэкенде SPA API. */
export const MAX_ATTACHMENT_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export function getOversizedAttachmentFiles(files: File[]): File[] {
  return files.filter((file) => file.size > MAX_ATTACHMENT_FILE_SIZE_BYTES);
}

export function isImageAttachment(att: BoardCardAttachment): boolean {
  if (att.contentType?.startsWith('image/')) return true;
  const ext = att.filename.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

export function isDocxAttachment(att: BoardCardAttachment): boolean {
  if (
    att.contentType ===
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return true;
  }
  return att.filename.split('.').pop()?.toLowerCase() === 'docx';
}

export function isXlsxAttachment(att: BoardCardAttachment): boolean {
  if (
    att.contentType ===
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return true;
  }
  return att.filename.split('.').pop()?.toLowerCase() === 'xlsx';
}

export function isPdfAttachment(att: BoardCardAttachment): boolean {
  if (att.contentType === 'application/pdf') return true;
  return att.filename.split('.').pop()?.toLowerCase() === 'pdf';
}

export function isMp3Attachment(att: BoardCardAttachment): boolean {
  if (att.contentType === 'audio/mpeg' || att.contentType === 'audio/mp3') return true;
  return att.filename.split('.').pop()?.toLowerCase() === 'mp3';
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
