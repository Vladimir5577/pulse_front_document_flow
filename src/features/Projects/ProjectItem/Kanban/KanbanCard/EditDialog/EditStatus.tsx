'use client';

import { Check } from '@gravity-ui/icons';
import { Popover, Spinner } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { boardCardPatched, boardItemsReplaced } from '@/redux/projects/projectsSlice';
import { patchBoardCard } from '@/redux/projects/projectsThunkCards';
import type { BoardCardDetail } from '@/types/features/projects';
import { computePosition, sortByPosition } from '../../utils/fractionalPosition';
import { columnColorMix, resolveColor } from '../../utils/columnColor';
import { canEditKanbanCard } from './Comments/chatUtils';

interface EditStatusProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

function ColumnStatusBadge({
  title,
  headerColor,
  className,
}: {
  title: string;
  headerColor: string;
  className?: string;
}) {
  const color = resolveColor(headerColor);

  return (
    <span
      className={`inline-flex w-fit items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1 text-sm ${className ?? ''}`}
      style={{ backgroundColor: columnColorMix(color, 35) }}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      {title}
    </span>
  );
}

export function EditStatus({ card, cardId }: EditStatusProps) {
  const dispatch = useAppDispatch();
  const project = useAppSelector((state) => state.projects.view.data);
  const columns = useAppSelector((state) => state.projects.boardView.data?.columns ?? []);
  const boardItems = useAppSelector((state) => state.projects.boardView.data?.items ?? []);

  const [isOpen, setIsOpen] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  const sortedColumns = useMemo(() => sortByPosition(columns), [columns]);

  const columnHeaderColor = useMemo(() => {
    if (!card) return null;
    return columns.find((column) => column.id === card.columnId)?.headerColor ?? null;
  }, [card, columns]);

  const columnTitle = card?.columnTitle;

  const canEdit = canEditKanbanCard(
    project?.memberRole,
    project?.isOwner ?? false,
    project?.isProjectAdmin ?? false,
  );

  const handleSelectColumn = useCallback(
    async (targetColumnId: number) => {
      if (cardId == null || !card || card.columnId === targetColumnId || isMoving) return;

      const targetColumn = sortedColumns.find((column) => column.id === targetColumnId);
      if (!targetColumn) return;

      const columnItems = sortByPosition(
        boardItems.filter((item) => Number(item.status) === targetColumnId && item.id !== cardId),
      );
      const firstItem = columnItems[0];
      const newPosition = computePosition(undefined, firstItem?.position);
      const previousItems = boardItems;
      const nextStatus = String(targetColumnId);

      const movedItem = boardItems.find((item) => item.id === cardId);
      if (!movedItem) return;

      const patchedItem = { ...movedItem, status: nextStatus, position: newPosition };
      const withoutMoved = boardItems.filter((item) => item.id !== cardId);
      const insertIdx = firstItem
        ? withoutMoved.findIndex((item) => item.id === firstItem.id)
        : -1;
      const updatedItems =
        insertIdx === -1
          ? [...withoutMoved, patchedItem]
          : [
              ...withoutMoved.slice(0, insertIdx),
              patchedItem,
              ...withoutMoved.slice(insertIdx),
            ];

      dispatch(boardItemsReplaced(updatedItems));
      dispatch(
        boardCardPatched({
          card: {
            id: cardId,
            columnId: targetColumnId,
            columnTitle: targetColumn.title,
            status: nextStatus,
            position: newPosition,
          },
        }),
      );
      setIsOpen(false);
      setIsMoving(true);

      try {
        await dispatch(
          patchBoardCard(cardId, {
            position: newPosition,
            columnId: targetColumnId,
            prevUpdatedAt: card.updatedAt,
          }),
        );
      } catch {
        dispatch(boardItemsReplaced(previousItems));
        dispatch(
          boardCardPatched({
            card: {
              id: cardId,
              columnId: card.columnId,
              columnTitle: card.columnTitle,
              status: String(card.columnId),
              position: card.position,
            },
          }),
        );
        toast.error('Не удалось изменить статус');
      } finally {
        setIsMoving(false);
      }
    },
    [boardItems, card, cardId, dispatch, isMoving, sortedColumns],
  );

  if (cardId == null || !columnTitle || !columnHeaderColor) {
    return null;
  }

  if (!canEdit) {
    return <ColumnStatusBadge headerColor={columnHeaderColor} title={columnTitle} />;
  }

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger>
        <button
          type="button"
          aria-label="Изменить статус задачи"
          className="inline-flex cursor-pointer rounded-[calc(var(--radius)*infinity)] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isMoving}
        >
          {isMoving ? (
            <span className="inline-flex w-fit items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1 text-sm">
              <Spinner color="current" size="sm" />
              {columnTitle}
            </span>
          ) : (
            <ColumnStatusBadge headerColor={columnHeaderColor} title={columnTitle} />
          )}
        </button>
      </Popover.Trigger>
      <Popover.Content className="min-w-[220px] rounded-xl p-1" placement="bottom start">
        <Popover.Dialog className="p-0">
          {sortedColumns.map((column) => {
            const isActive = card?.columnId === column.id;
            return (
              <button
                key={column.id}
                type="button"
                disabled={isMoving}
                className={optionButtonClassName}
                onClick={() => void handleSelectColumn(column.id)}
              >
                <ColumnStatusBadge headerColor={column.headerColor} title={column.title} />
                {isActive ? <Check className="text-accent ms-auto size-3.5 shrink-0" /> : null}
              </button>
            );
          })}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
