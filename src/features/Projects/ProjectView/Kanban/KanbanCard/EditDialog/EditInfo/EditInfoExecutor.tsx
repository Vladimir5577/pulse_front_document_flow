'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { Avatar } from '@heroui/react';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { OpenStickerUserAssignee } from '../../../KanbanSticker/KanbanStickerMenuUserAssign';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoExecutor({
  onOpenStickerUserAssignee,
}: {
  onOpenStickerUserAssignee?: OpenStickerUserAssignee;
}) {
  const card = useAppSelector((state) => state.projects.cardView.data);
  const assignee = card?.assignees[0] ?? null;

  return (
    <div>
      <InfoFieldLabel>Исполнитель</InfoFieldLabel>
      <InfoFieldRow isSaving={false}>
        <div className="select select--secondary select--full-width w-full">
          <button
            type="button"
            aria-label="Исполнитель"
            aria-haspopup="listbox"
            className="select__trigger select__trigger--full-width w-full"
            onClick={(e) => {
              if (card && onOpenStickerUserAssignee) {
                onOpenStickerUserAssignee(
                  {
                    id: card.id,
                    selectedUserId: assignee?.id != null ? String(assignee.id) : null,
                  },
                  e.currentTarget,
                );
              }
            }}
          >
            <span
              className={cn(
                'select__value flex min-w-0 items-center gap-2',
                !assignee && 'text-field-placeholder',
              )}
            >
              {assignee ? (
                <span className="truncate">{assignee.name}</span>
              ) : (
                'Не назначен'
              )}
            </span>
            <span aria-hidden className="select__indicator">
              <ChevronDown className="size-4" />
            </span>
          </button>
        </div>
      </InfoFieldRow>
    </div>
  );
}
