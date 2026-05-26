'use client';

import { DragOverlay, useDragOperation } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/dom/sortable';
import { KANBAN_COLUMN_DRAG_TYPE } from './constants/columnDrag';

export function KanbanColumnDragOverlay() {
  const { source } = useDragOperation();

  if (!source || !isSortable(source) || source.type !== KANBAN_COLUMN_DRAG_TYPE) {
    return null;
  }

  const title =
    typeof source.data?.title === 'string' ? source.data.title : 'Колонка';

  return (
    <DragOverlay>
      <div className="bg-background border-border box-border w-[300px] rounded-2xl border p-3 shadow-lg opacity-95">
        <span className="text-foreground line-clamp-1 text-sm font-semibold">{title}</span>
      </div>
    </DragOverlay>
  );
}
