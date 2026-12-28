'use client';

import { Check } from '@gravity-ui/icons';
import { Popover, Spinner } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from '@/components/Toast';
import { computePosition as computeBoardPosition, findBoardCard } from '@/features/Projects/utils/boardCards';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { notifyCardChanged } from '@/redux/taskView/events';
import { patchBoardCard } from '@/redux/taskView/thunks/cards';
import type { BoardCardDetail } from '@/types/features/projects';
import { columnColorMix, resolveColor } from '@/features/Projects/utils/columnColor';
import { sortByPosition } from '@/features/Projects/utils/fractionalPosition';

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
      {title}
    </span>
  );
}

export function EditStatus({ card, cardId }: EditStatusProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const board = useAppSelector((state) => state.projects.boardView.data);
  const contextColumns = useAppSelector((state) => state.taskView.context.columns);
  // Доска в памяти может быть от другого проекта (/my после канбана) — колонки только с совпавшей доски.
  const liveBoard = card && board?.id === card.boardId ? board : null;
  const columns = useMemo(
    () => (liveBoard?.columns.length ? liveBoard.columns : contextColumns),
    [liveBoard?.columns, contextColumns],
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  const sortedColumns = useMemo(() => sortByPosition(columns), [columns]);

  const columnHeaderColor = useMemo(() => {
    if (!card) return null;
    return columns.find((column) => column.id === card.columnId)?.headerColor ?? null;
  }, [card, columns]);

  const columnTitle = card?.columnTitle;
  const isArchived = card?.isArchived === true;

  const handleOpenChange = (open: boolean) => {
    if (open && !isActionAllowed('card_edit', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }
    setIsOpen(open);
  };

  const handleSelectColumn = useCallback(
    async (targetColumnId: number) => {
      if (cardId == null || !card || card.columnId === targetColumnId || isMoving) return;

      const targetColumn = sortedColumns.find((column) => column.id === targetColumnId);
      if (!targetColumn) return;

      const found = liveBoard ? findBoardCard(liveBoard, cardId) : null;
      const targetKey = String(targetColumnId);
      const columnItems = liveBoard?.cardsByColumnId[targetKey] ?? [];
      const firstItem = columnItems[0];
      const newPosition = computeBoardPosition(undefined, firstItem?.position);
      const nextStatus = targetKey;
      const previous = {
        columnId: card.columnId,
        columnTitle: card.columnTitle,
        status: String(card.columnId),
        position: found?.card.position ?? card.position,
      };

      notifyCardChanged(dispatch, {
        id: cardId,
        columnId: targetColumnId,
        columnTitle: targetColumn.title,
        status: nextStatus,
        position: newPosition,
      });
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
        notifyCardChanged(dispatch, {
          id: cardId,
          ...previous,
        });
        toast.error('Не удалось изменить статус');
      } finally {
        setIsMoving(false);
      }
    },
    [liveBoard, card, cardId, dispatch, isMoving, sortedColumns],
  );

  if (cardId == null || !columnTitle) {
    return null;
  }

  if (isArchived) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[calc(var(--radius)*infinity)]">
        <span className="text-muted text-sm">Колонка:</span>
        <ColumnStatusBadge headerColor={columnHeaderColor ?? ''} title={columnTitle} />
      </span>
    );
  }

  return (
    <Popover isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Popover.Trigger>
        <button
          type="button"
          aria-label="Изменить статус задачи"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[calc(var(--radius)*infinity)] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isMoving}
        >
          <span className="text-muted text-sm">Колонка:</span>
          {isMoving ? (
            <span className="inline-flex w-fit items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1 text-sm">
              <Spinner color="current" size="sm" />
              {columnTitle}
            </span>
          ) : (
            <ColumnStatusBadge headerColor={columnHeaderColor ?? ''} title={columnTitle} />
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
