import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { formatDateTimeHumanized, formatDuration } from '@/lib/utils';
import { i18n } from '@/localization';
import type { BoardColumn, ProjectMember } from '@/types/features/projects';

/** Резолв id → имя для ленты истории. */
export type HistoryDiffNames = {
  user: (id: number) => string;
  column: (id: number) => string;
};

const HIDDEN = new Set([
  'column.updated.moved',
  'board.updated.moved',
  'members.replaced',
  'member.role',
  'member.removed',
  'label.added',
  'label.removed',
]);

const ID_ACTIONS = new Set([
  'card.assignees',
  'card.assignee_added',
  'card.assignee_removed',
]);

export function historyDiffNames(
  members: ProjectMember[],
  columns: BoardColumn[],
): HistoryDiffNames {
  return {
    user: (id) => {
      const member = members.find((item) => item.userId === id);
      return member ? formatProjectMemberName(member) : `#${id}`;
    },
    column: (id) => columns.find((column) => column.id === id)?.title ?? `#${id}`,
  };
}

/** Строка «было → стало», либо null если дифф для UI бесполезен. */
export function historyDiffLine(
  action: string,
  before: string | undefined,
  after: string | undefined,
  names: HistoryDiffNames,
): string | null {
  if (HIDDEN.has(action)) return null;

  if (action === 'card.updated.estimate') {
    const from = before ? formatDuration(Number(before)) : 'не задан';
    const to = after ? formatDuration(Number(after)) : 'не задан';
    return `План: ${from} → ${to}`;
  }
  if (action === 'time_entry.created') {
    return after ? `Записано: ${formatDuration(Number(after))}` : null;
  }
  if (action === 'time_entry.deleted') {
    return after ? `Удалено: ${formatDuration(Number(after))}` : null;
  }

  if (action === 'card.moved') {
    const from = parsePlacement(before);
    const to = parsePlacement(after);
    if (!from || !to || from.columnId === to.columnId) return null;
    return `${names.column(from.columnId)} → ${names.column(to.columnId)}`;
  }

  if (action === 'label.deleted') {
    const n = parseLabelCardsCount(before);
    if (n == null) return null;
    if (n === 0) return 'не стояла на карточках';
    return n === 1 ? 'стояла на 1 карточке' : `стояла на ${n} карточках`;
  }

  if (ID_ACTIONS.has(action)) {
    const left = formatIDs(before, names.user);
    const right = formatIDs(after, names.user);
    if (left == null && right == null) return null;
    return `${left ?? '—'} → ${right ?? '—'}`;
  }

  if (action === 'board.updated.done_column') {
    return `${formatColumn(before, names.column)} → ${formatColumn(after, names.column)}`;
  }

  if (action === 'board.updated.archived') {
    const label = (value?: string) => (value ? formatDateTimeHumanized(value) : 'Активная');
    return `${label(before)} → ${label(after)}`;
  }

  if (!before && !after) return null;
  return `${historyScalar(action, before)} → ${historyScalar(action, after)}`;
}

function historyScalar(action: string, value?: string) {
  if (!value) {
    if (action === 'card.updated.color' || action === 'column.updated.color') return 'без цвета';
    if (action === 'card.updated.due_date' || action === 'card.updated.priority') return 'не задан';
    return '—';
  }
  if (action === 'card.updated.priority') return i18n(value);
  return value;
}

function formatColumn(raw: string | undefined, column: (id: number) => string) {
  if (!raw) return 'не выбрана';
  if (/^\d+$/.test(raw)) return column(Number(raw));
  return raw;
}

function formatIDs(raw: string | undefined, user: (id: number) => string): string | null {
  if (!raw) return null;
  const ids = parseIDs(raw);
  if (ids == null) return raw;
  if (ids.length === 0) return null;
  return ids.map(user).join(', ');
}

function parseIDs(raw: string): number[] | null {
  const text = raw.trim();
  if (!text) return [];
  if (text.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) return null;
      if (!parsed.every((item) => typeof item === 'number' && Number.isFinite(item))) return null;
      return parsed;
    } catch {
      return null;
    }
  }
  if (/^\d+$/.test(text)) return [Number(text)];
  return null;
}

function parsePlacement(raw?: string): { columnId: number } | null {
  if (!raw?.startsWith('{')) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed == null || typeof parsed !== 'object' || !('columnId' in parsed)) return null;
    const columnId = (parsed as { columnId: unknown }).columnId;
    return typeof columnId === 'number' ? { columnId } : null;
  } catch {
    return null;
  }
}

function parseLabelCardsCount(raw?: string): number | null {
  if (!raw?.startsWith('{')) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed == null || typeof parsed !== 'object' || !('labelCardsCount' in parsed)) return null;
    const n = (parsed as { labelCardsCount: unknown }).labelCardsCount;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}
