'use client';

import { EllipsisVertical } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';
import type { BoardCard } from '@/types/features/projects';
import type { OpenCardMenu } from './KanbanCardMenu';

interface KanbanCardMenuTriggerProps {
  task: BoardCard;
  onOpenCardMenu: OpenCardMenu;
}

export function KanbanCardMenuTrigger({ task, onOpenCardMenu }: KanbanCardMenuTriggerProps) {
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const pendingTaskMenuId = useAppSelector((state) => state.projects.boardView.pendingTaskMenuId);
  const isPending = pendingTaskMenuId === task.id;

  return (
    <span className="shrink-0" data-kanban-card-menu="" onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label="Параметры задачи"
        title="Параметры задачи"
        className="hover:bg-default inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-opacity duration-150 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={isPending}
        onClick={(e) => {
          e.stopPropagation();
          if (isPending) return;

          const canEditCard = isActionAllowed('card_edit', memberRole);
          const canDeleteCard = isActionAllowed('card_delete', memberRole);
          if (!canEditCard && !canDeleteCard) {
            showRightsDeniedModal(true);
            return;
          }

          const trigger = e.currentTarget.closest('[data-kanban-card-menu]');
          if (trigger instanceof HTMLElement) {
            trigger.setAttribute('data-card-menu-open', '');
          }
          onOpenCardMenu(task, trigger ?? e.currentTarget);
        }}
      >
        {isPending ? <Spinner color="current" size="sm" /> : <EllipsisVertical className="size-4" />}
      </button>
    </span>
  );
}
