'use client';

import { Calendar, Flag, Person, Tag } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useMemo } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';
import type { BoardCard } from '@/types/features/projects';
import type { OpenStickerDueDate } from './KanbanStickerMenuDueDate';
import type { OpenStickerLabels } from './KanbanStickerMenuLabels';
import type { OpenStickerPriority } from './KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from './KanbanStickerMenuUserAssign';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors';

export type OpenStickerMenu = (task: BoardCard, triggerElement: Element) => void;

interface KanbanStickerMenuProps {
  task: BoardCard | null;
  triggerElement: Element | null;
  onOpenChange: (open: boolean) => void;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
  onOpenStickerDueDate: OpenStickerDueDate;
  onOpenStickerPriority: OpenStickerPriority;
  onOpenStickerLabels: OpenStickerLabels;
}

function clearStickerMenuOpen(triggerElement: Element | null) {
  if (triggerElement instanceof HTMLElement) {
    triggerElement.removeAttribute('data-sticker-menu-open');
  }
}

export function KanbanStickerMenu({
  task,
  triggerElement,
  onOpenChange,
  onOpenStickerUserAssignee,
  onOpenStickerDueDate,
  onOpenStickerPriority,
  onOpenStickerLabels,
}: KanbanStickerMenuProps) {
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEdit = isActionAllowed('card_edit', memberRole);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  if (!task || !triggerElement) return null;

  const closeMenu = () => {
    clearStickerMenuOpen(triggerElement);
    onOpenChange(false);
  };

  const handleMenuAction = (key: 'executor' | 'due-date' | 'priority' | 'labels') => {
    if (key === 'executor') {
      if (!canEdit) {
        showRightsDeniedModal(true);
        closeMenu();
        return;
      }

      closeMenu();
      onOpenStickerUserAssignee({ id: task.id }, triggerElement);
      return;
    }

    if (key === 'due-date') {
      if (!canEdit) {
        showRightsDeniedModal(true);
        closeMenu();
        return;
      }

      closeMenu();
      onOpenStickerDueDate({ id: task.id, title: task.title }, triggerElement);
      return;
    }

    if (key === 'priority') {
      if (!canEdit) {
        showRightsDeniedModal(true);
        closeMenu();
        return;
      }

      closeMenu();
      onOpenStickerPriority({ id: task.id, title: task.title }, triggerElement);
      return;
    }

    if (key === 'labels') {
      if (!canEdit) {
        showRightsDeniedModal(true);
        closeMenu();
        return;
      }

      closeMenu();
      onOpenStickerLabels({ id: task.id, title: task.title }, triggerElement);
    }
  };

  return (
    <Popover
      isOpen
      onOpenChange={(open) => {
        if (!open) closeMenu();
      }}
    >
      <Popover.Trigger aria-hidden className="pointer-events-none sr-only" tabIndex={-1}>
        <span />
      </Popover.Trigger>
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
            Срок выполнения
          </button>
          <button type="button" className={optionButtonClassName} onClick={() => handleMenuAction('priority')}>
            <Flag className="size-4" />
            Приоритет
          </button>
          <button type="button" className={optionButtonClassName} onClick={() => handleMenuAction('labels')}>
            <Tag className="size-4" />
            Метки
          </button>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
