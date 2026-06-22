'use client';

import { Plus } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { ButtonIcon } from '@/components/ButtonIcon';
import type { UseKanbanColumnReturn, UseKanbanReturn } from '@heroui-pro/react';
import { Kanban, useKanbanCardPlaceholder } from '@heroui-pro/react';
import { useEffect, useRef, useState } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';
import { useProjectKanbanColumn } from '../hooks/useProjectKanbanColumn';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { KanbanCard } from '../KanbanCard';
import { columnColorMix, resolveColor } from '../../../utils/columnColor';
import { AddCardForm } from './AddCardForm';
import { ColumnEmptyState } from './ColumnEmptyState';
import { ColumnMenu } from './ColumnMenu';
import { ColumnMoveButtons } from './ColumnMoveButtons';

export type { KanbanItem };

export function KanbanColumn({
  column,
  kanban,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
}: {
  column: BoardColumn;
  kanban: UseKanbanReturn<KanbanItem>;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [isMenuPending, setIsMenuPending] = useState(false);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const addFormRef = useRef<HTMLDivElement>(null);
  const isAddFormEmptyRef = useRef(true);

  useEffect(() => {
    if (!isAdding) return;
    const handlePointerDown = (event: PointerEvent) => {
      const container = addFormRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (!isAddFormEmptyRef.current) return;
      setIsAdding(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [isAdding]);
  const { renderDropIndicator } = useKanbanCardPlaceholder({
    renderIndicator: (target) => <Kanban.DropIndicator className="border-accent" target={target} />,
  });
  const { dragAndDropHooks, items } = useProjectKanbanColumn(kanban, String(column.id), {
    renderDropIndicator,
  });

  const color = resolveColor(column.headerColor);
  const bgAlpha8 = columnColorMix(color, 23);
  const bgAlpha15 = columnColorMix(color, 35);

  const handleAddCardPress = () => {
    if (!isActionAllowed('card_add', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }
    setIsAdding((v) => !v);
  };

  return (
    <div className="group relative h-full min-h-0 min-w-0 pt-5">
      <ColumnMoveButtons
        canMoveLeft={canMoveLeft}
        canMoveRight={canMoveRight}
        onMoveLeft={onMoveLeft}
        onMoveRight={onMoveRight}
      />
      <Kanban.Column className="h-full min-h-0 gap-0 pt-0">
        <Kanban.ColumnHeader
          className="shrink-0 rounded-t-[calc(var(--radius-2xl)_+_var(--radius-sm))] px-3 py-2.5"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <span
            className="flex items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1"
            style={{ backgroundColor: bgAlpha15 }}
          >
            {isMenuPending ? (
              <Kanban.ColumnIndicator className="flex shrink-0 items-center justify-center bg-transparent text-white">
                <Spinner aria-label="Сохранение" className="size-full" color="current" />
              </Kanban.ColumnIndicator>
            ) : (
              <Kanban.ColumnIndicator style={{ backgroundColor: color }} />
            )}
            <Kanban.ColumnTitle className="max-w-[135px] overflow-hidden text-ellipsis text-nowrap">{column.title}</Kanban.ColumnTitle>
          </span>
          <Kanban.ColumnCount style={{ color }}>{items.length}</Kanban.ColumnCount>
          <Kanban.ColumnActions className="flex items-center gap-1.5 !opacity-100">
            <ColumnMenu column={column} onPendingChange={setIsMenuPending} />
            <ButtonIcon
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
        <Kanban.ColumnBody
          className="!min-h-0 rounded-t-none"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin] [scrollbar-color:color-mix(in_oklch,var(--foreground)_25%,transparent)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-foreground/80">
            {isAdding && (
              <div ref={addFormRef} className="px-2">
                <AddCardForm
                  columnId={column.id}
                  onClose={() => setIsAdding(false)}
                  onEmptyChange={(isEmpty) => {
                    isAddFormEmptyRef.current = isEmpty;
                  }}
                />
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
                <ColumnEmptyState isDropTarget={isDropTarget} />
              )}
            >

              {(task) => (
                <Kanban.Card className="[&_[data-slot=kanban-card-content]]:!p-0 shadow-sm" id={String(task.id)} textValue={task.title}>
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
