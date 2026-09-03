'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, TextArea, TextField } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import type { AckAssignee, AckAudience, AckCategory, AckDocumentPayload } from '@/types/features/acknowledgment';
import type { UserListItem } from '@/types/features/users';

type AcknowledgmentDocumentFormProps = {
  categories: AckCategory[];
  title: string;
  description: string;
  categoryId: number | null;
  audience: AckAudience;
  deadline: string;
  assignees: AckAssignee[];
  audienceLocked?: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCategoryIdChange: (value: number | null) => void;
  onAudienceChange: (value: AckAudience) => void;
  onDeadlineChange: (value: string) => void;
  onAssigneesChange: (value: AckAssignee[]) => void;
};

function assigneeToUser(assignee: AckAssignee): UserListItem {
  const [lastname = '', firstname = '', ...rest] = assignee.name.split(' ');
  return {
    id: assignee.id,
    lastname,
    firstname,
    patronymic: rest.join(' '),
    login: '',
    phone: '',
    profession: '',
    status: null,
    statusLabel: '',
    organization: null,
    lastSeenAt: null,
    createdAt: null,
  };
}

function userToAssignee(user: UserListItem): AckAssignee {
  const name = [user.lastname, user.firstname, user.patronymic].filter(Boolean).join(' ').trim();
  return { id: user.id, name: name || user.login || `#${user.id}` };
}

export function AcknowledgmentDocumentForm({
  categories,
  title,
  description,
  categoryId,
  audience,
  deadline,
  assignees,
  audienceLocked = false,
  onTitleChange,
  onDescriptionChange,
  onCategoryIdChange,
  onAudienceChange,
  onDeadlineChange,
  onAssigneesChange,
}: AcknowledgmentDocumentFormProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const categoryValue = categoryId ? String(categoryId) : null;
  const initialSelectedUsers = useMemo(() => assignees.map(assigneeToUser), [assignees]);

  return (
    <div className="flex flex-col gap-4">
      <TextField isRequired className="w-full">
        <Label>Название</Label>
        <Input
          fullWidth
          value={title}
          placeholder="Инструкция по охране труда"
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </TextField>

      <Select
        className="w-full"
        placeholder="Выберите категорию"
        value={categoryValue}
        onChange={(next: Key | null) => onCategoryIdChange(next ? Number(next) : null)}
        aria-label="Категория"
      >
        <Label>Категория</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {categories.map((category) => (
              <ListBox.Item key={category.id} id={String(category.id)} textValue={category.name}>
                {category.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <TextField className="w-full">
        <Label>Описание</Label>
        <TextArea
          rows={4}
          value={description}
          placeholder="Кратко, о чём документ и какая редакция"
          onChange={(event) => onDescriptionChange(event.target.value)}
        />
      </TextField>

      <TextField className="w-full">
        <Label>Срок ознакомления</Label>
        <Input
          fullWidth
          type="date"
          value={deadline}
          onChange={(event) => onDeadlineChange(event.target.value)}
        />
      </TextField>

      <div className="flex flex-col gap-2">
        <Label>Аудитория</Label>
        <Segment
          aria-label="Аудитория"
          className="w-full"
          isDisabled={audienceLocked}
          selectedKey={audience}
          size="sm"
          onSelectionChange={(key) => onAudienceChange(String(key) as AckAudience)}
        >
          <Segment.Item id="ALL" className="flex-1">
            Все сотрудники
          </Segment.Item>
          <Segment.Item id="SELECTED" className="flex-1">
            Выбранные
          </Segment.Item>
        </Segment>
        {audienceLocked ? (
          <p className="text-muted text-xs">После публикации состав аудитории не меняется.</p>
        ) : (
          <p className="text-muted text-xs">
            «Все» — живой список: принятый завтра сотрудник получит документ сам.
          </p>
        )}
      </div>

      {audience === 'SELECTED' && !audienceLocked ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onPress={() => setPickerOpen(true)}>
              Выбрать сотрудников
            </Button>
            <span className="text-muted text-xs">
              {assignees.length > 0 ? `${assignees.length} назначено` : 'Никого не выбрано'}
            </span>
          </div>
          {assignees.length > 0 ? (
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {assignees.map((person) => (
                <Chip key={person.id} color="accent" variant="soft" className="max-w-full pe-1">
                  <Chip.Label className="truncate">{person.name}</Chip.Label>
                  <ButtonIcon
                    label={`Исключить ${person.name}`}
                    className="text-inherit min-h-4 min-w-4 max-h-4 max-w-4 shrink-0 hover:bg-transparent"
                    size="sm"
                    variant="ghost"
                    onPress={() => onAssigneesChange(assignees.filter((row) => row.id !== person.id))}
                  >
                    <Xmark className="size-3" />
                  </ButtonIcon>
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <UserAssignDialog
        mode="multiple"
        isOpen={pickerOpen}
        title="Кому адресован документ"
        description="Назначенные сотрудники увидят документ после публикации."
        initialSelectedUsers={initialSelectedUsers}
        onAssignMany={async (users) => {
          onAssigneesChange(users.map(userToAssignee));
        }}
        onOpenChange={setPickerOpen}
      />
    </div>
  );
}

export function buildAckDocumentPayload(input: {
  title: string;
  description: string;
  categoryId: number | null;
  audience: AckAudience;
  deadline: string;
  assignees: AckAssignee[];
  includeAudience?: boolean;
}): AckDocumentPayload | null {
  const title = input.title.trim();
  if (!title || !input.categoryId) return null;

  const payload: AckDocumentPayload = {
    categoryId: input.categoryId,
    title,
    description: input.description.trim() || null,
    deadline: input.deadline || null,
  };

  if (input.includeAudience !== false) {
    payload.audience = input.audience;
    if (input.audience === 'SELECTED') {
      payload.userIds = input.assignees.map((person) => person.id);
    }
  }

  return payload;
}
