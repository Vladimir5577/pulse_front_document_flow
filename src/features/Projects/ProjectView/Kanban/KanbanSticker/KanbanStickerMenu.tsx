'use client';

import { Calendar, Flag, ListCheck, Person, Tag } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useMemo } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { boardOpenSubtasksCardIdSet } from '@/redux/projects/projectsSlice';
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

function stopMenuEvent(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function MenuOption({
  onPress,
  children,
}: {
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={optionButtonClassName}
      onPointerDown={stopMenuEvent}
      onClick={(e) => {
        stopMenuEvent(e);
        onPress();
      }}
    >
      {children}
    </button>
  );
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
  const dispatch = useAppDispatch();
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

  const handleMenuAction = (key: 'executor' | 'due-date' | 'priority' | 'labels' | 'subtasks') => {
    if (key === 'subtasks') {
      dispatch(boardOpenSubtasksCardIdSet(task.id));
      closeMenu();
      return;
    }

    if (key === 'executor') {
      if (!canEdit) {
        showRightsDeniedModal(true);
        closeMenu();
        return;
      }

      closeMenu();
      onOpenStickerUserAssignee({
        id: task.id,
        selectedUserId: !!task.assignees[0]?.id ? String(task.assignees[0].id) : null
      }, triggerElement);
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
        className="z-50 min-w-44 rounded-xl p-1"
        placement="top start"
        data-kanban-card-sticker-popover=""
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <Popover.Dialog aria-label={`Стикеры задачи «${task.title}»`} className="p-0">
          <MenuOption onPress={() => handleMenuAction('executor')}>
            <Person className="size-4" />
            Исполнитель
          </MenuOption>
          <MenuOption onPress={() => handleMenuAction('due-date')}>
            <Calendar className="size-4" />
            Срок выполнения
          </MenuOption>
          <MenuOption onPress={() => handleMenuAction('priority')}>
            <Flag className="size-4" />
            Приоритет
          </MenuOption>
          <MenuOption onPress={() => handleMenuAction('labels')}>
            <Tag className="size-4" />
            Метки
          </MenuOption>
          <MenuOption onPress={() => handleMenuAction('subtasks')}>
            <ListCheck className="size-4" />
            Подзадачи
          </MenuOption>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
