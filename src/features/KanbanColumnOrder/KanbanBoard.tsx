'use client';

import { useMemo } from 'react';
import { Kanban, useKanban } from '@heroui-pro/react';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { useSyncKanbanFromRedux } from '@/features/Projects/ProjectItem/Kanban/hooks/useSyncKanbanFromRedux';
import { sortByPosition } from '@/features/Projects/ProjectItem/Kanban/utils/fractionalPosition';
import { KanbanColumn } from './KanbanColumn';

const getItemKey = (item: KanbanItem) => String(item.id);

function assigneesKey(items: KanbanItem['assignees']): string {
  return items.map((a) => a.id).join('.');
}

function buildItemsSignature(items: KanbanItem[]): string {
  return items
    .map(
      (i) =>
        `${i.id}:${i.status}:${i.position}:${i.title}:${i.description ?? ''}:${i.updatedAt ?? ''}:${assigneesKey(i.assignees)}`,
    )
    .join('|');
}

export function KanbanColumnOrderBoard({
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
  const itemsSignature = useMemo(() => buildItemsSignature(items), [items]);

  const kanban = useKanban<KanbanItem>({
    getColumn: (item) => item.status,
    getKey: getItemKey,
    initialItems: items,
    setColumn: (item, column) => ({ ...item, status: column }),
  });

  useSyncKanbanFromRedux(kanban.list, items, itemsSignature);

  return (
    <div className="h-full w-max min-w-full pr-3">
      <Kanban
        hideScrollBar
        isEnabled={false}
        className="h-full items-stretch !overflow-x-visible overflow-visible ![grid-auto-columns:minmax(300px,300px)] [grid-auto-rows:1fr]"
      >
        {sortedColumns.map((col, index) => (
          <KanbanColumn
            key={col.id}
            boardId={boardId}
            column={col}
            columnIndex={index}
            columnsCount={sortedColumns.length}
            kanban={kanban}
            projectId={projectId}
            sortedColumns={sortedColumns}
          />
        ))}
      </Kanban>
    </div>
  );
}
