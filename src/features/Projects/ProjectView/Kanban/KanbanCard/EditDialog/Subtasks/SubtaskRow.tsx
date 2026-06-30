'use client';

import { Button, Checkbox, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { Check, ChevronDown, Pencil, TrashBin, Xmark } from '@gravity-ui/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import {
  deleteBoardCardSubtask,
  updateBoardCardSubtask,
} from '@/redux/projects/projectsThunkSubtasks';
import type { BoardCardSubtask } from '@/types/features/projects';
import type { OpenStickerUserAssignee } from '../../../KanbanSticker/KanbanStickerMenuUserAssign';

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

interface SubtaskRowProps {
  cardId: number;
  subtask: BoardCardSubtask;
  canEdit: boolean;
  onOpenStickerUserAssignee?: OpenStickerUserAssignee;
}

export function SubtaskRow({ cardId, subtask, canEdit, onOpenStickerUserAssignee }: SubtaskRowProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();

  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(subtask.title);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setTitleDraft(subtask.title);
    }
  }, [subtask.title, isEditing]);

  useEffect(() => {
    if (isEditing) {
      requestAnimationFrame(() => {
        const input = textareaRef.current;
        if (!input || input.disabled) return;
        input.focus();
        const len = input.value.length;
        input.setSelectionRange(len, len);
      });
    }
  }, [isEditing]);

  const run = async (action: () => Promise<unknown>) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await action();
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = (isSelected: boolean) => {
    void run(() => dispatch(updateBoardCardSubtask(cardId, subtask.id, { isCompleted: isSelected })));
  };

  const cancelEdit = useCallback(() => {
    setTitleDraft(subtask.title);
    setIsEditing(false);
  }, [subtask.title]);

  const trimmedDraft = titleDraft.trim();
  const isUnchanged = trimmedDraft === subtask.title;

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    if (!trimmedDraft) return;

    if (isUnchanged) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await dispatch(updateBoardCardSubtask(cardId, subtask.id, { title: trimmedDraft }));
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  }, [cardId, dispatch, isSaving, isUnchanged, subtask.id, trimmedDraft]);

  const handleBlur = useCallback(() => {
    if (isSaving) return;
    if (!trimmedDraft) {
      cancelEdit();
      return;
    }
    void handleSave();
  }, [cancelEdit, handleSave, isSaving, trimmedDraft]);

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: 'Удалить подзадачу?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    void run(() => dispatch(deleteBoardCardSubtask(cardId, subtask.id)));
  };

  return (
    <div
      className="border-separator hover:bg-default/40 flex gap-2 rounded-lg border px-2.5 py-1.5 transition-colors items-center"
    >
      <Checkbox
        variant="primary"
        aria-label={subtask.isCompleted ? 'Снять отметку' : 'Отметить выполненной'}
        className="shrink-0"
        isDisabled={!canEdit || isSaving || isEditing}
        isSelected={subtask.isCompleted}
        onChange={handleToggle}
      >
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox>

      {isEditing ? (
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <TextField className="w-full" name={`subtask-title-${subtask.id}`}>
            <Label className="sr-only">Текст подзадачи</Label>
            <TextArea
              ref={textareaRef}
              className="min-h-10 w-full"
              disabled={isSaving}
              rows={2}
              value={titleDraft}
              variant="secondary"
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelEdit();
                }
                if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
            />
          </TextField>
          <div className="flex items-center justify-end gap-1">
            <Button
              isIconOnly
              aria-label="Отменить"
              isDisabled={isSaving}
              size="sm"
              variant="tertiary"
              onMouseDown={preventInputBlur}
              onPress={cancelEdit}
            >
              <Xmark className="size-4" />
            </Button>
            <Button
              isIconOnly
              aria-label="Сохранить"
              isDisabled={isSaving}
              size="sm"
              variant="primary"
              onMouseDown={preventInputBlur}
              onPress={() => void handleSave()}
            >
              {isSaving ? <Spinner color="current" size="sm" /> : <Check className="size-4" />}
            </Button>
          </div>
        </div>
      ) : (
        <div
          className="group cursor-text grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-1.5 gap-y-1"
          onClick={() => canEdit && setIsEditing(true)}>
          <div
            className={`break-words whitespace-pre-wrap min-w-0 flex-1 truncate text-left text-sm ${
              subtask.isCompleted ? 'text-muted line-through' : 'text-foreground'
            }`}
            title={subtask.title}
          >
            {subtask.title}
          </div>
          <Pencil
            aria-hidden
            className="text-muted mt-0.5 size-4 opacity-0 group-hover:opacity-100"
          />
        </div>
      )}

      {!isEditing && (
        <>
          {isSaving ? (
            <div className="flex h-4 w-4 mr-2">
              <Spinner aria-label="Сохранение" color="accent" size="sm"/>
            </div>
          ) : canEdit ? (
            <ButtonIcon
              label="Удалить подзадачу"
              className="min-w-8 hover:bg-accent hover:text-white"
              size="sm"
              variant="ghost"
              onPress={() => void handleDelete()}
            >
              <TrashBin className="size-3.5"/>
            </ButtonIcon>
          ) : null}
          <div className="select w-1/2 min-w-24 max-w-48 text-xs">
            <button
              type="button"
              aria-label="Исполнитель подзадачи"
              aria-haspopup="listbox"
              disabled={!canEdit || isSaving}
              className="select__trigger select__trigger--full-width w-full disabled:pointer-events-none disabled:opacity-50"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenStickerUserAssignee?.({ id: cardId, subtaskId: subtask.id }, e.currentTarget);
              }}
            >
              <span
                className={cn(
                  'select__value truncate',
                  !subtask.userName && 'text-field-placeholder',
                )}
              >
                {subtask.userName ?? 'Не назначен'}
              </span>
              <span aria-hidden className="select__indicator">
                <ChevronDown className="size-4" />
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
