'use client';

import { Calendar, Flag, Person } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useMemo } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';
import type { BoardCard } from '@/types/features/projects';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors';

interface KanbanStickerMenuProps {
  task: BoardCard | null;
  onOpenChange: (open: boolean) => void;
  onOpenTaskUserAssignee: (task: BoardCard) => void;
}

export function KanbanStickerMenu({
  task,
  onOpenChange,
  onOpenTaskUserAssignee,
}: KanbanStickerMenuProps) {
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEdit = isActionAllowed('card_edit', memberRole);

  const triggerElement = useMemo(() => {
    if (!task) return null;
    return document.getElementById(`kanban-card-menu-trigger-${task.id}`);
  }, [task]);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  if (!task || !triggerElement) return null;

  const closeMenu = () => {
    document.getElementById(`kanban-card-menu-trigger-${task.id}`)?.removeAttribute('data-sticker-menu-open');
    onOpenChange(false);
  };

  const handleMenuAction = (key: 'executor' | 'due-date' | 'priority') => {
    if (key !== 'executor') return;

    if (!canEdit) {
      showRightsDeniedModal(true);
      closeMenu();
      return;
    }

    closeMenu();
    onOpenTaskUserAssignee(task);
  };

  return (
    <Popover
      isOpen
      onOpenChange={(open) => {
        if (!open) closeMenu();
      }}
    >
      <Popover.Content
        triggerRef={triggerRef}
        className="min-w-44 rounded-xl p-1"
        placement="bottom start"
        data-kanban-card-sticker-popover=""
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <Popover.Dialog aria-label={`Стикеры задачи «${task.title}»`} className="p-0">
          <button type="button" className={optionButtonClassName} onClick={() => handleMenuAction('executor')}>
            <Person className="size-4" />
            Исполнитель
          </button>
          <button type="button" className={optionButtonClassName} onClick={() => handleMenuAction('due-date')}>
            <Calendar className="size-4" />
            Дедлайн
          </button>
          <button type="button" className={optionButtonClassName} onClick={() => handleMenuAction('priority')}>
            <Flag className="size-4" />
            Приоритет
          </button>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
