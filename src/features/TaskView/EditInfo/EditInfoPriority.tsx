'use client';

import { Check, ChevronDown } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useState } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/taskView/thunks/cards';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const PRIORITY_OPTIONS = [
  { id: null, label: 'Не задан', dotClassName: 'bg-transparent ring-1 ring-default' },
  { id: 'low', label: i18n('low'), dotClassName: 'bg-default' },
  { id: 'medium', label: i18n('medium'), dotClassName: 'bg-warning' },
  { id: 'high', label: i18n('high'), dotClassName: 'bg-danger' },
] as const;

export function EditInfoPriority() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.taskView.card.data);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const currentPriority = card?.priority ?? null;
  const isArchived = card?.isArchived === true;

  const handleOpenChange = (open: boolean) => {
    if (isArchived) return;
    if (open && !isActionAllowed('card_edit', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }
    setIsOpen(open);
  };

  const handleSelect = async (nextPriority: string | null) => {
    if (cardId == null || isSaving) return;
    if (currentPriority === nextPriority) {
      setIsOpen(false);
      return;
    }

    setIsSaving(true);
    setIsOpen(false);
    try {
      await dispatch(updateBoardCard(cardId, { priority: nextPriority }));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <InfoFieldLabel>Приоритет</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <Popover isOpen={isOpen} onOpenChange={handleOpenChange}>
          <Popover.Trigger className="w-full">
            <div className="select select--secondary select--full-width w-full">
              <button
                type="button"
                aria-label="Приоритет"
                aria-haspopup="listbox"
                className="select__trigger select__trigger--full-width w-full disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving || isArchived}
              >
                <span
                  className={cn(
                    'select__value flex items-center gap-2',
                    !currentPriority && 'text-field-placeholder',
                  )}
                >
                  {currentPriority ? i18n(currentPriority) : 'Не задан'}
                </span>
                <span aria-hidden className="select__indicator">
                  <ChevronDown className="size-4" />
                </span>
              </button>
            </div>
          </Popover.Trigger>
          <Popover.Content className="min-w-44 rounded-xl p-1" placement="bottom start">
            <Popover.Dialog className="p-0">
              {PRIORITY_OPTIONS.map((option) => {
                const isActive = currentPriority === option.id;
                return (
                  <button
                    key={option.id ?? 'none'}
                    type="button"
                    disabled={isSaving}
                    className={optionButtonClassName}
                    onClick={() => void handleSelect(option.id)}
                  >
                    <span
                      aria-hidden
                      className={`size-2.5 shrink-0 rounded-full ${option.dotClassName}`}
                    />
                    <span className={isActive ? 'font-medium' : undefined}>{option.label}</span>
                    {isActive ? <Check className="text-accent ms-auto size-3.5 shrink-0" /> : null}
                  </button>
                );
              })}
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      </InfoFieldRow>
    </div>
  );
}
