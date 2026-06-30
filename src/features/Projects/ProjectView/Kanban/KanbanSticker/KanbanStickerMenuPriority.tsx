'use client';

import { Check } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useMemo, useState } from 'react';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { selectBoardItems } from '@/redux/projects/selectors/projectsSelector';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const PRIORITY_OPTIONS = [
  { id: null, label: 'Не задан', dotClassName: 'bg-transparent ring-1 ring-default' },
  { id: 'low', label: i18n('low'), dotClassName: 'bg-default' },
  { id: 'medium', label: i18n('medium'), dotClassName: 'bg-warning' },
  { id: 'high', label: i18n('high'), dotClassName: 'bg-danger' },
] as const;

export interface KanbanStickerPriorityTask {
  id: number;
  title: string;
}

export type OpenStickerPriority = (task: KanbanStickerPriorityTask, triggerElement: Element) => void;

interface KanbanStickerMenuPriorityProps {
  task: KanbanStickerPriorityTask | null;
  triggerElement: Element | null;
  onOpenChange: (open: boolean) => void;
}

export function KanbanStickerMenuPriority({
  task,
  triggerElement,
  onOpenChange,
}: KanbanStickerMenuPriorityProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const boardItems = useAppSelector(selectBoardItems);
  const [isSaving, setIsSaving] = useState(false);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const { resolvedTask, currentPriority } = useMemo(() => {
    if (!task) return { resolvedTask: null, currentPriority: null };
    const boardItem = boardItems.find((item) => item.id === task.id);
    return {
      resolvedTask: boardItem ?? task,
      currentPriority: boardItem?.priority ?? null,
    };
  }, [boardItems, task]);

  const canEdit = isActionAllowed('card_edit', memberRole);
  const isTriggerDisabled = !canEdit || isSaving;

  const closePopover = () => {
    onOpenChange(false);
  };

  const handleSelectPriority = async (nextPriority: string | null) => {
    const cardId = resolvedTask?.id;
    if (cardId == null || isSaving) return;
    if (currentPriority === nextPriority) {
      closePopover();
      return;
    }

    setIsSaving(true);
    closePopover();
    try {
      await dispatch(updateBoardCard(cardId, { priority: nextPriority }));
    } finally {
      setIsSaving(false);
    }
  };

  if (!resolvedTask) {
    return null;
  }

  return (
    <>
      {task && triggerElement ? (
        <Popover isOpen onOpenChange={(open) => !open && closePopover()}>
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
            <Popover.Dialog aria-label={`Приоритет задачи «${resolvedTask.title}»`} className="p-0">
              {PRIORITY_OPTIONS.map((option) => {
                const isActive = currentPriority === option.id;
                return (
                  <button
                    key={option.id ?? 'none'}
                    type="button"
                    disabled={isTriggerDisabled}
                    className={optionButtonClassName}
                    onClick={() => void handleSelectPriority(option.id)}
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
      ) : null}
    </>
  );
}
