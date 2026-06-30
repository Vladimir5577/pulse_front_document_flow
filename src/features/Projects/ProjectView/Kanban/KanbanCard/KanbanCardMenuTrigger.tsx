'use client';

import { EllipsisVertical } from '@gravity-ui/icons';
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

  return (
    <span className="shrink-0" data-kanban-card-menu="" onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label="Параметры задачи"
        title="Параметры задачи"
        className="hover:bg-default inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-opacity duration-150"
        onClick={(e) => {
          e.stopPropagation();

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
        <EllipsisVertical className="size-4" />
      </button>
    </span>
  );
}
