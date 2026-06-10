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

export function canEditKanbanCard(memberRole: string | undefined, isOwner: boolean, isProjectAdmin: boolean): boolean {
  if (isOwner || isProjectAdmin) return true;
  return memberRole === 'KANBAN_ADMIN' || memberRole === 'KANBAN_EDITOR';
}
