import type { BoardCardAttachment } from '@/types/features/projects';

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/+$/, '') ?? '';

export function resolveBackendUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export function kanbanAttachmentDownloadUrl(
  cardId: number,
  attachmentId: number,
  inline = false,
): string {
  const query = inline ? '?inline=1' : '';
  return resolveBackendUrl(
    `/api/kanban/cards/${cardId}/attachments/${attachmentId}/download${query}`,
  );
}

export function isImageAttachment(att: BoardCardAttachment): boolean {
  if (att.contentType?.startsWith('image/')) return true;
  const ext = att.filename.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

export function getAttachmentPreviewSrc(cardId: number, att: BoardCardAttachment): string {
  if (att.previewUrl) {
    return resolveBackendUrl(att.previewUrl);
  }
  return kanbanAttachmentDownloadUrl(cardId, att.id, true);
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
