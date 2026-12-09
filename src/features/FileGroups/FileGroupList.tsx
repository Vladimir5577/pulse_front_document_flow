'use client';

import { EllipsisVertical, Folder, FolderOpen, Lock, Pencil, Persons, PersonXmark, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Dropdown, Input, Label, Modal, Skeleton, TextField } from '@heroui/react';
import { EmptyState, ItemCard, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { formatDateHumanized } from '@/lib/utils';

import {
  createFileGroup,
  deleteFileGroup,
  fetchFileGroup,
  fetchFileGroups,
  leaveFileGroup,
  renameFileGroup,
  type FileGroupDetail,
  type FileGroupSummary,
} from './api';
import { FileGroupMembersDialog } from './FileGroupMembersDialog';
import { membersLabel, plural } from './fileGroupUtils';

function groupsCountLabel(count: number): string {
  return `${count} ${plural(count, 'каталог', 'каталоги', 'каталогов')}`;
}

function groupCardMeta(group: FileGroupSummary): string {
  if (group.personal) return 'Личный каталог · виден только вам';
  const tail = `${membersLabel(group.memberCount)} · ${formatDateHumanized(group.createdAt)}`;
  if (group.isOwner) return tail;
  const ownerName = group.owner?.fullName?.trim();
  return ownerName ? `Владелец: ${ownerName} · ${tail}` : tail;
}

export function FileGroupList() {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const formId = useId();

  const [items, setItems] = useState<FileGroupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [membersDetail, setMembersDetail] = useState<FileGroupDetail | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchFileGroups());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Пригласили, пока вкладка была открыта — без этого «Доступные мне» устаревает.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [load]);

  const closeCreate = useCallback((open: boolean) => {
    setCreateOpen(open);
    if (!open) {
      setName('');
      setCreating(false);
    }
  }, []);

  const handleCreate = useCallback(async () => {
    const title = name.trim();
    if (!title || creating) return;
    setCreating(true);
    try {
      const group = await createFileGroup(title);
      toast.success('Каталог создан');
      closeCreate(false);
      // Сразу внутрь: пустой каталог полезен только после загрузки файла.
      router.push(`/file-groups/${group.id}`);
    } catch {
      setCreating(false);
    }
  }, [closeCreate, creating, name, router]);

  const handleRename = useCallback(
    async (group: FileGroupSummary) => {
      const next = await promptDialog({
        title: 'Переименовать каталог',
        label: 'Название',
        defaultValue: group.name,
        required: true,
        confirmLabel: 'Сохранить',
      });
      const title = next?.trim();
      if (!title || title === group.name) return;
      try {
        await renameFileGroup(group.id, title);
        toast.success('Каталог переименован');
        await load();
      } catch {
        // apiFetch уже показал причину
      }
    },
    [load, promptDialog],
  );

  const handleDelete = useCallback(
    async (group: FileGroupSummary) => {
      const ok = await confirmDialog({
        title: `Удалить каталог «${group.name}»?`,
        message: 'Вместе с папками и всеми файлами. Отменить это будет нельзя.',
        confirmLabel: 'Удалить каталог',
        danger: true,
      });
      if (!ok) return;
      try {
        await deleteFileGroup(group.id);
        toast.success('Каталог удалён');
        await load();
      } catch {
        // apiFetch уже показал причину
      }
    },
    [confirmDialog, load],
  );

  const handleLeave = useCallback(
    async (group: FileGroupSummary) => {
      const ok = await confirmDialog({
        title: `Покинуть каталог «${group.name}»?`,
        message: 'Доступ к файлам каталога пропадет. Вернуться сможет только создатель.',
        confirmLabel: 'Покинуть',
        danger: true,
      });
      if (!ok) return;
      try {
        await leaveFileGroup(group.id);
        toast.success('Вы покинули каталог');
        setItems((current) => current.filter((item) => item.id !== group.id));
      } catch {
        // apiFetch уже показал причину
      }
    },
    [confirmDialog],
  );

  const handleMembers = useCallback(async (group: FileGroupSummary) => {
    try {
      setMembersDetail(await fetchFileGroup(group.id));
    } catch {
      // apiFetch уже показал причину
    }
  }, []);

  const handleMembersChanged = useCallback((next: FileGroupDetail) => {
    setMembersDetail(next);
    setItems((current) =>
      current.map((item) =>
        item.id === next.group.id ? { ...item, memberCount: next.members.length } : item,
      ),
    );
  }, []);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return items;
    return items.filter((group) => group.name.toLowerCase().includes(text));
  }, [items, query]);

  const personalGroup = useMemo(() => visible.find((group) => group.personal), [visible]);
  const owned = useMemo(() => visible.filter((group) => !group.personal && group.isOwner), [visible]);
  const shared = useMemo(() => visible.filter((group) => !group.personal && !group.isOwner), [visible]);

  const showSearch = items.length > 5;
  const hasAny = items.length > 0;

  const renderCard = (group: FileGroupSummary) => (
    <li key={group.id} className="min-w-0">
      <ItemCard
        className="relative min-w-0 transition-colors has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent hover:bg-surface-tertiary"
        variant="secondary"
      >
        <ItemCard.Icon className={group.personal ? 'bg-accent/10 text-accent' : undefined}>
          {group.personal ? <Lock /> : <Folder />}
        </ItemCard.Icon>
        <ItemCard.Content className="min-w-0">
          <ItemCard.Title className="max-w-full">
            <Link
              href={`/file-groups/${group.id}`}
              prefetch={false}
              className="block truncate after:absolute after:inset-0 after:rounded-2xl"
            >
              {group.name}
            </Link>
          </ItemCard.Title>
          <ItemCard.Description className="max-w-full">
            <span className="block truncate">{groupCardMeta(group)}</span>
          </ItemCard.Description>
        </ItemCard.Content>
        {!group.personal ? (
          <ItemCard.Action className="relative z-10">
            <Dropdown>
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label={`Действия с каталогом «${group.name}»`}
              >
                <EllipsisVertical className="size-4" />
              </Button>
              <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
                <Dropdown.Menu
                  aria-label={`Действия с каталогом «${group.name}»`}
                  onAction={(key) => {
                    if (key === 'rename') void handleRename(group);
                    if (key === 'members') void handleMembers(group);
                    if (key === 'delete') void handleDelete(group);
                    if (key === 'leave') void handleLeave(group);
                  }}
                >
                  {group.isOwner ? (
                    <>
                      <Dropdown.Item id="rename" textValue="Переименовать">
                        <Pencil className="text-muted size-4 shrink-0" />
                        <Label>Переименовать</Label>
                      </Dropdown.Item>
                      <Dropdown.Item id="members" textValue="Участники">
                        <Persons className="text-muted size-4 shrink-0" />
                        <Label>Участники</Label>
                      </Dropdown.Item>
                      <Dropdown.Item id="delete" textValue="Удалить каталог" variant="danger">
                        <TrashBin className="text-danger size-4 shrink-0" />
                        <Label>Удалить каталог</Label>
                      </Dropdown.Item>
                    </>
                  ) : (
                    <Dropdown.Item id="leave" textValue="Покинуть каталог" variant="danger">
                      <PersonXmark className="text-danger size-4 shrink-0" />
                      <Label>Покинуть каталог</Label>
                    </Dropdown.Item>
                  )}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </ItemCard.Action>
        ) : null}
      </ItemCard>
    </li>
  );

  const renderSection = (title: string, groups: FileGroupSummary[], empty: ReactNode) => (
    <section className="flex flex-col gap-2">
      <h2 className="text-muted px-1 text-xs font-medium tracking-wide uppercase">
        {title} · {groupsCountLabel(groups.length)}
      </h2>
      {groups.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">{groups.map(renderCard)}</ul>
      ) : (
        empty
      )}
    </section>
  );

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="h-auto flex-col items-stretch gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <Widget.Title className="block">Файлы</Widget.Title>
            <Widget.Description className="mt-1 block max-w-2xl text-pretty">
              Личный каталог «Мои файлы» виден только вам. Для совместной работы создайте общий каталог и пригласите коллег.
            </Widget.Description>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto lg:shrink-0">
            {showSearch ? (
              <div className="w-full sm:w-64">
                <DocumentsFlowTextFilter
                  aria-label="Поиск по каталогам"
                  placeholder="Название каталога"
                  value={query}
                  onChange={setQuery}
                />
              </div>
            ) : null}
            {hasAny ? (
              <Button className="shrink-0" size="sm" variant="primary" onPress={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                Создать каталог
              </Button>
            ) : null}
          </div>
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {loading && items.length === 0 ? (
            <div className="grid grid-cols-1 gap-2 px-4 pb-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-[68px] rounded-2xl" />
              ))}
            </div>
          ) : !hasAny ? (
            <EmptyState className="py-10">
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <FolderOpen className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Каталогов пока нет</EmptyState.Title>
                <EmptyState.Description className="max-w-sm text-pretty">
                  Создайте каталог, загрузите в него файлы и пригласите коллег — они получат доступ ко всему содержимому.
                </EmptyState.Description>
              </EmptyState.Header>
              <EmptyState.Content>
                <Button size="sm" variant="primary" onPress={() => setCreateOpen(true)}>
                  <Plus className="size-4" />
                  Создать каталог
                </Button>
              </EmptyState.Content>
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState className="py-10">
              <EmptyState.Header>
                <EmptyState.Title>Ничего не найдено</EmptyState.Title>
                <EmptyState.Description>По запросу «{query.trim()}» каталогов нет.</EmptyState.Description>
              </EmptyState.Header>
              <EmptyState.Content>
                <Button size="sm" variant="secondary" onPress={() => setQuery('')}>
                  Сбросить поиск
                </Button>
              </EmptyState.Content>
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-6 px-4 pb-4">
              {personalGroup ? (
                <section className="flex flex-col gap-2">
                  <h2 className="text-muted px-1 text-xs font-medium tracking-wide uppercase">
                    Личное пространство
                  </h2>
                  <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {renderCard(personalGroup)}
                  </ul>
                </section>
              ) : null}
              {renderSection(
                'Мои общие каталоги',
                owned,
                <p className="text-muted px-1 text-sm">Общих каталогов пока нет — создайте первый, чтобы поделиться файлами с коллегами.</p>,
              )}
              {renderSection(
                'Доступные мне',
                shared,
                <p className="text-muted px-1 text-sm">Вас ещё никуда не пригласили.</p>,
              )}
            </div>
          )}
        </Widget.Content>
      </Widget>

      <Modal.Backdrop isOpen={createOpen} onOpenChange={closeCreate}>
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Новый каталог</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <form
                id={formId}
                className="pt-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleCreate();
                }}
              >
                <TextField className="w-full" name="file-group-name">
                  <Label>Название каталога</Label>
                  <Input
                    autoFocus
                    fullWidth
                    maxLength={255}
                    placeholder="Например, «Договоры 2026»"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </TextField>
                <p className="text-muted mt-3 text-xs">
                  После создания загрузите файлы и пригласите участников — они увидят всё содержимое каталога.
                </p>
              </form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onPress={() => closeCreate(false)}>
                Отмена
              </Button>
              <Button
                type="submit"
                form={formId}
                variant="primary"
                isDisabled={creating || name.trim() === ''}
                isPending={creating}
                onPress={() => void handleCreate()}
              >
                Создать
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {membersDetail ? (
        <FileGroupMembersDialog
          detail={membersDetail}
          groupId={membersDetail.group.id}
          isOpen
          onChanged={handleMembersChanged}
          onOpenChange={(open) => {
            if (!open) setMembersDetail(null);
          }}
        />
      ) : null}
    </div>
  );
}
