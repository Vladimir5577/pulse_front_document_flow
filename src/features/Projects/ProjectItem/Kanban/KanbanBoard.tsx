'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  DragDropProvider,
  PointerSensor,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/dom/sortable';
import { Kanban, useKanban } from '@heroui-pro/react';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { useAppDispatch } from '@/redux/hooks';
import { boardColumnsReplaced } from '@/redux/projects/projectsSlice';
import { patchBoardColumn } from '@/redux/projects/projectsThunkColumns';
import { KanbanColumn } from './KanbanColumn';
import { KanbanColumnDragOverlay } from './KanbanColumnDragOverlay';
import { ColumnDragProvider } from './context/ColumnDragContext';
import { KANBAN_COLUMN_DRAG_TYPE } from './constants/columnDrag';
import { useSyncKanbanFromRedux } from './hooks/useSyncKanbanFromRedux';
import { commitColumnReorder } from './utils/commitColumnReorder';
import { sortByPosition } from './utils/fractionalPosition';

const getItemKey = (item: KanbanItem) => String(item.id);

function assigneesKey(items: KanbanItem['assignees']): string {
  return items.map((a) => a.id).join('.');
}

/** Сигнатура списка items из Redux — стабильна по значениям, триггерит sync при смене полей карточки. */
export function buildItemsSignature(items: KanbanItem[]): string {
  return items
    .map(
      (i) =>
        `${i.id}:${i.status}:${i.position}:${i.title}:${i.description ?? ''}:${i.updatedAt ?? ''}:${assigneesKey(i.assignees)}`,
    )
    .join('|');
}

const columnSensors = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 8 / 3 })],
  }),
];

export function KanbanBoard({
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
  const dispatch = useAppDispatch();
  const [isColumnDragging, setIsColumnDragging] = useState(false);
  const sortedColumns = useMemo(() => sortByPosition(columns), [columns]);
  const itemsSignature = useMemo(() => buildItemsSignature(items), [items]);

  const kanban = useKanban<KanbanItem>({
    getColumn: (item) => item.status,
    getKey: getItemKey,
    initialItems: items,
    setColumn: (item, column) => ({ ...item, status: column }),
  });

  useSyncKanbanFromRedux(kanban.list, items, itemsSignature);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { source } = event.operation;
    if (isSortable(source) && source.type === KANBAN_COLUMN_DRAG_TYPE) {
      setIsColumnDragging(true);
    }
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setIsColumnDragging(false);
      if (event.canceled) return;

      const { source } = event.operation;
      if (!isSortable(source) || source.type !== KANBAN_COLUMN_DRAG_TYPE) return;
      if (source.index === source.initialIndex) return;

      const movedId = Number(source.id);
      if (!Number.isFinite(movedId) || movedId <= 0) return;

      const result = commitColumnReorder(sortedColumns, movedId, source.index);
      if (!result) return;

      const previousColumns = sortedColumns;
      dispatch(boardColumnsReplaced(result.columns));
      void dispatch(
        patchBoardColumn(movedId, {
          position: result.newPosition,
          projectId,
          boardId,
        }),
      ).catch(() => {
        dispatch(boardColumnsReplaced(previousColumns));
      });
    },
    [boardId, dispatch, projectId, sortedColumns],
  );

  return (
    <ColumnDragProvider value={isColumnDragging}>
      <DragDropProvider
        sensors={columnSensors}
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
              <KanbanColumn
                key={col.id}
                column={col}
                kanban={kanban}
                columnIndex={index}
              />
            ))}
          </Kanban>
        </div>
        <KanbanColumnDragOverlay />
      </DragDropProvider>
    </ColumnDragProvider>
  );
}
