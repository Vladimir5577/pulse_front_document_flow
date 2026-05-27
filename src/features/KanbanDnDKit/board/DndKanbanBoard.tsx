'use client';

import { useMemo, useState } from 'react';
import { DragDropProvider } from '@dnd-kit/react';
import { Kanban } from '@heroui-pro/react';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { sortByPosition } from '@/features/Projects/ProjectItem/Kanban/utils/fractionalPosition';
import { KanbanDnDActiveProvider } from '../dnd/KanbanDnDContext';
import { kanbanPointerSensors } from '../dnd/sensors';
import { useKanbanDragHandlers } from '../dnd/useKanbanDragHandlers';
import { DndKanbanColumn } from './DndKanbanColumn';
import { DndKanbanDragOverlay } from './DndKanbanDragOverlay';

export function DndKanbanBoard({
  projectId,
  boardId,
  columns,
  items,
}: {
  projectId: number;
  boardId: number;
  columns: BoardColumn[];
  items: KanbanItem[];
}) {
  const sortedColumns = useMemo(() => sortByPosition(columns), [columns]);
  const [activeKind, setActiveKind] = useState<'column' | 'card' | null>(null);

  const { handleDragStart, handleDragEnd } = useKanbanDragHandlers({
    boardId,
    columns,
    items,
    projectId,
    setActiveKind,
  });

  return (
    <KanbanDnDActiveProvider value={activeKind}>
      <DragDropProvider
        sensors={kanbanPointerSensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="h-full w-max min-w-full pr-3">
          <Kanban
            hideScrollBar
            isEnabled={false}
            className="h-full items-stretch !overflow-x-visible overflow-visible ![grid-auto-columns:minmax(300px,300px)] [grid-auto-rows:1fr]"
          >
            {sortedColumns.map((col, index) => (
              <DndKanbanColumn
                key={col.id}
                column={col}
                columnIndex={index}
                items={items}
              />
            ))}
          </Kanban>
        </div>
        <DndKanbanDragOverlay />
      </DragDropProvider>
    </KanbanDnDActiveProvider>
  );
}
