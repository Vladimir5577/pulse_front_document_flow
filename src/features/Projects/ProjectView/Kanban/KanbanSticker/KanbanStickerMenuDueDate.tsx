'use client';

import { Input, Label, Popover, TextField } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';
import { ButtonLink } from '@/components/ButtonLink';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { selectBoardItems } from '@/redux/projects/selectors/projectsSelector';

function dateToLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDefaultDueDateLocal(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(8, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T08:00`;
}

function dateFromLocal(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function dueDatesEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return new Date(a).getTime() === new Date(b).getTime();
}

export interface KanbanStickerDueDateTask {
  id: number;
  title: string;
}

export type OpenStickerDueDate = (task: KanbanStickerDueDateTask, triggerElement: Element) => void;

interface KanbanStickerMenuDueDateProps {
  task: KanbanStickerDueDateTask | null;
  triggerElement: Element | null;
  onOpenChange: (open: boolean) => void;
}

export function KanbanStickerMenuDueDate({
  task,
  triggerElement,
  onOpenChange,
}: KanbanStickerMenuDueDateProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const boardItems = useAppSelector(selectBoardItems);
  const [dueDateInput, setDueDateInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const { resolvedTask, currentDueDate } = useMemo(() => {
    if (!task) return { resolvedTask: null, currentDueDate: null };
    const boardItem = boardItems.find((item) => item.id === task.id);
    return {
      resolvedTask: boardItem ?? task,
      currentDueDate: boardItem?.dueDate ?? null,
    };
  }, [boardItems, task]);

  useEffect(() => {
    setDueDateInput(dateToLocal(currentDueDate));
  }, [currentDueDate, task?.id]);

  const canEdit = isActionAllowed('card_edit', memberRole);
  const isTriggerDisabled = !canEdit || isSaving;

  const closePopover = () => {
    onOpenChange(false);
  };

  const saveDueDate = async (nextDueDate: string | null) => {
    const cardId = resolvedTask?.id;
    if (cardId == null || isSaving) return;
    if (dueDatesEqual(currentDueDate, nextDueDate)) {
      closePopover();
      return;
    }

    setIsSaving(true);
    closePopover();
    try {
      await dispatch(updateBoardCard(cardId, { dueDate: nextDueDate }));
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearDueDate = () => {
    void saveDueDate(null);
  };

  const handleDueDateBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    e.stopPropagation();
    void saveDueDate(dateFromLocal(e.currentTarget.value));
  };

  const applyDefaultDueDateForPicker = (input: HTMLInputElement) => {
    if (currentDueDate != null || dueDateInput) return;
    const defaultValue = getDefaultDueDateLocal();
    setDueDateInput(defaultValue);
    input.value = defaultValue;
  };

  if (!resolvedTask) {
    return null;
  }

  const hasDueDate = currentDueDate != null;

  return (
    <>
      {task && triggerElement ? (
        <Popover isOpen onOpenChange={(open) => !open && closePopover()}>
          <Popover.Trigger aria-hidden className="pointer-events-none sr-only" tabIndex={-1}>
            <span />
          </Popover.Trigger>
          <Popover.Content
            triggerRef={triggerRef}
            className="min-w-56 rounded-xl p-1"
            placement="bottom start"
            data-kanban-card-sticker-popover=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <Popover.Dialog aria-label={`Дедлайн задачи «${resolvedTask.title}»`} className="p-0">
              <div className="px-2 py-1.5">
                <TextField className="w-full" name="sticker-due-date">
                  <Label>Срок выполнения</Label>
                  <Input
                    className="min-w-0 w-full"
                    type="datetime-local"
                    value={dueDateInput}
                    variant="secondary"
                    disabled={isTriggerDisabled}
                    onBlur={handleDueDateBlur}
                    onClick={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
                    onFocus={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
                    onChange={(e) => setDueDateInput(e.target.value)}
                  />
                </TextField>
                {hasDueDate ? (
                  <div className="mt-1 flex justify-end">
                    <ButtonLink
                      className="text-xs"
                      isDisabled={isTriggerDisabled}
                      onPress={handleClearDueDate}
                    >
                      Сбросить
                    </ButtonLink>
                  </div>
                ) : null}
              </div>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      ) : null}
    </>
  );
}
