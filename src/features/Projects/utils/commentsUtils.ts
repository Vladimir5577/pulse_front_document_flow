import type { BoardCardAttachment, BoardCardComment } from '@/types/features/projects';

const AUTHOR_COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
] as const;

export const commentButtonClassName = 'hover:bg-accent hover:text-white';

export type ChatTimelineItem =
  | { type: 'comment'; data: BoardCardComment; time: string }
  | { type: 'attachment'; data: BoardCardAttachment; time: string };

export function getAuthorColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AUTHOR_COLORS[Math.abs(hash) % AUTHOR_COLORS.length];
}

export function formatChatMessageDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return `${date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
}

export function isCommentEdited(comment: BoardCardComment): boolean {
  if (!comment.updatedAt) return false;
  if (!comment.createdAt) return true;

  const createdTs = Date.parse(comment.createdAt);
  const updatedTs = Date.parse(comment.updatedAt);
  if (!Number.isNaN(createdTs) && !Number.isNaN(updatedTs)) {
    return updatedTs !== createdTs;
  }

  return String(comment.updatedAt) !== String(comment.createdAt);
}

/** Счётчик для бейджа на карточке: комментарии + вложения с context === 'chat'. */
export function countChatTimelineItems(
  comments: BoardCardComment[],
  attachments: BoardCardAttachment[],
): number {
  return comments.length + attachments.filter((attachment) => attachment.context === 'chat').length;
}

export function buildChatTimeline(
  comments: BoardCardComment[],
  attachments: BoardCardAttachment[],
): ChatTimelineItem[] {
  const items: ChatTimelineItem[] = [
    ...comments.map(
      (comment): ChatTimelineItem => ({
        type: 'comment',
        data: comment,
        time: comment.createdAt ?? '',
      }),
    ),
    ...attachments
      .filter((attachment) => attachment.context === 'chat')
      .map(
        (attachment): ChatTimelineItem => ({
          type: 'attachment',
          data: attachment,
          time: attachment.createdAt ?? '',
        }),
      ),
  ];

  return items.sort((a, b) => {
    if (a.time < b.time) return -1;
    if (a.time > b.time) return 1;
    return 0;
  });
}

/** Первый комментарий в ленте с `id > lastReadCommentId`. */
export function firstUnreadCommentId(
  comments: readonly BoardCardComment[],
  lastReadCommentId: number,
): number | null {
  let found: BoardCardComment | null = null;
  for (const comment of comments) {
    if (comment.id <= lastReadCommentId) continue;
    const time = comment.createdAt ?? '';
    const foundTime = found?.createdAt ?? '';
    if (!found || time < foundTime || (time === foundTime && comment.id < found.id)) {
      found = comment;
    }
  }
  return found?.id ?? null;
}

export function scrollCommentIntoView(container: HTMLElement, commentId: number): boolean {
  const el = container.querySelector(`[data-comment-id="${commentId}"]`);
  if (!(el instanceof HTMLElement)) return false;
  container.scrollTop =
    el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
  return true;
}

/** Максимальный id комментария, который пересекается со скроллпортом. */
export function maxVisibleCommentId(container: HTMLElement): number {
  const root = container.getBoundingClientRect();
  let max = 0;
  for (const node of container.querySelectorAll('[data-comment-id]')) {
    if (!(node instanceof HTMLElement)) continue;
    const id = Number(node.dataset.commentId);
    if (!Number.isFinite(id) || id <= 0) continue;
    const rect = node.getBoundingClientRect();
    if (rect.bottom <= root.top || rect.top >= root.bottom) continue;
    if (id > max) max = id;
  }
  return max;
}
