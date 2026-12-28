'use client';

import { Button, Checkbox, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { Check, ChevronDown, Person, Pencil, TrashBin, Xmark } from '@gravity-ui/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import {
  deleteBoardCardSubtask,
  updateBoardCardSubtask,
} from '@/redux/taskView/thunks/subtasks';
import type { BoardCardSubtask } from '@/types/features/projects';
import type { OpenStickerUserAssignee } from '@/features/Projects/ProjectView/Kanban/KanbanSticker/KanbanStickerMenuUserAssign';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { AssigneePicker } from '../AssigneePicker';
import { useProjectMemberOptions } from './useProjectMemberOptions';

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

interface SubtaskRowProps {
  cardId: number;
  subtask: BoardCardSubtask;
  canEdit: boolean;
  onOpenStickerUserAssignee?: OpenStickerUserAssignee;
  assignVariant?: 'select' | 'avatar';
  className?: string;
}

export function SubtaskRow({
  cardId,
  subtask,
  canEdit,
  onOpenStickerUserAssignee,
  assignVariant = 'select',
  className,
}: SubtaskRowProps) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const confirmDialog = useConfirm();
  const memberOptions = useProjectMemberOptions();

  const assignedAvatarUrl =
    subtask.userId != null
      ? (memberOptions.find((option) => option.id === String(subtask.userId))?.avatarUrl ?? null)
      : null;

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
    if (getAutosendOnBlur() !== true) return;
    void handleSave();
  }, [cancelEdit, getAutosendOnBlur, handleSave, isSaving, trimmedDraft]);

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
      className={cn(
        'group/subtask-row border-separator hover:bg-default/40 flex gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-colors items-center',
        className,
      )}
    >
      <span
        className="inline-flex shrink-0"
        title={subtask.isCompleted ? 'Снять отметку' : 'Отметить выполненной'}
      >
        <Checkbox
          variant="primary"
          aria-label={subtask.isCompleted ? 'Снять отметку выполненности' : 'Отметить выполненной'}
          isDisabled={!canEdit || isSaving || isEditing}
          isSelected={subtask.isCompleted}
          onChange={handleToggle}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Content>
        </Checkbox>
      </span>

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
          className={cn(
            'grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-1.5 gap-y-1',
            canEdit && 'cursor-text',
          )}
          onClick={() => canEdit && setIsEditing(true)}
        >
          <div
            className={cn(
              'break-words whitespace-pre-wrap min-w-0 flex-1 truncate text-left',
              subtask.isCompleted ? 'text-muted line-through' : 'text-foreground',
            )}
            title={subtask.title}
          >
            {subtask.title}
          </div>
          {canEdit ? (
            <Pencil
              aria-hidden
              className="text-muted mt-0.5 size-4 opacity-0 transition-opacity group-hover/subtask-row:opacity-100"
            />
          ) : null}
        </div>
      )}

      {!isEditing && (
        <>
          {canEdit ? (
            <ButtonIcon
              label="Удалить подзадачу"
              isDisabled={isSaving}
              className="min-w-8 text-muted"
              size="sm"
              variant="ghost"
              onPress={() => void handleDelete()}
            >
              <TrashBin className="size-3.5"/>
            </ButtonIcon>
          ) : null}
          {assignVariant === 'avatar' ? (
            <span className="inline-flex shrink-0">
              {onOpenStickerUserAssignee ? (
                <span
                  aria-label="Исполнитель подзадачи"
                  className={cn(
                    'inline-flex shrink-0',
                    canEdit && !isSaving && 'cursor-pointer',
                  )}
                  data-kanban-card-subtask-assignee-trigger=""
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!canEdit || isSaving) return;
                    onOpenStickerUserAssignee(
                      {
                        id: cardId,
                        subtaskId: subtask.id,
                        selectedUserIds: subtask.userId != null ? [String(subtask.userId)] : [],
                      },
                      e.currentTarget,
                    );
                  }}
                >
                  {subtask.userId != null && subtask.userName ? (
                    <AvatarWithNameLetters name={subtask.userName} avatarUrl={assignedAvatarUrl} />
                  ) : (
                    <span
                      className="border-separator text-muted flex size-5 items-center justify-center rounded-full border border-dashed"
                      title="Назначить исполнителя"
                    >
                      <Person className="size-3" />
                    </span>
                  )}
                </span>
              ) : (
                <AssigneePicker
                  isDisabled={!canEdit || isSaving}
                  isSubtask
                  selectedUserIds={subtask.userId != null ? [String(subtask.userId)] : []}
                  onAssign={async (userIds) => {
                    await dispatch(
                      updateBoardCardSubtask(cardId, subtask.id, {
                        userId: userIds[0] != null ? Number(userIds[0]) : null,
                      }),
                    );
                  }}
                >
                  <span
                    aria-label="Исполнитель подзадачи"
                    className={cn(
                      'inline-flex shrink-0',
                      canEdit && !isSaving && 'cursor-pointer',
                    )}
                    data-kanban-card-subtask-assignee-trigger=""
                  >
                    {subtask.userId != null && subtask.userName ? (
                      <AvatarWithNameLetters name={subtask.userName} avatarUrl={assignedAvatarUrl} />
                    ) : (
                      <span
                        className="border-separator text-muted flex size-5 items-center justify-center rounded-full border border-dashed"
                        title="Назначить исполнителя"
                      >
                        <Person className="size-3" />
                      </span>
                    )}
                  </span>
                </AssigneePicker>
              )}
            </span>
          ) : (
            <div className="select w-1/2 min-w-24 max-w-48 text-xs">
              {onOpenStickerUserAssignee ? (
                <button
                  type="button"
                  aria-label="Исполнитель подзадачи"
                  aria-haspopup="listbox"
                  disabled={!canEdit || isSaving}
                  className="select__trigger select__trigger--full-width w-full disabled:pointer-events-none disabled:opacity-50"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenStickerUserAssignee(
                      {
                        id: cardId,
                        subtaskId: subtask.id,
                        selectedUserIds: subtask.userId != null ? [String(subtask.userId)] : [],
                      },
                      e.currentTarget,
                    );
                  }}
                >
                  <span
                    className={cn(
                      'select__value flex min-w-0 items-center gap-2',
                      !subtask.userName && 'text-field-placeholder',
                    )}
                  >
                    {subtask.userId != null &&subtask.userName ? (
                      <>
                        <AvatarWithNameLetters
                          name={subtask.userName}
                          avatarUrl={assignedAvatarUrl}
                          className="shrink-0"
                        />
                        <span className="truncate">{subtask.userName}</span>
                      </>
                    ) : (
                      'Не назначен'
                    )}
                  </span>
                  <span aria-hidden className="select__indicator">
                    <ChevronDown className="size-4" />
                  </span>
                </button>
              ) : (
                <AssigneePicker
                  isDisabled={!canEdit || isSaving}
                  isSubtask
                  className="w-full"
                  selectedUserIds={subtask.userId != null ? [String(subtask.userId)] : []}
                  onAssign={async (userIds) => {
                    await dispatch(
                      updateBoardCardSubtask(cardId, subtask.id, {
                        userId: userIds[0] != null ? Number(userIds[0]) : null,
                      }),
                    );
                  }}
                >
                  <button
                    type="button"
                    aria-label="Исполнитель подзадачи"
                    aria-haspopup="listbox"
                    disabled={!canEdit || isSaving}
                    className="select__trigger select__trigger--full-width w-full disabled:pointer-events-none disabled:opacity-50"
                  >
                    <span
                      className={cn(
                        'select__value flex min-w-0 items-center gap-2',
                        !subtask.userName && 'text-field-placeholder',
                      )}
                    >
                      {subtask.userId != null && subtask.userName ? (
                        <>
                          <AvatarWithNameLetters
                            name={subtask.userName}
                            avatarUrl={assignedAvatarUrl}
                            className="shrink-0"
                          />
                          <span className="truncate">{subtask.userName}</span>
                        </>
                      ) : (
                        'Не назначен'
                      )}
                    </span>
                    <span aria-hidden className="select__indicator">
                      <ChevronDown className="size-4" />
                    </span>
                  </button>
                </AssigneePicker>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
