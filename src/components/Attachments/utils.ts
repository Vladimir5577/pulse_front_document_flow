import { downloadAuthedFile } from '@/lib/download';
import type { BoardCardAttachment } from '@/types/features/projects';

/** Коллекция файлов: у комментария — своя (`…/comments/{commentId}/attachments`), иначе файлы карточки. */
export function kanbanAttachmentsPath(cardId: number, commentId?: number): string {
  const base = `/spa/api/kanban/cards/${cardId}`;
  return commentId == null ? `${base}/attachments` : `${base}/comments/${commentId}/attachments`;
}

export function kanbanAttachmentDownloadPath(
  cardId: number,
  attachment: Pick<BoardCardAttachment, 'id' | 'commentId'>,
  inline = false,
): string {
  const query = inline ? '?inline=1' : '';
  return `${kanbanAttachmentsPath(cardId, attachment.commentId)}/${attachment.id}/download${query}`;
}

export async function downloadKanbanAttachment(
  cardId: number,
  attachment: Pick<BoardCardAttachment, 'id' | 'commentId' | 'filename'>,
): Promise<void> {
  return downloadAuthedFile(kanbanAttachmentDownloadPath(cardId, attachment), attachment.filename);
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
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    att.contentType === 'application/msword'
  ) {
    return true;
  }
  const ext = att.filename.split('.').pop()?.toLowerCase();
  return ext === 'doc' || ext === 'docx';
}

export function isXlsxAttachment(att: BoardCardAttachment): boolean {
  if (
    att.contentType ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    att.contentType === 'application/vnd.ms-excel'
  ) {
    return true;
  }
  const ext = att.filename.split('.').pop()?.toLowerCase();
  return ext === 'xls' || ext === 'xlsx';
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
