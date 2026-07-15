import type { KanbanItem } from '@/types/features/projects';

export function filterKanbanItems(
  items: KanbanItem[],
  onlyMyTasks: boolean,
  currentUserId: number | null,
): KanbanItem[] {
  if (!onlyMyTasks || currentUserId == null) {
    return items;
  }

  return items.filter((item) => item.assignees.some((assignee) => assignee.id === currentUserId));
}
