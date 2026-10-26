'use client';

import { Paperclip } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { useMemo, type ReactNode } from 'react';

import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { MAX_CARD_ASSIGNEES, overAssigneeLimit } from '@/features/Projects/utils/assigneeLimit';
import type { ProjectMember } from '@/types/features/projects';

function getDefaultDueDateLocal(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(8, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T08:00`;
}

export function TaskDetails({
  projectName,
  boardTitle,
  columnTitle,
  members,
  assigneeIds,
  dueDateInput,
  title,
  description,
  disabled,
  sourceFilesCount,
  sourceFilesLabel,
  sourceFilesPreview,
  filesAdded,
  filesLoading,
  onAssigneeChange,
  onDueDateChange,
  onTitleChange,
  onDescriptionChange,
  onAddSourceFiles,
}: {
  projectName: string;
  boardTitle: string;
  columnTitle: string;
  members: ProjectMember[];
  assigneeIds: number[];
  dueDateInput: string;
  title: string;
  description: string;
  disabled?: boolean;
  sourceFilesCount: number;
  sourceFilesLabel: string;
  sourceFilesPreview?: ReactNode;
  filesAdded: boolean;
  filesLoading: boolean;
  onAssigneeChange: (userIds: number[]) => void;
  onDueDateChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onAddSourceFiles: () => void;
}) {
  const memberOptions = useMemo(
    () => members.filter((member): member is ProjectMember & { userId: number } => member.userId != null),
    [members],
  );

  const applyDefaultDueDateForPicker = (input: HTMLInputElement) => {
    if (dueDateInput) return;
    const defaultValue = getDefaultDueDateLocal();
    onDueDateChange(defaultValue);
    input.value = defaultValue;
  };

  return (
    <div className="flex flex-col gap-3 px-1">
      <div className="text-muted flex flex-col gap-1 text-sm">
        <p>
          Проект: <span className="text-foreground">{projectName}</span>
        </p>
        <p>
          Доска: <span className="text-foreground">{boardTitle}</span>
        </p>
        <p>
          Колонка: <span className="text-foreground">{columnTitle}</span>
        </p>
      </div>

      <Select
        className="w-full"
        isDisabled={disabled}
        placeholder="Не назначены"
        selectionMode="multiple"
        value={assigneeIds.map(String)}
        disabledKeys={
          assigneeIds.length >= MAX_CARD_ASSIGNEES
            ? memberOptions
              .filter((member) => !assigneeIds.includes(member.userId))
              .map((member) => String(member.userId))
            : undefined
        }
        onChange={(value: Key | Key[] | null) => {
          const keys = Array.isArray(value) ? value : value == null ? [] : [value];
          const ids = keys.map((key) => Number(key)).filter((id) => Number.isFinite(id) && id > 0);
          if (overAssigneeLimit(ids.length)) return;
          onAssigneeChange(ids);
        }}
        aria-label="Исполнители"
      >
        <Label>Исполнители</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox aria-label="Исполнители" selectionMode="multiple">
            {memberOptions.map((member) => {
              const name = formatProjectMemberName(member);
              return (
                <ListBox.Item key={member.userId} id={String(member.userId)} textValue={name}>
                  {name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              );
            })}
          </ListBox>
        </Select.Popover>
      </Select>

      <TextField className="w-full" name="task-due-date" isDisabled={disabled}>
        <Label>Срок выполнения</Label>
        <Input
          className="min-w-0 w-full"
          type="datetime-local"
          value={dueDateInput}
          variant="secondary"
          onClick={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
          onFocus={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
          onChange={(e) => onDueDateChange(e.target.value)}
        />
      </TextField>

      <TextField isRequired className="w-full" name="task-title" isDisabled={disabled}>
        <Label>Название</Label>
        <Input
          fullWidth
          value={title}
          variant="secondary"
          onChange={(e) => onTitleChange(e.target.value)}
        />
      </TextField>

      <TextField className="w-full" name="task-description" isDisabled={disabled}>
        <Label>Описание</Label>
        <TextArea
          className="w-full"
          rows={8}
          value={description}
          variant="secondary"
          onChange={(e) => onDescriptionChange(e.target.value)}
        />
      </TextField>

      {sourceFilesCount > 0 && !filesAdded ? (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          isDisabled={disabled || filesLoading}
          onPress={onAddSourceFiles}
        >
          {filesLoading ? <Spinner size="sm" color="current" /> : <Paperclip className="size-4" />}
          {sourceFilesLabel}
        </Button>
      ) : null}
      {filesAdded ? sourceFilesPreview : null}
    </div>
  );
}
