'use client';

import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react';
import { Feedback } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Kanban } from '@/components/Kanban';
import { toast } from '@/components/Toast';
import { computePosition } from '@/features/Projects/utils/boardCards';
import { commitColumnReorder } from '@/features/Projects/utils/commitColumnReorder';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { sortByPosition } from '@/features/Projects/utils/fractionalPosition';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { getCardMoveSeq } from '@/redux/projects/cardActionGuard';
import { boardCardsByColumnReplaced, boardColumnsReplaced } from '@/redux/projects/slices';
import { patchBoardColumn } from '@/redux/projects/thunks/columns';
import { patchBoardCard } from '@/redux/taskView/thunks/cards';
import { selectCardsByColumnId } from '@/redux/projects/selectors/projectsSelector';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import type { OpenCardMenu } from './KanbanCard/KanbanCardMenu';
import type { OpenStickerMenu } from './KanbanSticker/KanbanStickerMenu';
import type { OpenStickerDueDate } from './KanbanSticker/KanbanStickerMenuDueDate';
import type { OpenStickerLabels } from './KanbanSticker/KanbanStickerMenuLabels';
import type { OpenStickerPriority } from './KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from './KanbanSticker/KanbanStickerMenuUserAssign';
import { AddColumnButton } from './AddColumnButton';
import { KanbanColumn } from './KanbanColumn';
import { useKanbanBoardRealtime } from './hooks/useKanbanBoardRealtime';

function mergeVisibleReorder(
  full: Record<string, KanbanItem[]>,
  visibleNext: Record<string, KanbanItem[]>,
  columnIds: string[],
): Record<string, KanbanItem[]> {
  const visibleIds = new Set<number>();
  for (const cards of Object.values(visibleNext)) {
    for (const card of cards) visibleIds.add(card.id);
  }

  const merged: Record<string, KanbanItem[]> = {};
  for (const columnId of columnIds) {
    const hidden = (full[columnId] ?? []).filter((card) => !visibleIds.has(card.id));
    const visible = visibleNext[columnId] ?? [];
    // Порядок visible — из DOM, его не пересортировываем по position.
    if (hidden.length === 0) {
      const prev = full[columnId] ?? [];
      merged[columnId] =
        prev.length === visible.length && prev.every((card, index) => card === visible[index])
          ? prev
          : visible;
      continue;
    }

    const result = [...visible];
    for (const card of sortByPosition(hidden)) {
      const insertAt = result.findIndex((item) => item.position > card.position);
      if (insertAt === -1) result.push(card);
      else result.splice(insertAt, 0, card);
    }
    merged[columnId] = result;
  }
  return merged;
}

