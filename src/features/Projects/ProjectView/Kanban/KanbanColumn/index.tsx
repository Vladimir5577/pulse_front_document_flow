'use client';

import { useSortable } from '@dnd-kit/react/sortable';
import { Plus } from '@gravity-ui/icons';
import { ButtonIcon } from '@/components/ButtonIcon';
import type { UseKanbanColumnReturn, UseKanbanReturn } from '@heroui-pro/react';
import { Kanban, useKanbanCardPlaceholder } from '@heroui-pro/react';
import { useTheme } from 'next-themes';
import { useMemo, useState } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { isDarkAppTheme, normalizeAppTheme } from '@/lib/theme';
import { useAppSelector } from '@/redux/hooks';
import { useProjectKanbanColumn } from '../hooks/useProjectKanbanColumn';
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

export function KanbanColumn({
  column,
  sortableIndex,
  kanban,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
  onOpenCardMenu,
  onOpenStickerMenu,
  onOpenStickerUserAssignee,
  onOpenStickerDueDate,
  onOpenStickerPriority,
  onOpenStickerLabels,
  openLabelsCardId,
}: {
  column: BoardColumn;
  sortableIndex: number;
  kanban: UseKanbanReturn<KanbanItem>;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onOpenCardMenu: OpenCardMenu;
  onOpenStickerMenu: OpenStickerMenu;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
  onOpenStickerDueDate: OpenStickerDueDate;
  onOpenStickerPriority: OpenStickerPriority;
  onOpenStickerLabels: OpenStickerLabels;
  openLabelsCardId: number | null;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const isTourAnchorColumn = sortableIndex === 0;
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEdit = useMemo(() => isActionAllowed('card_edit', memberRole), [memberRole]);
  const canReorderColumn = useMemo(() => isActionAllowed('column_edit', memberRole), [memberRole]);
  const { ref, handleRef, isDragging } = useSortable({
    id: column.id,
    index: sortableIndex,
    type: 'column',
    accept: 'column',
    group: 'kanban-columns',
    disabled: !canReorderColumn,
    transition: { duration: 100 },
  });
  const { resolvedTheme, theme } = useTheme();
  const isDark = isDarkAppTheme(normalizeAppTheme(resolvedTheme ?? theme));
  const { accent, surface } = resolveColumnAccentSurfacePair(column.headerColor, isDark);
  const { renderDropIndicator } = useKanbanCardPlaceholder({
    renderIndicator: (target) => <Kanban.DropIndicator className="border-accent" target={target} />,
  });
  const { dragAndDropHooks, items } = useProjectKanbanColumn(kanban, String(column.id), {
    renderDropIndicator,
  });

  const handleAddCardPress = () => {
    if (!isActionAllowed('card_add', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }
    setIsAdding((v) => !v);
  };

  return (
    <div
      ref={ref}
      className={cn(
        'group relative h-full min-h-0 min-w-0 pt-2',
        isDragging && 'opacity-50',
      )}
      id={isTourAnchorColumn ? 'tour-kanban-column' : undefined}
    >
      <ColumnMoveButtons
        canMoveLeft={canMoveLeft}
        canMoveRight={canMoveRight}
        onMoveLeft={onMoveLeft}
        onMoveRight={onMoveRight}
        handleRef={handleRef}
        canDrag={canReorderColumn}
      />
      <Kanban.Column
        className={cn(
          'h-full min-h-0 gap-0 overflow-hidden border-r-0 border-b-0 border-l-0 rounded-t-xl rounded-b-2xl pt-0',
          isDark
            ? 'shadow-[inset_0_0_0_1px_rgb(255_255_255/6%)]'
            : 'shadow-[inset_0_0_0_1px_rgb(16_24_40/6%)]',
        )}
        style={{
          backgroundColor: surface,
          borderTop: `${KANBAN_COLUMN_BORDER_WIDTH_PX}px solid ${accent}`,
        }}
      >
        <Kanban.ColumnHeader className="shrink-0 !rounded-none !bg-transparent px-3 py-2.5">
          <span className="flex min-w-0 flex-1 items-center gap-2 text-[0.9375rem] font-bold tracking-[0.01em]">
            <Kanban.ColumnIndicator className="sr-only" style={{ backgroundColor: accent }} />
            <Kanban.ColumnTitle title={column.title} className="max-w-[135px] cursor-default overflow-hidden text-ellipsis text-nowrap">
              {column.title}
            </Kanban.ColumnTitle>
          </span>
          <Kanban.ColumnCount className="font-semibold opacity-85" style={{ color: accent }}>
            {items.length}
          </Kanban.ColumnCount>
          <Kanban.ColumnActions className="flex items-center gap-1.5 !opacity-100">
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
          </Kanban.ColumnActions>
        </Kanban.ColumnHeader>
        <Kanban.ColumnBody className="!min-h-0 rounded-t-none rounded-b-2xl !bg-transparent">
          <div
            className="app-scrollbar [scrollbar-gutter:stable] min-h-0 flex-1 overflow-y-auto pr-2.5 md:pr-0"
            id={isTourAnchorColumn ? 'tour-kanban-cards' : undefined}
          >
            {isAdding && (
              <div className="pl-2.5" id={isTourAnchorColumn ? 'tour-kanban-add-card-form' : undefined}>
                <AddCardForm columnId={column.id} onClose={() => setIsAdding(false)} />
              </div>
            )}
            <Kanban.CardList
              aria-label={column.title}
              className="pb-2 pt-0 pr-0 pl-2.5 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!sr-only [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!size-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!overflow-hidden [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!p-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!opacity-0 [&[data-empty]]:items-stretch [&[data-empty]]:justify-start [&_[data-slot=kanban-empty]]:w-full [&_[data-slot=kanban-empty]]:p-0"
              dragAndDropHooks={
                dragAndDropHooks as UseKanbanColumnReturn<KanbanItem>['dragAndDropHooks']
              }
              items={items}
              renderEmptyState={({ isDropTarget }) => (
                <ColumnEmptyState isDropTarget={isDropTarget} />
              )}
            >
              {(task) => (
                <Kanban.Card
                  className="[&_[data-slot=kanban-card-content]]:!p-0 shadow-sm"
                  id={String(task.id)}
                  textValue={task.title}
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
                    openLabelsCardId={openLabelsCardId}
                  />
                </Kanban.Card>
              )}
            </Kanban.CardList>
          </div>
        </Kanban.ColumnBody>
      </Kanban.Column>
    </div>
  );
}
