import type { KanbanItem } from '@/types/features/projects';
import { computePosition, sortByPosition } from '@/features/Projects/ProjectItem/Kanban/utils/fractionalPosition';

export interface CommitCardMoveResult {
  items: KanbanItem[];
  newPosition: number;
  columnId: number;
}

/**
 * Перемещает карточку в колонку `toColumnId` на позицию `newIndexInColumn` (0-based внутри колонки).
 * Возвращает обновлённый плоский список items и новый fractional position.
 */
export function commitCardMove(
  items: KanbanItem[],
  movedId: number,
  toColumnId: string,
  newIndexInColumn: number,
): CommitCardMoveResult | null {
  const moved = items.find((it) => it.id === movedId);
  if (!moved) return null;

  const withoutMoved = items.filter((it) => it.id !== movedId);
  const columnItems = sortByPosition(withoutMoved.filter((it) => it.status === toColumnId));
  const insertAt = Math.max(0, Math.min(newIndexInColumn, columnItems.length));

  const patched = { ...moved, status: toColumnId };
  const newColumnItems = [
    ...columnItems.slice(0, insertAt),
    patched,
    ...columnItems.slice(insertAt),
  ];

  const newPosition = computePosition(
    insertAt > 0 ? newColumnItems[insertAt - 1]!.position : undefined,
    insertAt < newColumnItems.length - 1 ? newColumnItems[insertAt + 1]!.position : undefined,
  );

  const finalMoved: KanbanItem = { ...patched, position: newPosition };
  const otherItems = withoutMoved.filter((it) => it.status !== toColumnId);
  const finalItems: KanbanItem[] = [
    ...otherItems,
    ...newColumnItems.map((it) => (it.id === movedId ? finalMoved : it)),
  ];

  const columnId = Number(toColumnId);
  if (!Number.isFinite(columnId)) return null;

  return { items: finalItems, newPosition, columnId };
}