export function KanbanBoard({
  projectId,
  boardId,
  columns,
  cardsByColumnId,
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
  /** Уже отфильтрованные для отображения/DnD карточки. */
  cardsByColumnId: Record<string, KanbanItem[]>;
  onOpenCardMenu: OpenCardMenu;
  onOpenStickerMenu: OpenStickerMenu;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
  onOpenStickerDueDate: OpenStickerDueDate;
  onOpenStickerPriority: OpenStickerPriority;
  onOpenStickerLabels: OpenStickerLabels;
  openLabelsCardId: number | null;
}) {
  const dispatch = useAppDispatch();
  const fullCardsByColumnId = useAppSelector(selectCardsByColumnId);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canDragCards = isActionAllowed('card_edit', memberRole);
  const sortedColumns = useMemo(() => sortByPosition(columns), [columns]);
  const columnIds = useMemo(
    () => sortedColumns.map((column) => String(column.id)),
    [sortedColumns],
  );

  const fullCardsByColumnIdRef = useRef(fullCardsByColumnId);
  const columnIdsRef = useRef(columnIds);

  useEffect(() => {
    fullCardsByColumnIdRef.current = fullCardsByColumnId;
    columnIdsRef.current = columnIds;
  });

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

  const handleCardsReorder = useCallback(
    (visibleNext: Record<string, KanbanItem[]>, movedCardId: string) => {
      const fullCardsByColumnId = fullCardsByColumnIdRef.current;
      const columnIds = columnIdsRef.current;

      let moved: { card: KanbanItem; columnKey: string; index: number } | null = null;
      for (const columnKey of columnIds) {
        const nextCards = visibleNext[columnKey] ?? [];
        const index = nextCards.findIndex((card) => String(card.id) === movedCardId);
        if (index === -1) continue;
        moved = { card: nextCards[index], columnKey, index };
        break;
      }

      const visibleWithStatus: Record<string, KanbanItem[]> = {};
      for (const [columnKey, cards] of Object.entries(visibleNext)) {
        visibleWithStatus[columnKey] = cards.map((card) =>
          card.status === columnKey ? card : { ...card, status: columnKey },
        );
      }

      if (!moved) {
        dispatch(
          boardCardsByColumnReplaced(
            mergeVisibleReorder(fullCardsByColumnId, visibleWithStatus, columnIds),
          ),
        );
        return;
      }

      const columnCards = visibleWithStatus[moved.columnKey] ?? [];
      // Соседи по видимым карточкам, сужённые по ПОЛНОЙ колонке (FE-44): при
      // фильтре «Мои задачи» между видимыми соседями могут стоять скрытые
      // карточки, и позиция между видимыми попадала на занятое место.
      const prevVisible = moved.index > 0 ? columnCards[moved.index - 1]?.position : undefined;
      const nextVisible =
        moved.index < columnCards.length - 1 ? columnCards[moved.index + 1]?.position : undefined;
      // Скрытая карточка строго между видимыми соседями — реальный сосед снизу:
      // вставляем сразу после верхнего видимого, то есть перед первой скрытой.
      let nextFull = nextVisible;
      for (const card of fullCardsByColumnId[moved.columnKey] ?? []) {
        if (card.id === moved.card.id) continue;
        if (prevVisible !== undefined && card.position <= prevVisible) continue;
        if (nextVisible !== undefined && card.position >= nextVisible) continue;
        if (nextFull === undefined || card.position < nextFull) {
          nextFull = card.position;
        }
      }
      const newPosition = computePosition(prevVisible, nextFull);
      visibleWithStatus[moved.columnKey] = columnCards.map((card) =>
        card.id === moved!.card.id
          ? { ...card, status: moved!.columnKey, position: newPosition }
          : card,
      );

      dispatch(
        boardCardsByColumnReplaced(
          mergeVisibleReorder(fullCardsByColumnId, visibleWithStatus, columnIds),
        ),
      );
      const movePromise = dispatch(
        patchBoardCard(moved.card.id, {
          position: newPosition,
          columnId: Number(moved.columnKey),
        }),
      );
      // Синхронная часть thunk уже зарегистрировала move — запоминаем его номер,
      // чтобы не откатывать состояние, если пользователь успел сделать новый drag.
      const moveSeq = getCardMoveSeq(moved.card.id);
      movePromise.catch(() => {
        if (getCardMoveSeq(moved.card.id) === moveSeq) {
          dispatch(boardCardsByColumnReplaced(fullCardsByColumnId));
        }
        toast.error('Не удалось переместить задачу');
      });
    },
    [dispatch],
  );

  return (
    <div className="flex h-full w-max min-w-full items-start gap-4" id="tour-kanban-columns">
      <Kanban
        id="kanban-container"
        cardsByColumnId={cardsByColumnId}
        columnIds={columnIds}
        isDragDisabled={!canDragCards}
        onCardsReorder={handleCardsReorder}
        className="flex h-full min-h-0 items-stretch gap-4"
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
              cards={cardsByColumnId[String(col.id)] ?? []}
              columnIndex={index}
              canMoveLeft={index > 0}
              canMoveRight={index < sortedColumns.length - 1}
              onMoveColumn={handleMoveColumn}
              onOpenCardMenu={onOpenCardMenu}
              onOpenStickerMenu={onOpenStickerMenu}
              onOpenStickerUserAssignee={onOpenStickerUserAssignee}
              onOpenStickerDueDate={onOpenStickerDueDate}
              onOpenStickerPriority={onOpenStickerPriority}
              onOpenStickerLabels={onOpenStickerLabels}
              openLabelsCardId={
                openLabelsCardId != null &&
                (cardsByColumnId[String(col.id)] ?? []).some((card) => card.id === openLabelsCardId)
                  ? openLabelsCardId
                  : null
              }
            />
          ))}
        </DragDropProvider>
      </Kanban>
      <AddColumnButton boardId={boardId} projectId={projectId} />
    </div>
  );
}
