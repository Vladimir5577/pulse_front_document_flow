'use client';

import { useSortable } from '@dnd-kit/react/sortable';
import { Plus } from '@gravity-ui/icons';
import { ButtonIcon } from '@/components/ButtonIcon';
import { Kanban } from '@/components/Kanban';
import { useTheme } from 'next-themes';
import { memo, useMemo, useState } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { isDarkAppTheme, normalizeAppTheme } from '@/lib/theme';
import { useAppSelector } from '@/redux/hooks';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import type { OpenCardMenu } from '../KanbanCard/KanbanCardMenu';
import type { OpenStickerMenu } from '../KanbanSticker/KanbanStickerMenu';
import type { OpenStickerDueDate } from '../KanbanSticker/KanbanStickerMenuDueDate';
import type { OpenStickerLabels } from '../KanbanSticker/KanbanStickerMenuLabels';
import type { OpenStickerPriority } from '../KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from '../KanbanSticker/KanbanStickerMenuUserAssign';
import { KanbanCard } from '../KanbanCard';
import {
  KANBAN_COLUMN_BORDER_WIDTH_PX,
  resolveColumnAccentSurfacePair,
} from '../../../utils/columnColor';
import { AddCardForm } from './AddCardForm';
import { ColumnEmptyState } from './ColumnEmptyState';
import { ColumnMenu } from './ColumnMenu';
import { ColumnMoveButtons } from './ColumnMoveButtons';

export type { KanbanItem };

export const KanbanColumn = memo(function KanbanColumn({
  column,
  cards,
  columnIndex,
  canMoveLeft,
  canMoveRight,
  onMoveColumn,
  onOpenCardMenu,
  onOpenStickerMenu,
  onOpenStickerUserAssignee,
  onOpenStickerDueDate,
  onOpenStickerPriority,
  onOpenStickerLabels,
  openLabelsCardId,
}: {
  column: BoardColumn;
  cards: KanbanItem[];
  columnIndex: number;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveColumn: (columnId: number, direction: 'left' | 'right') => void;
  onOpenCardMenu: OpenCardMenu;
  onOpenStickerMenu: OpenStickerMenu;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
  onOpenStickerDueDate: OpenStickerDueDate;
  onOpenStickerPriority: OpenStickerPriority;
  onOpenStickerLabels: OpenStickerLabels;
  openLabelsCardId: number | null;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const isTourAnchorColumn = columnIndex === 0;
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEdit = useMemo(() => isActionAllowed('card_edit', memberRole), [memberRole]);
  const canReorderColumn = useMemo(() => isActionAllowed('column_edit', memberRole), [memberRole]);
  const { ref, handleRef, isDragging } = useSortable({
    id: column.id,
    index: columnIndex,
    type: 'column',
    accept: 'column',
    group: 'kanban-columns',
    disabled: !canReorderColumn,
    transition: { duration: 100 },
  });
  const { resolvedTheme, theme } = useTheme();
  const isDark = isDarkAppTheme(normalizeAppTheme(resolvedTheme ?? theme));
  const { accent, surface } = resolveColumnAccentSurfacePair(column.headerColor, isDark);

  const handleAddCardPress = () => {
    if (!isActionAllowed('card_add', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }
    setIsAdding((v) => !v);
  };

  const columnId = String(column.id);

  return (
    <div
      ref={ref}
      className={cn(
        'group relative h-full min-h-0 w-[300px] shrink-0 pt-2',
        isDragging && 'opacity-50',
      )}
      id={isTourAnchorColumn ? 'tour-kanban-column' : undefined}
    >
      <ColumnMoveButtons
        canMoveLeft={canMoveLeft}
        canMoveRight={canMoveRight}
        onMoveLeft={() => onMoveColumn(column.id, 'left')}
        onMoveRight={() => onMoveColumn(column.id, 'right')}
        handleRef={handleRef}
        canDrag={canReorderColumn}
      />
      <Kanban.Column
        id={columnId}
        className={cn(
          'flex h-full min-h-0 flex-col gap-0 overflow-hidden border-r-0 border-b-0 border-l-0 rounded-t-xl rounded-b-2xl pt-0',
          isDark
            ? 'shadow-[inset_0_0_0_1px_rgb(255_255_255/6%)]'
            : 'shadow-[inset_0_0_0_1px_rgb(16_24_40/6%)]',
        )}
        style={{
          backgroundColor: surface,
          borderTop: `${KANBAN_COLUMN_BORDER_WIDTH_PX}px solid ${accent}`,
        }}
      >
        <Kanban.ColumnHeader className="flex shrink-0 items-center gap-2 !rounded-none !bg-transparent px-3 py-2.5">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span
              title={column.title}
              className="max-w-[135px] cursor-default overflow-hidden text-ellipsis text-nowrap text-sm font-semibold tracking-[0.01em]"
            >
              {column.title}
            </span>
          </span>
          <span className="text-xs font-semibold tabular-nums opacity-85" style={{ color: accent }}>
            {cards.length}
          </span>
          <div className="flex items-center gap-1.5">
            <ColumnMenu column={column} />
            <ButtonIcon
              id={isTourAnchorColumn ? 'tour-kanban-add-card' : undefined}
              label="Добавить задачу"
              size="sm"
              variant="ghost"
              className="size-[25px] min-h-[25px] min-w-[25px] bg-transparent hover:bg-foreground/5"
              onPress={handleAddCardPress}
            >
              <Plus />
            </ButtonIcon>
          </div>
        </Kanban.ColumnHeader>
        <Kanban.ColumnBody className="!min-h-0 flex-1 rounded-t-none rounded-b-2xl !bg-transparent">
          {/* Гаттер резервирует полосу скроллбара всегда; правый паддинг списка
              (2px) добит до левых 10px шириной скроллбара: scrollbar-width:thin
              в Chrome ≈ 8px и перекрывает ::-webkit-scrollbar из scrollbar.css. */}
          <div
            className="app-scrollbar [scrollbar-gutter:stable] [overflow-anchor:none] min-h-0 flex-1 overflow-y-auto"
            id={isTourAnchorColumn ? 'tour-kanban-cards' : undefined}
          >
            {isAdding && (
              <div className="pl-2.5 pr-0.5 pointer-coarse:pr-2.5" id="tour-kanban-add-card-form">
                <AddCardForm columnId={column.id} onClose={() => setIsAdding(false)} />
              </div>
            )}
            <Kanban.CardList
              aria-label={column.title}
              className="pb-2 pt-0 pl-2.5 pr-0.5 pointer-coarse:pr-2.5"
            >
              {cards.length === 0 ? <ColumnEmptyState isDropTarget={false} /> : null}
              {cards.map((task) => (
                <Kanban.Card
                  key={task.id}
                  id={String(task.id)}
                  className="rounded-xl bg-overlay shadow-sm"
                >
                  <KanbanCard
                    task={task}
                    canEdit={canEdit}
                    onOpenCardMenu={onOpenCardMenu}
                    onOpenStickerMenu={onOpenStickerMenu}
                    onOpenStickerUserAssignee={onOpenStickerUserAssignee}
                    onOpenStickerDueDate={onOpenStickerDueDate}
                    onOpenStickerPriority={onOpenStickerPriority}
                    onOpenStickerLabels={onOpenStickerLabels}
                    openLabelsCardId={openLabelsCardId === task.id ? task.id : null}
                  />
                </Kanban.Card>
              ))}
            </Kanban.CardList>
          </div>
        </Kanban.ColumnBody>
      </Kanban.Column>
    </div>
  );
});
