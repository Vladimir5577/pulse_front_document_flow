'use client';

import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react';
import { Feedback } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { useCallback, useMemo } from 'react';
import { Kanban, useKanban } from '@heroui-pro/react';
import type { BoardCard, BoardColumn, KanbanItem } from '@/types/features/projects';
import type { OpenCardMenu } from './KanbanCard/KanbanCardMenu';
import type { OpenStickerMenu } from './KanbanSticker/KanbanStickerMenu';
import type { OpenStickerDueDate } from './KanbanSticker/KanbanStickerMenuDueDate';
import type { OpenStickerLabels } from './KanbanSticker/KanbanStickerMenuLabels';
import type { OpenStickerPriority } from './KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from './KanbanSticker/KanbanStickerMenuUserAssign';
import { useAppDispatch } from '@/redux/hooks';
import { boardColumnsReplaced } from '@/redux/projects/projectsSlice';
import { patchBoardColumn } from '@/redux/projects/projectsThunkColumns';
import { AddColumnButton } from './AddColumnButton';
import { KanbanColumn } from './KanbanColumn';
import { useSyncKanbanFromRedux } from './hooks/useSyncKanbanFromRedux';
import { useKanbanBoardRealtime } from './hooks/useKanbanBoardRealtime';
import { commitColumnReorder } from '@/features/Projects/utils/commitColumnReorder';
import { sortByPosition } from '@/features/Projects/utils/fractionalPosition';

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
        `${i.id}:${i.status}:${i.position}:${i.title}:${i.description ?? ''}:${i.borderColor ?? ''}:${i.priority ?? ''}:${i.dueDate ?? ''}:${i.completedAt ?? ''}:${i.commentsCount}:${i.checklistDone}/${i.checklistTotal}:${i.updatedAt ?? ''}:${assigneesKey(i.assignees)}:${labelsKey(i.labels)}`,
    )
    .join('|');
}

export function KanbanBoard({
  projectId,
  boardId,
  columns,
  items,
  onOpenCardMenu,
  onOpenStickerMenu,
  onOpenStickerUserAssignee,
  onOpenStickerDueDate,
  onOpenStickerPriority,
  onOpenStickerLabels,
  openLabelsCardId,
}: {
  projectId: number;
  boardId: number;
  columns: BoardColumn[];
  items: KanbanItem[];
  onOpenCardMenu: OpenCardMenu;
  onOpenStickerMenu: OpenStickerMenu;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
  onOpenStickerDueDate: OpenStickerDueDate;
  onOpenStickerPriority: OpenStickerPriority;
  onOpenStickerLabels: OpenStickerLabels;
  openLabelsCardId: number | null;
}) {
  const dispatch = useAppDispatch();
  const sortedColumns = useMemo(() => sortByPosition(columns), [columns]);
  const itemsSignature = useMemo(() => buildItemsSignature(items), [items]);

  const kanban = useKanban<KanbanItem>({
    getColumn: (item) => item.status,
    getKey: getItemKey,
    initialItems: items,
    setColumn: (item, column) => ({ ...item, status: column }),
  });

  useSyncKanbanFromRedux(kanban.list, items, itemsSignature);
  useKanbanBoardRealtime(boardId);

  const reorderColumnToIndex = useCallback(
    (columnId: number, newIndex: number) => {
      const result = commitColumnReorder(sortedColumns, columnId, newIndex);
      if (!result) return;

      const previousColumns = sortedColumns;
      dispatch(boardColumnsReplaced(result.columns));
      void dispatch(
        patchBoardColumn(columnId, {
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

  const handleMoveColumn = useCallback(
    (columnId: number, direction: 'left' | 'right') => {
      const index = sortedColumns.findIndex((col) => col.id === columnId);
      if (index === -1) return;

      const newIndex = direction === 'left' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= sortedColumns.length) return;

      reorderColumnToIndex(columnId, newIndex);
    },
    [reorderColumnToIndex, sortedColumns],
  );

  const handleColumnDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled) {
        return;
      }

      const { source } = event.operation;
      if (!source || !isSortable(source)) {
        return;
      }

      const columnId = Number(source.id);
      const newIndex = source.index;
      const oldIndex = source.initialIndex;

      if (Number.isNaN(columnId) || newIndex === oldIndex) {
        return;
      }

      reorderColumnToIndex(columnId, newIndex);
    },
    [reorderColumnToIndex],
  );

  return (
    <div className="flex h-full w-max min-w-full items-start gap-4" id="tour-kanban-columns">
      <Kanban
        hideScrollBar
        isEnabled={false}
        className="h-full min-h-0 items-stretch !overflow-x-visible overflow-visible ![grid-auto-columns:minmax(300px,300px)] [grid-auto-rows:1fr]"
      >
        <DragDropProvider
          plugins={(defaults) =>
            defaults.map((plugin) =>
              plugin === Feedback
                ? Feedback.configure({
                  dropAnimation: { duration: 30 },
                  keyboardTransition: { duration: 30 },
                }) : plugin,
            )
          }
          onDragEnd={handleColumnDragEnd}
        >
          {sortedColumns.map((col, index) => (
            <KanbanColumn
              key={col.id}
              column={col}
              sortableIndex={index}
              kanban={kanban}
              canMoveLeft={index > 0}
              canMoveRight={index < sortedColumns.length - 1}
              onMoveLeft={() => handleMoveColumn(col.id, 'left')}
              onMoveRight={() => handleMoveColumn(col.id, 'right')}
              onOpenCardMenu={onOpenCardMenu}
              onOpenStickerMenu={onOpenStickerMenu}
              onOpenStickerUserAssignee={onOpenStickerUserAssignee}
              onOpenStickerDueDate={onOpenStickerDueDate}
              onOpenStickerPriority={onOpenStickerPriority}
              onOpenStickerLabels={onOpenStickerLabels}
              openLabelsCardId={openLabelsCardId}
            />
          ))}
        </DragDropProvider>
      </Kanban>
      <AddColumnButton boardId={boardId} projectId={projectId} />
    </div>
  );
}
