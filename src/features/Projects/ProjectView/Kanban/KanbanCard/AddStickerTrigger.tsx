'use client';

import { Plus } from '@gravity-ui/icons';
import type { BoardCard } from '@/types/features/projects';
import { cn } from '@/lib/utils';
import type { OpenStickerMenu } from '../KanbanSticker/KanbanStickerMenu';

interface AddStickerTriggerProps {
  task: BoardCard;
  showStickerLabel: boolean;
  onOpenStickerMenu: OpenStickerMenu;
}

export function AddStickerTrigger({ task, showStickerLabel, onOpenStickerMenu }: AddStickerTriggerProps) {
  return (
    <span
      className="relative shrink-0 md:opacity-0 group-hover/card:opacity-100 data-sticker-menu-open:opacity-100"
      data-kanban-card-sticker=""
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        title="Добавить стикер"
        aria-label="Добавить стикер"
        className={cn(
          'cursor-pointer text-muted border-separator bg-default/25 inline-flex h-6 shrink-0 items-center rounded-full border border-dashed text-xs font-medium',
          showStickerLabel ? 'gap-1 px-2' : 'size-6 justify-center p-0',
        )}
        onClick={(e) => {
          e.stopPropagation();
          const trigger = e.currentTarget.closest('[data-kanban-card-sticker]');
          if (trigger instanceof HTMLElement) {
            trigger.setAttribute('data-sticker-menu-open', '');
          }
          onOpenStickerMenu(task, trigger ?? e.currentTarget);
        }}
      >
        <Plus className="size-3" />
        {showStickerLabel ? 'Стикер' : null}
      </button>
    </span>
  );
}
