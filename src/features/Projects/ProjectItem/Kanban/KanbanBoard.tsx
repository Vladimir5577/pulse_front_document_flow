'use client';

import { useMemo } from 'react';
import { Kanban, useKanban } from '@heroui-pro/react';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { KanbanColumn } from './KanbanColumn';
import { useSyncKanbanFromRedux } from './hooks/useSyncKanbanFromRedux';

const getItemKey = (item: KanbanItem) => String(item.id);

function assigneesKey(items: KanbanItem['assignees']): string {
  return items.map((a) => a.id).join('.');
}

function labelsKey(items: KanbanItem['labels']): string {
  return items.map((l) => `${l.id}:${l.color}:${l.name}`).join('.');
}

/** Сигнатура списка items из Redux — стабильна по значениям, триггерит sync при смене полей карточки. */
export function buildItemsSignature(items: KanbanItem[]): string {
  return items
    .map(
      (i) =>
        `${i.id}:${i.status}:${i.position}:${i.title}:${i.description ?? ''}:${i.updatedAt ?? ''}:${assigneesKey(i.assignees)}:${labelsKey(i.labels)}`,
    )
    .join('|');
}

function sortByPosition<T extends { position: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.position - b.position);
}

export function KanbanBoard({
  columns,
  items,
}: {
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
        {sortedColumns.map((col) => (
          <KanbanColumn key={col.id} column={col} kanban={kanban} />
        ))}
      </Kanban>
    </div>
  );
}
