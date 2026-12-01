'use client';

import { Pencil, Persons, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Skeleton, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { archiveGroupSelected } from '@/redux/archive/archiveSlice';
import {
  addArchiveMember,
  createArchiveDocumentType,
  createArchiveGroup,
  deleteArchiveDocumentType,
  fetchArchiveDocumentTypes,
  fetchArchiveGroups,
  fetchArchiveMembers,
  removeArchiveMember,
  renameArchiveGroup,
  updateArchiveMember,
} from '@/redux/archive/archiveThunk';
import type { ArchiveMember, ArchiveRole } from '@/types/features/archive';

import { ArchiveNav } from './ArchiveNav';
import { ArchiveSelect } from './ArchiveSelect';
import { ARCHIVE_ROLES } from './constants';
import { formatArchiveUser } from './utils';

/**
 * Управление архивом (ROLE_ARCHIVE_ADMIN): группы, их участники и общий
 * справочник типов документов. Удалять группы нельзя — документы остались бы
 * в Paperless без хозяина.
 */
export default function ArchiveAdmin() {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const { groups, groupsLoaded, isAdmin, groupId, members, membersLoading, documentTypes } =
    useAppSelector((state) => state.archive);
  const [isUserPickerOpen, setUserPickerOpen] = useState(false);

  const group = groups.find((g) => g.id === groupId) ?? null;

  useEffect(() => {
    void dispatch(fetchArchiveGroups()).catch(() => undefined);
    void dispatch(fetchArchiveDocumentTypes()).catch(() => undefined);
  }, [dispatch]);

  useEffect(() => {
    if (groupId === null || !isAdmin) return;
    void dispatch(fetchArchiveMembers()).catch(() => undefined);
  }, [dispatch, groupId, isAdmin]);

  const askName = (title: string, defaultValue = '') =>
    promptDialog({ title, label: 'Название', defaultValue, confirmLabel: 'Сохранить', required: true });

  const handleCreateGroup = async () => {
    const name = (await askName('Новая группа'))?.trim();
    if (!name) return;
    try {
      await dispatch(createArchiveGroup(name));
      toast.success('Группа создана');
    } catch {
      // apiFetch уже показал тост
    }
  };

  const handleRenameGroup = async () => {
    if (!group) return;
    const name = (await askName('Переименовать группу', group.name))?.trim();
    if (!name || name === group.name) return;
    try {
      await dispatch(renameArchiveGroup(group.id, name));
    } catch {
      // apiFetch уже показал тост
    }
  };

  const handleRemoveMember = async (member: ArchiveMember) => {
    const ok = await confirmDialog({
      title: 'Убрать из группы?',
      message: `${formatArchiveUser(member.user)} больше не увидит документы группы «${group?.name}».`,
      confirmLabel: 'Убрать',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(removeArchiveMember(member.id));
    } catch {
      // apiFetch уже показал тост
    }
  };

  const handleCreateType = async () => {
    const name = (await askName('Новый тип документа'))?.trim();
    if (!name) return;
    try {
      await dispatch(createArchiveDocumentType(name));
    } catch {
      // apiFetch уже показал тост
    }
  };

  const handleDeleteType = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'Удалить тип документа?',
      message: `У документов с типом «${name}» тип станет пустым. Сами документы не удалятся.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(deleteArchiveDocumentType(id));
    } catch {
      // apiFetch уже показал тост
    }
  };

  if (groupsLoaded && !isAdmin) {
    return <div className="p-4 text-sm text-danger">Управлять архивом может только администратор архива.</div>;
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 px-2 pt-3 pb-4 md:px-6">
      <ArchiveNav />

      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <Widget.Title>Группы и участники</Widget.Title>
            <p className="text-muted text-xs">
              Группа — отдельное хранилище: участники видят только её документы. Читатель ищет и
              скачивает, сотрудник ещё загружает и правит описание. Удаляет только администратор архива.
            </p>
          </div>
          {groups.length > 0 ? (
            <ArchiveSelect
              label="Группа"
              className="w-full sm:w-60"
              value={groupId !== null ? String(groupId) : ''}
              options={groups.map((g) => ({ value: String(g.id), label: g.name }))}
              onChange={(value) => value && dispatch(archiveGroupSelected(Number(value)))}
            />
          ) : null}
          {group ? (
            <ButtonIcon label="Переименовать группу" variant="ghost" onPress={() => void handleRenameGroup()}>
              <Pencil className="size-4" />
            </ButtonIcon>
          ) : null}
          <Button variant="secondary" size="sm" onPress={() => void handleCreateGroup()}>
            <Plus className="size-4" />
            Группа
          </Button>
          {group ? (
            <Button variant="primary" size="sm" onPress={() => setUserPickerOpen(true)}>
              Добавить участника
            </Button>
          ) : null}
        </div>

        {membersLoading && members.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-56 rounded" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
            ))}
          </div>
        ) : null}

        {!membersLoading && members.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Persons className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>{group ? 'В группе никого нет' : 'Групп пока нет'}</EmptyState.Title>
              <EmptyState.Description>
                {group
                  ? 'Добавьте сотрудников — они увидят раздел у себя в архиве.'
                  : 'Создайте первую группу, например «Бухгалтерия».'}
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : null}

        {members.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Участники группы" className="w-full min-w-[520px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column isRowHeader>Сотрудник</Table.Column>
                  <Table.Column className="w-[200px]">Роль</Table.Column>
                  <Table.Column className="w-[70px]">Действия</Table.Column>
                </Table.Header>
                <Table.Body>
                  {members.map((member) => (
                    <Table.Row key={member.id} id={String(member.id)}>
                      <Table.Cell className="font-medium">{formatArchiveUser(member.user)}</Table.Cell>
                      <Table.Cell>
                        <ArchiveSelect
                          label="Роль"
                          value={member.role}
                          options={ARCHIVE_ROLES}
                          onChange={(value) =>
                            value && value !== member.role
                              && void dispatch(updateArchiveMember(member.id, value as ArchiveRole)).catch(() => undefined)}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        <ButtonIcon label="Убрать из группы" size="sm" variant="ghost" onPress={() => void handleRemoveMember(member)}>
                          <TrashBin className="size-4" />
                        </ButtonIcon>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        ) : null}
      </Widget>

      <Widget className="flex w-full min-w-0 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <Widget.Title>Типы документов</Widget.Title>
            <p className="text-muted text-xs">Общий справочник для всех групп: договор, акт, счёт, приказ…</p>
          </div>
          <Button variant="secondary" size="sm" onPress={() => void handleCreateType()}>
            <Plus className="size-4" />
            Тип
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {documentTypes.length === 0 ? <span className="text-muted text-sm">Типов пока нет</span> : null}
          {documentTypes.map((type) => (
            <Chip key={type.id} size="sm" variant="soft">
              <Chip.Label>{type.name}</Chip.Label>
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                className="size-5 min-w-0"
                aria-label={`Удалить тип ${type.name}`}
                onPress={() => void handleDeleteType(type.id, type.name)}
              >
                <TrashBin className="size-3" />
              </Button>
            </Chip>
          ))}
        </div>
      </Widget>

      <UserAssignDialog
        title="Добавить в группу"
        description={`Сотрудник получит роль «Читатель» в группе «${group?.name ?? ''}». Роль можно сменить в таблице.`}
        isOpen={isUserPickerOpen}
        onOpenChange={setUserPickerOpen}
        onAssign={async (user) => {
          try {
            await dispatch(addArchiveMember(user.id, 'reader'));
            toast.success('Участник добавлен в группу');
          } catch {
            // apiFetch уже показал тост
          }
        }}
      />
    </div>
  );
}
