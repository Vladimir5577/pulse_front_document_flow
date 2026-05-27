'use client';

import { Ellipsis, Grip, Plus } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';
import { Kanban } from '@heroui-pro/react';
import { useDroppable } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { useMemo, useState } from 'react';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { AddCardForm } from '@/features/Projects/ProjectItem/Kanban/KanbanColumn/AddCardForm';
import {
  columnColorMix,
  resolveColor,
} from '@/features/Projects/ProjectItem/Kanban/utils/columnColor';
import { sortByPosition } from '@/features/Projects/ProjectItem/Kanban/utils/fractionalPosition';
import { useKanbanDnDActive } from '../dnd/KanbanDnDContext';
import {
  KANBAN_DND_CARD_TYPE,
  KANBAN_DND_COLUMN_GROUP,
  KANBAN_DND_COLUMN_TYPE,
  columnSortableId,
  emptyColumnDropId,
} from '../dnd/constants';
import { DndKanbanCard } from './DndKanbanCard';

export function DndKanbanColumn({
  column,
  columnIndex,
  items,
}: {
  column: BoardColumn;
  columnIndex: number;
  items: KanbanItem[];
}) {
  const activeKind = useKanbanDnDActive();
  const columnItems = useMemo(
    () => sortByPosition(items.filter((it) => it.status === String(column.id))),
    [column.id, items],
  );
  const [isAdding, setIsAdding] = useState(false);

  const {
    ref: columnRef,
    handleRef: columnHandleRef,
    isDragging: isColumnDragging,
  } = useSortable({
    id: columnSortableId(column.id),
    index: columnIndex,
    group: KANBAN_DND_COLUMN_GROUP,
    type: KANBAN_DND_COLUMN_TYPE,
    accept: KANBAN_DND_COLUMN_TYPE,
    disabled: activeKind === 'card',
    data: { title: column.title, columnId: column.id, entity: 'column' as const },
  });

  const { ref: emptyDropRef, isDropTarget: isEmptyDropTarget } = useDroppable({
    id: emptyColumnDropId(column.id),
    accept: KANBAN_DND_CARD_TYPE,
    disabled: activeKind === 'column',
  });

  const color = resolveColor(column.headerColor);
  const bgAlpha8 = columnColorMix(color, 18);
  const bgAlpha15 = columnColorMix(color, 35);
  const cardsBlocked = activeKind === 'column';

  return (
    <div className="h-full min-h-0 min-w-0">
      <Kanban.Column className="h-full min-h-0 gap-0 pt-2">
        <div
          ref={columnRef}
          className={`shrink-0 ${isColumnDragging ? 'opacity-50' : ''}`}
        >
          <Kanban.ColumnHeader
            className="rounded-t-[calc(var(--radius-2xl)_+_var(--radius-sm))] px-3 py-2.5"
            style={{ backgroundColor: bgAlpha8 }}
          >
            <button
              ref={columnHandleRef}
              type="button"
              aria-label="Переместить колонку"
              disabled={activeKind === 'card'}
              className="text-muted hover:text-foreground mr-1 flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Grip className="size-4" />
            </button>
            <span
              className="flex min-w-0 flex-1 items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1"
              style={{ backgroundColor: bgAlpha15 }}
            >
              <Kanban.ColumnIndicator style={{ backgroundColor: color }} />
              <Kanban.ColumnTitle className="max-w-[130px] overflow-hidden text-ellipsis text-nowrap">
                {column.title}
              </Kanban.ColumnTitle>
            </span>
            <Kanban.ColumnCount style={{ color }}>{columnItems.length}</Kanban.ColumnCount>
            <Kanban.ColumnActions>
              <Tooltip delay={300}>
                <Button
                  isIconOnly
                  aria-label="Добавить задачу"
                  size="sm"
                  variant="primary"
                  className="h-[25px] w-[25px]"
                  onPress={() => setIsAdding((v) => !v)}
                >
                  <Plus />
                </Button>
                <Tooltip.Content>Добавить задачу</Tooltip.Content>
              </Tooltip>
              <Tooltip delay={300}>
                <Button
                  isIconOnly
                  aria-label="Дополнительно"
                  size="sm"
                  variant="primary"
                  className="ml-1 h-[25px] w-[25px]"
                >
                  <Ellipsis />
                </Button>
                <Tooltip.Content>Дополнительно</Tooltip.Content>
              </Tooltip>
            </Kanban.ColumnActions>
          </Kanban.ColumnHeader>
        </div>
        <Kanban.ColumnBody
          className="!min-h-0 rounded-t-none"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <div
            className={`min-h-0 flex-1 overflow-y-auto ${cardsBlocked ? 'pointer-events-none' : ''}`}
          >
            {isAdding && (
              <div className="px-2">
                <AddCardForm columnId={column.id} onClose={() => setIsAdding(false)} />
              </div>
            )}
            <div
              ref={emptyDropRef}
              className={`flex min-h-[4rem] flex-col gap-2 px-2 pb-2 pt-0 ${isEmptyDropTarget ? 'bg-accent/5 ring-accent rounded-lg ring-2' : ''}`}
            >
              {columnItems.length === 0 ? (
                <span className="text-muted w-full py-6 text-center text-sm">
                  {isEmptyDropTarget ? 'Отпустите задачу здесь' : 'Нет задач'}
                </span>
              ) : (
                columnItems.map((task, index) => (
                  <DndKanbanCard
                    key={task.id}
                    columnId={column.id}
                    index={index}
                    task={task}
                  />
                ))
              )}
            </div>
          </div>
        </Kanban.ColumnBody>
      </Kanban.Column>
    </div>
  );
}

