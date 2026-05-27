import type { KanbanItem } from '@/types/features/projects';

function assigneesKey(items: KanbanItem['assignees']): string {
  return items.map((a) => a.id).join('.');
}

/** Сигнатура списка items — для сравнения с Redux без лишних ререндеров. */
export function buildBoardSignature(items: KanbanItem[]): string {
  return items
    .map(
      (i) =>
        `${i.id}:${i.status}:${i.position}:${i.title}:${i.description ?? ''}:${i.updatedAt ?? ''}:${assigneesKey(i.assignees)}`,
    )
    .join('|');
}
