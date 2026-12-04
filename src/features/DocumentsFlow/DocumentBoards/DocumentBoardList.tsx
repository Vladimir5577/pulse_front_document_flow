'use client';

import { EllipsisVertical, Pencil, Persons, Plus, Shapes3, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Dropdown, Input, Label, Modal, Skeleton, TextField } from '@heroui/react';
import { EmptyState, ItemCard, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import {
  createDocumentBoard,
  deleteDocumentBoard,
  fetchDocumentBoard,
  fetchDocumentBoards,
  saveDocumentBoardParticipants,
  updateDocumentBoard,
  type DocumentBoardDetail,
  type DocumentBoardSummary,
  type DocumentBoardUser,
} from './boardApi';
import { DocumentBoardParticipantsDialog } from './DocumentBoardParticipantsDialog';

function boardDetails(board: DocumentBoardSummary): string {
  const document = board.documentName ? `Документ: ${board.documentName}` : 'Без документа';
  return board.updatedAt ? `${document} · ${formatDateHumanized(board.updatedAt)}` : document;
}

function boardsCountLabel(count: number): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  const word =
    n > 10 && n < 20 ? 'схем' : n1 === 1 ? 'схема' : n1 >= 2 && n1 <= 4 ? 'схемы' : 'схем';
  return `${count} ${word}`;
}

