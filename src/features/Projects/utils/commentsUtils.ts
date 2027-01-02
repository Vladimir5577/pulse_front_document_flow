import {
  getOversizedAttachmentFiles,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
} from '@/components/Attachments/utils';
import { toast } from '@/components/Toast';
import type { BoardCardComment } from '@/types/features/projects';

/** Потолок файлов у одного комментария (бэкенд: `maxCommentAttachments`). */
export const MAX_COMMENT_ATTACHMENTS = 8;

/** Партия файлов для комментария: размер и потолок 8. Не прошла — тост и `false`, вся партия отклоняется. */
export function acceptCommentFiles(files: File[], existingCount: number): boolean {
  const oversized = getOversizedAttachmentFiles(files);
  if (oversized.length > 0) {
    const names = oversized.map((file) => `«${file.name}»`).join(', ');
    const maxMb = MAX_ATTACHMENT_FILE_SIZE_BYTES / (1024 * 1024);
    toast.error('Файл слишком большой', {
      description:
        oversized.length === 1
          ? `${names} больше ${maxMb} МБ. Загрузка отменена.`
          : `${names} больше ${maxMb} МБ. Загрузка всех файлов отменена.`,
    });
    return false;
  }
  if (existingCount + files.length > MAX_COMMENT_ATTACHMENTS) {
    toast.error(`В комментарии не больше ${MAX_COMMENT_ATTACHMENTS} файлов`);
    return false;
  }
  return true;
}

const AUTHOR_COLORS = [
  'color-mix(in oklch, var(--analytics-series-rose) 75%, var(--analytics-series-violet))',
  'var(--danger)',
  'color-mix(in oklch, var(--danger) 65%, var(--warning))',
  'color-mix(in oklch, var(--warning) 70%, var(--danger))',
  'var(--warning)',
  'var(--analytics-series-yellow)',
  'color-mix(in oklch, var(--success) 55%, var(--analytics-series-yellow))',
  'var(--success)',
  'color-mix(in oklch, var(--success) 70%, var(--analytics-series-cyan))',
  'color-mix(in oklch, var(--analytics-series-cyan) 65%, var(--success))',
  'var(--analytics-series-cyan)',
  'color-mix(in oklch, var(--analytics-series-blue) 50%, var(--analytics-series-cyan))',
  'var(--analytics-series-blue)',
  'color-mix(in oklch, var(--analytics-series-blue) 55%, var(--analytics-series-violet))',
  'var(--analytics-series-violet)',
  'color-mix(in oklch, var(--analytics-series-violet) 75%, var(--analytics-series-rose))',
  'color-mix(in oklch, var(--analytics-series-violet) 50%, var(--analytics-series-rose))',
  'color-mix(in oklch, var(--analytics-series-rose) 75%, var(--foreground))',
  'color-mix(in oklch, var(--warning) 65%, var(--foreground))',
  'color-mix(in oklch, var(--danger) 60%, var(--foreground))',
  'color-mix(in oklch, var(--success) 60%, var(--foreground))',
  'color-mix(in oklch, var(--accent) 50%, var(--analytics-series-gray))',
  'var(--analytics-series-gray)',
] as const;

export const commentButtonClassName = 'hover:bg-accent hover:text-accent-foreground';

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
