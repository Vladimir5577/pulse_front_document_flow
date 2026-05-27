'use client';

import { Ellipsis, Plus } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';
import type { UseKanbanColumnReturn, UseKanbanReturn } from '@heroui-pro/react';
import { Kanban, useKanbanCardPlaceholder } from '@heroui-pro/react';
import { useState } from 'react';
import { useProjectKanbanColumn } from '@/features/Projects/ProjectItem/Kanban/hooks/useProjectKanbanColumn';
import { KanbanCard } from '@/features/Projects/ProjectItem/Kanban/KanbanCard';
import { AddCardForm } from '@/features/Projects/ProjectItem/Kanban/KanbanColumn/AddCardForm';
import {
  columnColorMix,
  resolveColor,
} from '@/features/Projects/ProjectItem/Kanban/utils/columnColor';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { useColumnReorderByButtons } from '../hooks/useColumnReorderByButtons';
import { ColumnOrderButtons } from './ColumnOrderButtons';

function EmptyColumnState({ isDropTarget }: { isDropTarget: boolean }) {
  if (isDropTarget) {
    return (
      <div
        className="border-accent kanban__drop-indicator box-border min-h-[var(--kanban-drop-height,2.5rem)] w-full min-w-0 shrink-0"
        data-drop-target
      />
    );
  }

  return <span className="text-muted w-full py-6 text-center text-sm">Нет задач</span>;
}

export function KanbanColumn({
  boardId,
  column,
  columnIndex,
  columnsCount,
  kanban,
  projectId,
  sortedColumns,
}: {
  boardId: number;
  column: BoardColumn;
  columnIndex: number;
  columnsCount: number;
  kanban: UseKanbanReturn<KanbanItem>;
  projectId: number;
  sortedColumns: BoardColumn[];
}) {
  const [isAdding, setIsAdding] = useState(false);
  const { renderDropIndicator } = useKanbanCardPlaceholder({
    renderIndicator: (target) => (
      <Kanban.DropIndicator className="border-accent" target={target} />
    ),
  });
  const { dragAndDropHooks, items } = useProjectKanbanColumn(kanban, String(column.id), {
    renderDropIndicator,
  });

  const { canMoveLeft, canMoveRight, moveColumn, movingColumnId } = useColumnReorderByButtons(
    sortedColumns,
    projectId,
    boardId,
  );

  const color = resolveColor(column.headerColor);
  const bgAlpha8 = columnColorMix(color, 18);
  const bgAlpha15 = columnColorMix(color, 35);
  const isMoving = movingColumnId === column.id;

  return (
    <div className="h-full min-h-0 min-w-0">
      <Kanban.Column className="h-full min-h-0 gap-0 pt-2">
        <Kanban.ColumnHeader
          className="shrink-0 rounded-t-[calc(var(--radius-2xl)_+_var(--radius-sm))] px-3 py-2.5"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <ColumnOrderButtons
            canMoveLeft={canMoveLeft(column.id)}
            canMoveRight={canMoveRight(column.id)}
            isMoving={isMoving}
            onMove={(direction) => void moveColumn(column.id, direction)}
          />
          <span
            className="flex min-w-0 flex-1 items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1"
            style={{ backgroundColor: bgAlpha15 }}
          >
            <Kanban.ColumnIndicator style={{ backgroundColor: color }} />
            <Kanban.ColumnTitle className="max-w-[130px] overflow-hidden text-ellipsis text-nowrap">
              {column.title}
            </Kanban.ColumnTitle>
          </span>
          <span className="text-muted shrink-0 text-xs tabular-nums" title="Позиция колонки">
            {columnIndex + 1}/{columnsCount}
          </span>
          <Kanban.ColumnCount style={{ color }}>{items.length}</Kanban.ColumnCount>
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
        <Kanban.ColumnBody
          className="!min-h-0 rounded-t-none"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isAdding && (
              <div className="px-2">
                <AddCardForm columnId={column.id} onClose={() => setIsAdding(false)} />
              </div>
            )}
            <Kanban.CardList
              aria-label={column.title}
              className="pb-2 pt-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!sr-only [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!size-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!overflow-hidden [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!p-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!opacity-0 [&[data-empty]]:items-stretch [&[data-empty]]:justify-start [&_[data-slot=kanban-empty]]:w-full [&_[data-slot=kanban-empty]]:p-0"
              dragAndDropHooks={
                dragAndDropHooks as UseKanbanColumnReturn<KanbanItem>['dragAndDropHooks']
              }
              items={items}
              renderEmptyState={({ isDropTarget }) => (
                <EmptyColumnState isDropTarget={isDropTarget} />
              )}
            >
              {(task) => (
                <Kanban.Card
                  className="[&_[data-slot=kanban-card-content]]:!p-0"
                  id={String(task.id)}
                  textValue={task.title}
                >
                  <KanbanCard task={task} />
                </Kanban.Card>
              )}
            </Kanban.CardList>
          </div>
        </Kanban.ColumnBody>
      </Kanban.Column>
    </div>
  );
}
