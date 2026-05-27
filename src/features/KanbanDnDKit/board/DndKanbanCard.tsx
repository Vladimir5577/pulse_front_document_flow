'use client';

import { Grip } from '@gravity-ui/icons';
import { useSortable } from '@dnd-kit/react/sortable';
import type { KanbanItem } from '@/types/features/projects';
import { KanbanCard } from '@/features/Projects/ProjectItem/Kanban/KanbanCard';
import { useKanbanDnDActive } from '../dnd/KanbanDnDContext';
import {
  KANBAN_DND_CARD_TYPE,
  cardGroupForColumn,
  cardSortableId,
} from '../dnd/constants';

export function DndKanbanCard({
  task,
  index,
  columnId,
}: {
  task: KanbanItem;
  index: number;
  columnId: number;
}) {
  const activeKind = useKanbanDnDActive();
  const disabled = activeKind === 'column';

  const { ref, handleRef, isDragging, isDropTarget } = useSortable({
    id: cardSortableId(task.id),
    index,
    group: cardGroupForColumn(columnId),
    type: KANBAN_DND_CARD_TYPE,
    accept: KANBAN_DND_CARD_TYPE,
    disabled,
    data: { title: task.title, columnId, entity: 'card' as const },
  });

  return (
    <div
      ref={ref}
      className={`relative min-w-0 ${isDragging ? 'opacity-40' : ''} ${isDropTarget ? 'pt-1' : ''}`}
    >
      {isDropTarget ? (
        <div
          className="border-accent bg-accent/10 absolute left-0 right-0 top-0 z-10 h-1 rounded-full"
          aria-hidden
        />
      ) : null}
      <div className="bg-overlay relative rounded-xl shadow-sm">
        <button
          ref={handleRef}
          type="button"
          aria-label="Переместить задачу"
          disabled={disabled}
          className="text-muted hover:text-foreground absolute left-1 top-1 z-10 flex size-6 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
          onClick={(e) => e.stopPropagation()}
        >
          <Grip className="size-3.5" />
        </button>
        <div className="[&_[data-slot=kanban-drag-handle]]:!hidden [&_[data-slot=kanban-drag-handle]]:!size-0">
          <KanbanCard task={task} />
        </div>
      </div>
    </div>
  );
}