export function DocumentBoardList() {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const formId = useId();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);

  const [items, setItems] = useState<DocumentBoardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [membersDetail, setMembersDetail] = useState<DocumentBoardDetail | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchDocumentBoards()
      .then((next) => {
        if (!cancelled) setItems(next);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const closeCreate = useCallback((open: boolean) => {
    setCreateOpen(open);
    if (!open) {
      setTitle('');
      setCreating(false);
    }
  }, []);

  const handleCreate = useCallback(async () => {
    const name = title.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      const board = await createDocumentBoard({ title: name });
      toast.success('Схема создана');
      closeCreate(false);
      router.push(`/excalidraw-diagrams/${board.id}`);
    } catch {
      setCreating(false);
    }
  }, [closeCreate, creating, router, title]);

  const handleRename = useCallback(
    async (board: DocumentBoardSummary) => {
      const next = await promptDialog({
        title: 'Переименовать схему',
        label: 'Название',
        defaultValue: board.title,
        required: true,
        confirmLabel: 'Сохранить',
      });
      const name = next?.trim();
      if (!name || name === board.title) return;
      setBusyId(board.id);
      try {
        await updateDocumentBoard(board.id, { title: name });
        setItems((current) =>
          current.map((item) => (item.id === board.id ? { ...item, title: name } : item)),
        );
        toast.success('Схема переименована');
      } catch {
        // apiFetch уже показал причину
      } finally {
        setBusyId(null);
      }
    },
    [promptDialog],
  );

  const handleDelete = useCallback(
    async (board: DocumentBoardSummary) => {
      const ok = await confirmDialog({
        title: `Удалить схему «${board.title}»?`,
        message: 'Схема и всё, что на ней нарисовано, исчезнут без возможности восстановить.',
        confirmLabel: 'Удалить схему',
        danger: true,
      });
      if (!ok) return;
      setBusyId(board.id);
      try {
        await deleteDocumentBoard(board.id);
        toast.success('Схема удалена');
        setItems((current) => current.filter((item) => item.id !== board.id));
      } catch {
        // apiFetch уже показал причину
      } finally {
        setBusyId(null);
      }
    },
    [confirmDialog],
  );

  const handleParticipants = useCallback(async (board: DocumentBoardSummary) => {
    setBusyId(board.id);
    try {
      setMembersDetail(await fetchDocumentBoard(board.id));
    } catch {
      // apiFetch уже показал причину
    } finally {
      setBusyId(null);
    }
  }, []);

  const handleParticipantsChange = useCallback(
    async (next: DocumentBoardUser[]) => {
      if (!membersDetail) return;
      const updated = await saveDocumentBoardParticipants(membersDetail, next);
      setMembersDetail(updated);
    },
    [membersDetail],
  );

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return items;
    return items.filter((board) => {
      const haystack = `${board.title} ${board.documentName ?? ''}`.toLowerCase();
      return haystack.includes(text);
    });
  }, [items, query]);

  const owned = useMemo(
    () => visible.filter((board) => userId !== null && board.author?.id === userId),
    [userId, visible],
  );
  const shared = useMemo(
    () => visible.filter((board) => userId === null || board.author?.id !== userId),
    [userId, visible],
  );

  const showSearch = items.length > 5;
  const hasAny = items.length > 0;

  const renderCard = (board: DocumentBoardSummary) => (
    <li key={board.id} className="min-w-0">
      <ItemCard
        className="relative min-w-0 transition-colors has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent hover:bg-surface-tertiary"
        variant="secondary"
      >
        <ItemCard.Icon>
          <Shapes3 />
        </ItemCard.Icon>
        <ItemCard.Content className="min-w-0">
          <ItemCard.Title className="max-w-full">
            <span className="flex min-w-0 items-center gap-2">
              <Link
                href={`/excalidraw-diagrams/${board.id}`}
                prefetch={false}
                className="min-w-0 truncate after:absolute after:inset-0 after:rounded-2xl"
              >
                {board.title}
              </Link>
              {board.canManage ? null : (
                <Chip className="shrink-0" color="default" size="sm" variant="soft">
                  Только просмотр
                </Chip>
              )}
            </span>
          </ItemCard.Title>
          <ItemCard.Description className="max-w-full">
            {board.author && board.author.id !== userId ? (
              <span className="block truncate">Автор: {board.author.fullName}</span>
            ) : null}
            <span className="block truncate">{boardDetails(board)}</span>
          </ItemCard.Description>
        </ItemCard.Content>
        {board.canManage ? (
          <ItemCard.Action className="relative z-10">
            <Dropdown>
              <Button
                isIconOnly
                aria-label={`Действия со схемой «${board.title}»`}
                isDisabled={busyId === board.id}
                size="sm"
                variant="ghost"
              >
                <EllipsisVertical className="size-4" />
              </Button>
              <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
                <Dropdown.Menu
                  aria-label={`Действия со схемой «${board.title}»`}
                  onAction={(key) => {
                    if (key === 'rename') void handleRename(board);
                    if (key === 'participants') void handleParticipants(board);
                    if (key === 'delete') void handleDelete(board);
                  }}
                >
                  <Dropdown.Item id="rename" textValue="Переименовать">
                    <Pencil className="text-muted size-4 shrink-0" />
                    <Label>Переименовать</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="participants" textValue="Участники">
                    <Persons className="text-muted size-4 shrink-0" />
                    <Label>Участники</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="delete" textValue="Удалить схему" variant="danger">
                    <TrashBin className="text-danger size-4 shrink-0" />
                    <Label>Удалить схему</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </ItemCard.Action>
        ) : null}
      </ItemCard>
    </li>
  );

  const renderSection = (
    title: string,
    boards: DocumentBoardSummary[],
    empty: ReactNode,
    tourId: string,
  ) => (
    <section id={tourId} className="flex flex-col gap-2">
      <h2 className="text-muted px-1 text-xs font-medium tracking-wide uppercase">
        {title} · {boardsCountLabel(boards.length)}
      </h2>
      {boards.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">{boards.map(renderCard)}</ul>
      ) : (
        empty
      )}
    </section>
  );

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="h-auto flex-col items-stretch gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div id="tour-planning-intro" className="min-w-0">
            <Widget.Title className="block">Доска планирования</Widget.Title>
            <Widget.Description className="mt-1 block max-w-2xl text-pretty">
              Совместные доски для схем, диаграмм и зарисовок. Приглашённые коллеги видят изменения
              друг друга прямо во время работы.
            </Widget.Description>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto lg:shrink-0">
            {showSearch ? (
              <div className="w-full sm:w-64">
                <DocumentsFlowTextFilter
                  aria-label="Поиск по схемам"
                  placeholder="Название схемы или документа"
                  value={query}
                  onChange={setQuery}
                />
              </div>
            ) : null}
            {hasAny ? (
              <Button
                id="tour-planning-create"
                className="shrink-0"
                size="sm"
                variant="primary"
                onPress={() => setCreateOpen(true)}
              >
                <Plus className="size-4" />
                Создать схему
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
                  <Shapes3 className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Схем пока нет</EmptyState.Title>
                <EmptyState.Description className="max-w-sm text-pretty">
                  Создайте первую схему — она сразу откроется в редакторе. Пригласить коллег можно
                  из шапки доски.
                </EmptyState.Description>
              </EmptyState.Header>
              <EmptyState.Content>
                <Button id="tour-planning-create" size="sm" variant="primary" onPress={() => setCreateOpen(true)}>
                  <Plus className="size-4" />
                  Создать схему
                </Button>
              </EmptyState.Content>
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState className="py-10">
              <EmptyState.Header>
                <EmptyState.Title>Ничего не найдено</EmptyState.Title>
                <EmptyState.Description>
                  По запросу «{query.trim()}» схем нет.
                </EmptyState.Description>
              </EmptyState.Header>
              <EmptyState.Content>
                <Button size="sm" variant="secondary" onPress={() => setQuery('')}>
                  Сбросить поиск
                </Button>
              </EmptyState.Content>
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-6 px-4 pb-4">
              {renderSection(
                'Мои схемы',
                owned,
                <p className="text-muted px-1 text-sm">Своих схем пока нет — создайте первую.</p>,
                'tour-planning-mine',
              )}
              {renderSection(
                'Доступные мне',
                shared,
                <p className="text-muted px-1 text-sm">
                  Вам пока не открыли доступ ни к одной чужой схеме.
                </p>,
                'tour-planning-shared',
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
              <Modal.Heading>Новая схема</Modal.Heading>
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
                <TextField className="w-full" name="board-title">
                  <Label>Название схемы</Label>
                  <Input
                    autoFocus
                    fullWidth
                    maxLength={255}
                    placeholder="Например, «Схема согласования»"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </TextField>
                <p className="text-muted mt-3 text-xs">
                  После создания откроется редактор. Участников можно пригласить из шапки схемы.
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
                isDisabled={creating || title.trim() === ''}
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
        <DocumentBoardParticipantsDialog
          isOpen
          author={membersDetail.author}
          me={membersDetail.me}
          participants={membersDetail.participants}
          onOpenChange={(open) => {
            if (!open) setMembersDetail(null);
          }}
          onParticipantsChange={handleParticipantsChange}
        />
      ) : null}
    </div>
  );
}
