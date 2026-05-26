'use client';

import { useSortable } from '@dnd-kit/react/sortable';
import {
  KANBAN_COLUMN_DRAG_TYPE,
  KANBAN_COLUMN_GROUP,
} from '../constants/columnDrag';

export function useKanbanColumnSortable(
  columnId: number,
  index: number,
  title: string,
) {
  return useSortable({
    id: columnId,
    index,
    group: KANBAN_COLUMN_GROUP,
    type: KANBAN_COLUMN_DRAG_TYPE,
    data: { title },
  });
}
