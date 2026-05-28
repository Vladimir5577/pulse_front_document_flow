import type { BoardColumn } from '@/types/features/projects';
import { computePosition } from './fractionalPosition';

/** Переставляет колонку на `newIndex` и возвращает массив с обновлённым position. */
export function commitColumnReorder(
  columns: BoardColumn[],
  movedId: number,
  newIndex: number,
): { columns: BoardColumn[]; newPosition: number } | null {
  const oldIndex = columns.findIndex((c) => c.id === movedId);
  if (oldIndex === -1 || oldIndex === newIndex) {
    return null;
  }

  const reordered = [...columns];
  const [moved] = reordered.splice(oldIndex, 1);
  reordered.splice(newIndex, 0, moved);

  const newPosition = computePosition(
    newIndex > 0 ? reordered[newIndex - 1].position : undefined,
    newIndex < reordered.length - 1 ? reordered[newIndex + 1].position : undefined,
  );

  const columnsWithPosition = reordered.map((col) =>
    col.id === movedId ? { ...col, position: newPosition } : col,
  );

  return { columns: columnsWithPosition, newPosition };
}
