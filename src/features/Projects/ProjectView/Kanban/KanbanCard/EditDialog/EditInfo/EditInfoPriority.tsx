'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { i18n } from '@/localization';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { OpenStickerPriority } from '../../../KanbanSticker/KanbanStickerMenuPriority';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoPriority({
  onOpenStickerPriority,
}: {
  onOpenStickerPriority?: OpenStickerPriority;
}) {
  const card = useAppSelector((state) => state.projects.cardView.data);

  return (
    <div>
      <InfoFieldLabel>Приоритет</InfoFieldLabel>
      <InfoFieldRow isSaving={false}>
        <div className="select select--secondary select--full-width w-full">
          <button
            type="button"
            aria-label="Приоритет"
            aria-haspopup="listbox"
            className="select__trigger select__trigger--full-width w-full"
            onClick={(e) => {
              if (card && onOpenStickerPriority) {
                onOpenStickerPriority({ id: card.id, title: card.title }, e.currentTarget);
              }
            }}
          >
            <span
              className={cn('select__value flex items-center gap-2', !card?.priority && 'text-field-placeholder')}
            >
              {card?.priority ? i18n(card.priority) : 'Не задан'}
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
