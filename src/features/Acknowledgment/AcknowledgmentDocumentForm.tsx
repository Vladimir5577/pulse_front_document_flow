'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, TextArea, TextField } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useMemo, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import {
  getExtensionBadgeClass,
  getFileExtension,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { formatFileSize } from '@/lib/utils';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import type { AckAssignee, AckAudience, AckCategory, AckDocumentPayload } from '@/types/features/acknowledgment';
import type { UserListItem } from '@/types/features/users';

import { AcknowledgmentLifecycleChip } from './AcknowledgmentStatusChip';
import { ACK_FILES_HINT, ACK_MAX_FILE_SIZE_BYTES } from './constants';

type AcknowledgmentDocumentFormProps = {
  categories: AckCategory[];
  title: string;
  description: string;
  categoryId: number | null;
  audience: AckAudience;
  deadline: string;
  /** null — состав адресной аудитории ещё не загружен (FE-07). */
  assignees: AckAssignee[] | null;
  audienceLocked?: boolean;
  /** Локальные файлы до создания черновика. На карточке документа зона уже есть отдельно. */
  pendingFiles?: File[];
  pendingFilesDisabled?: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCategoryIdChange: (value: number | null) => void;
  onAudienceChange: (value: AckAudience) => void;
  onDeadlineChange: (value: string) => void;
  onAssigneesChange: (value: AckAssignee[]) => void;
  onPendingFilesChange?: (files: File[]) => void;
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
  pendingFiles,
  pendingFilesDisabled = false,
  onTitleChange,
  onDescriptionChange,
  onCategoryIdChange,
  onAudienceChange,
  onDeadlineChange,
  onAssigneesChange,
  onPendingFilesChange,
}: AcknowledgmentDocumentFormProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const categoryValue = categoryId ? String(categoryId) : null;
  const initialSelectedUsers = useMemo(() => (assignees ?? []).map(assigneeToUser), [assignees]);

  return (
    <div className="flex flex-col gap-4">
      {onPendingFilesChange ? (
        <div className="flex flex-wrap items-center gap-2">
          <AcknowledgmentLifecycleChip document={{ isDraft: true, publishedAt: null, archivedAt: null }} />
          <p className="text-muted text-xs">Документ создаётся как черновик</p>
        </div>
      ) : null}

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
            {/* Пока исходный состав не загружен, выбирать нельзя: иначе выбор
                «известного» состава из пустого списка стирал бы прежних получателей. */}
            <Button
              size="sm"
              variant="secondary"
              isDisabled={assignees === null}
              onPress={() => setPickerOpen(true)}
            >
              Выбрать сотрудников
            </Button>
            <span className="text-muted text-xs">
              {assignees === null
                ? 'Загружаем состав…'
                : assignees.length > 0
                  ? `${assignees.length} назначено`
                  : 'Никого не выбрано'}
            </span>
          </div>
          {assignees && assignees.length > 0 ? (
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {assignees.map((person) => (
                <Chip key={person.id} color="accent" variant="soft" className="max-w-full pe-1">
                  <Chip.Label className="truncate">{person.name}</Chip.Label>
                  <ButtonIcon
                    label={`Исключить ${person.name}`}
                    className="text-inherit min-h-4 min-w-4 max-h-4 max-w-4 shrink-0 hover:bg-transparent"
                    size="sm"
                    variant="ghost"
                    onPress={() => onAssigneesChange((assignees ?? []).filter((row) => row.id !== person.id))}
                  >
                    <Xmark className="size-3" />
                  </ButtonIcon>
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {onPendingFilesChange ? (
        <div className="flex w-full flex-col gap-2">
          <Label>Файлы документа</Label>
          {pendingFiles && pendingFiles.length > 0 ? (
            <ul className="border-border bg-default flex flex-col rounded-xl border p-2">
              {pendingFiles.map((file, index) => {
                const ext = getFileExtension(file.name) || 'file';
                return (
                  <li
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className="hover:bg-default/60 flex items-center gap-3 rounded-xl px-1.5 py-2"
                  >
                    <span
                      className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.name)}`}
                    >
                      {ext.slice(0, 4)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-foreground block truncate text-sm font-medium">
                        {file.name}
                      </span>
                      <span className="text-muted block truncate text-xs">
                        {formatFileSize(file.size)}
                      </span>
                    </span>
                    <Button
                      isIconOnly
                      aria-label={`Удалить файл ${file.name}`}
                      isDisabled={pendingFilesDisabled}
                      size="sm"
                      variant="ghost"
                      onPress={() =>
                        onPendingFilesChange(pendingFiles.filter((_, fileIndex) => fileIndex !== index))
                      }
                    >
                      <Xmark className="size-3.5" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <AttachmentAddZone
            disabled={pendingFilesDisabled}
            onAttachmentAdd={(picked) => {
              const oversized = picked.filter((file) => file.size > ACK_MAX_FILE_SIZE_BYTES);
              if (oversized.length > 0) {
                const names = oversized.map((file) => `«${file.name}»`).join(', ');
                toast.error('Файл слишком большой', {
                  description:
                    oversized.length === 1
                      ? `${names} больше 25 МБ. Загрузка отменена.`
                      : `${names} больше 25 МБ. Загрузка всех файлов отменена.`,
                });
                return;
              }
              onPendingFilesChange([...(pendingFiles ?? []), ...picked]);
            }}
          />
          <p className="text-muted text-xs">{ACK_FILES_HINT}</p>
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
  assignees: AckAssignee[] | null;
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
    // Ключ userIds уходит только когда состав известен (FE-07): без ключа
    // бэкенд состав не трогает, а пустой список стирал бы всех получателей.
    if (input.audience === 'SELECTED' && input.assignees !== null) {
      payload.userIds = input.assignees.map((person) => person.id);
    }
  }

  return payload;
}
