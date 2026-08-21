'use client';

import { Paperclip } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { useMemo } from 'react';

import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import type { CitizenAppealFile } from '@/types/features/citizenAppeals';
import type { ProjectMember } from '@/types/features/projects';

import { CitizenAppealFiles } from '../../components/CitizenAppealFiles';

const UNASSIGNED_KEY = 'none';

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
  assigneeId,
  dueDateInput,
  title,
  description,
  disabled,
  files,
  filesAdded,
  filesLoading,
  onAssigneeChange,
  onDueDateChange,
  onTitleChange,
  onDescriptionChange,
  onAddAppealFiles,
}: {
  projectName: string;
  boardTitle: string;
  columnTitle: string;
  members: ProjectMember[];
  assigneeId: number | null;
  dueDateInput: string;
  title: string;
  description: string;
  disabled?: boolean;
  files: CitizenAppealFile[];
  filesAdded: boolean;
  filesLoading: boolean;
  onAssigneeChange: (userId: number | null) => void;
  onDueDateChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onAddAppealFiles: () => void;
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
        value={assigneeId == null ? UNASSIGNED_KEY : String(assigneeId)}
        onChange={(key: Key | null) => {
          if (key == null || key === UNASSIGNED_KEY) {
            onAssigneeChange(null);
            return;
          }
          onAssigneeChange(Number(key));
        }}
        aria-label="Исполнитель"
      >
        <Label>Исполнитель</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox aria-label="Исполнитель">
            <ListBox.Item id={UNASSIGNED_KEY} textValue="Не назначен">
              Не назначен
              <ListBox.ItemIndicator />
            </ListBox.Item>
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

      {files.length > 0 && !filesAdded ? (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          isDisabled={disabled || filesLoading}
          onPress={onAddAppealFiles}
        >
          {filesLoading ? <Spinner size="sm" color="current" /> : <Paperclip className="size-4" />}
          Добавить файлы из обращения ({files.length} шт.)
        </Button>
      ) : null}
      {filesAdded ? <CitizenAppealFiles files={files} /> : null}
    </div>
  );
}
