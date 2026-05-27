'use client';

import { DragOverlay, useDragOperation } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/dom/sortable';
import { KANBAN_DND_CARD_TYPE, KANBAN_DND_COLUMN_TYPE } from '../dnd/constants';

export function DndKanbanDragOverlay() {
  const { source } = useDragOperation();

  if (!source || !isSortable(source)) {
    return null;
  }

  if (source.type === KANBAN_DND_COLUMN_TYPE) {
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

  if (source.type === KANBAN_DND_CARD_TYPE) {
    const title =
      typeof source.data?.title === 'string' ? source.data.title : 'Задача';
    return (
      <DragOverlay>
        <div className="bg-overlay border-border w-[280px] rounded-xl border p-3 shadow-lg opacity-95">
          <span className="text-foreground line-clamp-2 text-sm font-semibold">{title}</span>
        </div>
      </DragOverlay>
    );
  }

  return null;
}
