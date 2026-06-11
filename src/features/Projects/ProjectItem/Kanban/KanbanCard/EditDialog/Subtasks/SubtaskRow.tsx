'use client';

import type { Key } from '@heroui/react';
import { Avatar, Checkbox, Input, ListBox, Select, Spinner } from '@heroui/react';
import { Plus, Xmark } from '@gravity-ui/icons';
import { useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useAppDispatch } from '@/redux/hooks';
import {
  deleteBoardCardSubtask,
  updateBoardCardSubtask,
} from '@/redux/projects/projectsThunkSubtasks';
import type { BoardCardSubtask } from '@/types/features/projects';
import { DialogAddSubtaskAssignee } from './DialogAddSubtaskAssignee';

const UNASSIGNED_VALUE = '';

interface MemberOption {
  id: string;
  label: string;
}

interface SubtaskRowProps {
  cardId: number;
  subtask: BoardCardSubtask;
  memberOptions: MemberOption[];
  canEdit: boolean;
}

export function SubtaskRow({ cardId, subtask, memberOptions, canEdit }: SubtaskRowProps) {
  const dispatch = useAppDispatch();

  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(subtask.title);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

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

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    setIsEditing(false);
    if (!trimmed || trimmed === subtask.title) {
      setTitleDraft(subtask.title);
      return;
    }
    void run(() => dispatch(updateBoardCardSubtask(cardId, subtask.id, { title: trimmed })));
  };

  const handleAssigneeChange = (key: Key | null) => {
    const nextKey = key == null ? UNASSIGNED_VALUE : String(key);
    const nextUserId = nextKey === UNASSIGNED_VALUE ? null : Number(nextKey);
    if (nextUserId === subtask.userId) return;
    void run(() => dispatch(updateBoardCardSubtask(cardId, subtask.id, { userId: nextUserId })));
  };

  const handleDelete = () => {
    void run(() => dispatch(deleteBoardCardSubtask(cardId, subtask.id)));
  };

  const selectValue = subtask.userId != null ? String(subtask.userId) : UNASSIGNED_VALUE;

  return (
    <div className="border-separator hover:bg-default/40 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-colors">
      <Checkbox
        aria-label={subtask.isCompleted ? 'Снять отметку' : 'Отметить выполненной'}
        className="shrink-0"
        isDisabled={!canEdit || isSaving}
        isSelected={subtask.isCompleted}
        onChange={handleToggle}
      >
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox>

      {isEditing ? (
        <Input
          autoFocus
          aria-label="Текст подзадачи"
          className="min-w-0 flex-1"
          value={titleDraft}
          variant="secondary"
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitTitle();
            } else if (e.key === 'Escape') {
              setTitleDraft(subtask.title);
              setIsEditing(false);
            }
          }}
        />
      ) : (
        <button
          type="button"
          className={`min-w-0 flex-1 truncate text-left text-sm ${
            subtask.isCompleted ? 'text-muted line-through' : 'text-foreground'
          }`}
          disabled={!canEdit}
          title={subtask.title}
          onClick={() => canEdit && setIsEditing(true)}
        >
          {subtask.title}
        </button>
      )}

      <Select
        aria-label="Исполнитель подзадачи"
        className="w-36 shrink-0"
        isDisabled={!canEdit || isSaving}
        placeholder="Не назначен"
        value={selectValue}
        variant="secondary"
        onChange={handleAssigneeChange}
      >
        <Select.Trigger className="h-8 min-h-8 py-1">
          {subtask.userName ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Avatar className="size-4 shrink-0" size="sm">
                <Avatar.Fallback className="text-[0.6rem]">{subtask.userName[0]}</Avatar.Fallback>
              </Avatar>
              <span className="truncate text-xs">{subtask.userName}</span>
            </span>
          ) : (
            <span className="text-muted truncate text-xs">Не назначен</span>
          )}
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id={UNASSIGNED_VALUE} textValue="Не назначен">
              Не назначен
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {memberOptions.map((option) => (
              <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                {option.label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      {canEdit && (
        <ButtonIcon
          label="Выбрать из всех пользователей"
          isDisabled={isSaving}
          size="sm"
          variant="secondary"
          onPress={() => setIsAddDialogOpen(true)}
        >
          <Plus className="size-4" />
        </ButtonIcon>
      )}

      {isSaving ? (
        <Spinner aria-label="Сохранение" className="shrink-0" color="accent" size="sm" />
      ) : canEdit ? (
        <ButtonIcon
          label="Удалить подзадачу"
          size="sm"
          variant="secondary"
          onPress={handleDelete}
        >
          <Xmark className="size-4" />
        </ButtonIcon>
      ) : null}

      {canEdit && (
        <DialogAddSubtaskAssignee
          cardId={cardId}
          subtaskId={subtask.id}
          isOpen={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
        />
      )}
    </div>
  );
}
