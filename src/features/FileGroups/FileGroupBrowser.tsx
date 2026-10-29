'use client';

import {
  ArrowDownToLine,
  CloudArrowUpIn,
  EllipsisVertical,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  House,
  Lock,
  Pencil,
  Persons,
  Picture,
  TrashBin,
} from '@gravity-ui/icons';
import { Button, Chip, Dropdown, Input, Label, Modal, Skeleton, Spinner, TextField } from '@heroui/react';
import { EmptyState, ItemCard, Widget } from '@heroui-pro/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { cn } from '@/lib/utils';

import {
  createFileGroupFolder,
  deleteFileGroup,
  deleteFileGroupFile,
  deleteFileGroupFolder,
  fetchFileGroup,
  renameFileGroup,
  uploadFileGroupFile,
  type FileGroupDetail,
  type FileGroupFileItem,
} from './api';
import { FileGroupMembersDialog } from './FileGroupMembersDialog';
import { FileGroupWritersDialog } from './FileGroupWritersDialog';
import {
  ACCEPTED_EXTENSIONS,
  MAX_FILE_BYTES,
  filesLabel,
  fileActionLabel,
  fileExt,
  fileMetaLine,
  foldersLabel,
  isImageFile,
  isOfficeFile,
  membersLabel,
} from './fileGroupUtils';

const FILE_ICONS = {
  word: FileLetterW,
  excel: FileLetterX,
  slides: FileLetterP,
  pdf: FileText,
  image: Picture,
  other: FileText,
} as const;

function FileTypeIcon({ name, className }: { name: string; className?: string }) {
  const ext = fileExt(name);
  const Icon =
    ext === 'docx' || ext === 'doc'
      ? FILE_ICONS.word
      : ext === 'xlsx' || ext === 'xls'
        ? FILE_ICONS.excel
        : ext === 'pptx' || ext === 'ppt'
          ? FILE_ICONS.slides
          : ext === 'pdf'
            ? FILE_ICONS.pdf
            : isImageFile(name)
              ? FILE_ICONS.image
              : FILE_ICONS.other;
  return <Icon aria-hidden className={className} />;
}

export function FileGroupBrowser({ groupId }: { groupId: number }) {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const folderParam = useSearchParams().get('folder');
  const folderId = folderParam ? Number.parseInt(folderParam, 10) : undefined;
  const currentFolderId = folderId && folderId > 0 ? folderId : undefined;

  const [detail, setDetail] = useState<FileGroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [membersOpen, setMembersOpen] = useState(false);
  const [writersFor, setWritersFor] = useState<FileGroupFileItem | null>(null);
  const [groupNameOpen, setGroupNameOpen] = useState(false);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDetail(await fetchFileGroup(groupId, currentFolderId));
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [currentFolderId, groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = useCallback((next: FileGroupDetail) => setDetail(next), []);

  const openFolder = useCallback(
    (id?: number) => {
      router.push(id ? `/file-groups/${groupId}?folder=${id}` : `/file-groups/${groupId}`);
    },
    [groupId, router],
  );

  const openFile = useCallback(
    (file: FileGroupFileItem) => {
      const url = `/spa/api/file-groups/${groupId}/files/${file.id}/content`;
      if (isImageFile(file.name)) {
        const popup = window.open('about:blank', '_blank');
        void fetchAuthedBlob(url)
          .then((blob) => {
            const objectUrl = URL.createObjectURL(blob);
            if (popup) popup.location.href = objectUrl;
          })
          .catch(() => popup?.close());
        return;
      }
      if (!isOfficeFile(file.name)) {
        void downloadAuthedFile(url, file.name).catch(() => undefined);
        return;
      }
      const folderQuery = currentFolderId ? `?folder=${currentFolderId}` : '';
      router.push(`/file-groups/${groupId}/files/${file.id}/edit${folderQuery}`);
    },
    [currentFolderId, groupId, router],
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const accepted = files.filter((file) => file.size <= MAX_FILE_BYTES);
      if (accepted.length < files.length) {
        toast.error('Файл больше 10 МБ', { description: 'Такие файлы группа не примет.' });
      }
      if (accepted.length === 0) return;
      setUploading(accepted.length);
      try {
        let latest: FileGroupDetail | null = null;
        for (const file of accepted) {
          latest = await uploadFileGroupFile(groupId, file, currentFolderId);
          setUploading((current) => current - 1);
        }
        if (latest) apply(latest);
        toast.success(accepted.length === 1 ? 'Файл загружен' : `Загружено файлов: ${accepted.length}`);
      } catch {
        // apiFetch показывает причину; список перечитаем, если часть файлов дошла
        await load();
      } finally {
        setUploading(0);
      }
    },
    [apply, currentFolderId, groupId, load],
  );

  const handleCreateFolder = useCallback(async () => {
    const value = await promptDialog({
      title: 'Новая папка',
      label: 'Название папки',
      placeholder: 'Например, «Договоры»',
      required: true,
      confirmLabel: 'Создать',
    });
    const name = value?.trim();
    if (!name) return;
    try {
      apply(await createFileGroupFolder(groupId, name, currentFolderId));
      toast.success('Папка создана');
    } catch {
      // apiFetch показывает причину
    }
  }, [apply, currentFolderId, groupId, promptDialog]);

  const handleRenameGroup = useCallback(async () => {
    if (!detail) return;
    const name = groupNameDraft.trim();
    if (!name || name === detail.group.name) {
      setGroupNameOpen(false);
      return;
    }
    setRenaming(true);
    try {
      await renameFileGroup(groupId, name);
      setDetail({ ...detail, group: { ...detail.group, name } });
      setGroupNameOpen(false);
      toast.success('Группа переименована');
    } catch {
      // apiFetch показывает причину
    } finally {
      setRenaming(false);
    }
  }, [detail, groupId, groupNameDraft]);

  const handleDeleteGroup = useCallback(async () => {
    if (!detail) return;
    const ok = await confirmDialog({
      title: `Удалить группу «${detail.group.name}»?`,
      message: 'Вместе с папками и всеми файлами. Отменить это будет нельзя.',
      confirmLabel: 'Удалить группу',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteFileGroup(groupId);
      toast.success('Группа удалена');
      router.push('/file-groups');
    } catch {
      // apiFetch показывает причину
    }
  }, [confirmDialog, detail, groupId, router]);

  const handleDeleteFolder = useCallback(
    async (id: number, name: string) => {
      const ok = await confirmDialog({
        title: `Удалить папку «${name}»?`,
        message: 'Всё, что внутри, тоже удалится.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;
      try {
        apply(await deleteFileGroupFolder(groupId, id));
        toast.success('Папка удалена');
      } catch {
        // apiFetch показывает причину
      }
    },
    [apply, confirmDialog, groupId],
  );

  const handleDeleteFile = useCallback(
    async (file: FileGroupFileItem) => {
      const ok = await confirmDialog({
        title: `Удалить файл «${file.name}»?`,
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;
      try {
        apply(await deleteFileGroupFile(groupId, file.id, currentFolderId));
        toast.success('Файл удалён');
      } catch {
        // apiFetch показывает причину
      }
    },
    [apply, confirmDialog, currentFolderId, groupId],
  );

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!detail?.group.isOwner) return;
    event.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!detail?.group.isOwner) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!detail?.group.isOwner) return;
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    void uploadFiles(Array.from(event.dataTransfer.files));
  };

  const stats = useMemo(() => {
    if (!detail) return null;
    const counts = [foldersLabel(detail.folders.length), filesLabel(detail.files.length)];
    // Внутри папки считаем только её содержимое и подписываем явно, иначе цифры путают.
    return currentFolderId
      ? [membersLabel(detail.members.length), `в папке: ${counts.join(' · ')}`]
      : [membersLabel(detail.members.length), ...counts];
  }, [currentFolderId, detail]);

  if (loading && !detail) {
    return (
      <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-3 p-2 md:p-6">
        <Skeleton className="h-9 w-48 rounded-xl" />
        <Widget className="w-full">
          <Widget.Content className="bg-transparent p-4 shadow-none [box-shadow:none]">
            <div className="flex flex-col gap-2">
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-14 rounded-2xl" />
              ))}
            </div>
          </Widget.Content>
        </Widget>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col p-2 md:p-6">
        <Widget className="w-full">
          <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
            <EmptyState className="py-14">
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <Lock className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Группа недоступна</EmptyState.Title>
                <EmptyState.Description className="max-w-sm text-pretty">
                  Её удалили или доступ закрыли. Попросите создателя пригласить вас снова.
                </EmptyState.Description>
              </EmptyState.Header>
              <EmptyState.Content>
                <Button size="sm" variant="secondary" onPress={() => router.push('/file-groups')}>
                  К группам
                </Button>
              </EmptyState.Content>
            </EmptyState>
          </Widget.Content>
        </Widget>
      </div>
    );
  }

  const owner = detail.group.isOwner;
  const isEmpty = detail.folders.length === 0 && detail.files.length === 0;

  const groupMenu = owner ? (
    <Dropdown>
      <ButtonIcon label="Действия с группой" size="sm" variant="ghost">
        <EllipsisVertical className="size-4" />
      </ButtonIcon>
      <Dropdown.Popover placement="bottom end" className="min-w-[220px]">
        <Dropdown.Menu
          aria-label="Действия с группой"
          onAction={(key) => {
            if (key === 'members') setMembersOpen(true);
            if (key === 'rename') {
              setGroupNameDraft(detail.group.name);
              setGroupNameOpen(true);
            }
            if (key === 'delete') void handleDeleteGroup();
          }}
        >
          <Dropdown.Item id="rename" textValue="Переименовать группу">
            <Pencil className="text-muted size-4 shrink-0" />
            <Label>Переименовать</Label>
          </Dropdown.Item>
          <Dropdown.Item id="members" textValue="Участники">
            <Persons className="text-muted size-4 shrink-0" />
            <Label>Участники</Label>
          </Dropdown.Item>
          <Dropdown.Item id="delete" textValue="Удалить группу" variant="danger">
            <TrashBin className="text-danger size-4 shrink-0" />
            <Label>Удалить группу</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  ) : null;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-3 p-2 pb-6 md:p-6">
      {/* Шапка: кто/что открыто + главные действия */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onPress={() => router.push('/file-groups')}>
            <FolderOpen className="size-4" />
            Все группы
          </Button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-foreground min-w-0 text-xl font-semibold tracking-tight break-words sm:text-2xl">
              {detail.group.name}
            </h1>
            <div className="text-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              {stats?.map((part) => <span key={part}>{part}</span>)}
              <span className="hidden sm:inline">·</span>
              <span className="min-w-0 truncate">
                Создатель: {owner ? 'вы' : detail.group.owner.fullName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button className="shrink-0" size="sm" variant="secondary" onPress={() => setMembersOpen(true)}>
              <Persons className="size-4" />
              Участники
              <Chip color="default" size="sm" variant="soft" className="ms-0.5">
                {detail.members.length}
              </Chip>
            </Button>
            {groupMenu}
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        accept={ACCEPTED_EXTENSIONS}
        className="sr-only"
        multiple
        type="file"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          void uploadFiles(files);
        }}
      />

      {detail.breadcrumbs.length > 0 ? (
        <nav aria-label="Путь по папкам" className="flex flex-wrap items-center gap-1 text-sm">
          <Button size="sm" variant="ghost" className="h-7 px-2" onPress={() => openFolder()}>
            <House className="size-3.5" />
            {detail.group.name}
          </Button>
          {detail.breadcrumbs.map((crumb, index) => {
            const isLast = index === detail.breadcrumbs.length - 1;
            return (
              <span key={crumb.id} className="flex min-w-0 items-center gap-1">
                <span className="text-muted">/</span>
                {isLast ? (
                  <span className="text-foreground min-w-0 truncate px-2 text-sm font-medium">{crumb.name}</span>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 min-w-0 px-2"
                    onPress={() => openFolder(crumb.id)}
                  >
                    <span className="truncate">{crumb.name}</span>
                  </Button>
                )}
              </span>
            );
          })}
        </nav>
      ) : null}

      <div
        className={cn(
          'relative flex min-h-0 w-full flex-col transition-shadow',
          isDragging && 'ring-accent rounded-2xl ring-2 ring-offset-2',
        )}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={(event) => {
          if (owner) event.preventDefault();
        }}
        onDrop={onDrop}
      >
        {isDragging ? (
          <div className="bg-background/85 absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-accent backdrop-blur-sm">
            <CloudArrowUpIn className="text-accent size-8" />
            <p className="text-sm font-medium">Отпустите, чтобы загрузить</p>
            <p className="text-muted text-xs">До 10 МБ на файл</p>
          </div>
        ) : null}

        <Widget className="w-full">
          <Widget.Header className="h-auto min-h-12 flex-wrap gap-2 py-2">
            <Widget.Title className="min-w-0 truncate">
              {currentFolderId ? detail.breadcrumbs.at(-1)?.name ?? 'Папка' : 'Содержимое группы'}
            </Widget.Title>
            {owner && !isEmpty ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onPress={() => void handleCreateFolder()}>
                  <FolderPlus className="size-4" />
                  Папка
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isDisabled={uploading > 0}
                  isPending={uploading > 0}
                  onPress={() => fileInputRef.current?.click()}
                >
                  <CloudArrowUpIn className="size-4" />
                  Загрузить файл
                </Button>
              </div>
            ) : null}
          </Widget.Header>

          <Widget.Content className="bg-transparent p-0 pt-0 shadow-none [box-shadow:none]">
            {uploading > 0 ? (
              <div className="border-border bg-surface-secondary/60 mx-4 mb-3 flex items-center gap-2 rounded-xl border px-3 py-2">
                <Spinner color="accent" size="sm" />
                <span className="text-sm">Загружаем файлов: {uploading}</span>
              </div>
            ) : null}

            {isEmpty ? (
              <EmptyState className="px-4 py-12">
                <EmptyState.Header>
                  <EmptyState.Media variant="icon">
                    <Folder className="size-6" />
                  </EmptyState.Media>
                  <EmptyState.Title>
                    {currentFolderId ? 'Папка пустая' : 'В группе пока ничего нет'}
                  </EmptyState.Title>
                  <EmptyState.Description className="max-w-sm text-pretty">
                    {owner
                      ? 'Загрузите файл или создайте папку. Файлы до 10 МБ: Word, Excel, PowerPoint, PDF, картинки и архивы.'
                      : 'Создатель ещё не добавил сюда файлы. Как только появятся — увидите их здесь.'}
                  </EmptyState.Description>
                </EmptyState.Header>
                {owner ? (
                  <EmptyState.Content className="flex-row flex-wrap justify-center gap-2">
                    <Button size="sm" variant="primary" onPress={() => fileInputRef.current?.click()}>
                      <CloudArrowUpIn className="size-4" />
                      Загрузить файл
                    </Button>
                    <Button size="sm" variant="secondary" onPress={() => void handleCreateFolder()}>
                      <FolderPlus className="size-4" />
                      Создать папку
                    </Button>
                  </EmptyState.Content>
                ) : null}
              </EmptyState>
            ) : (
              <div className="flex flex-col gap-4 px-4 pb-4">
                {detail.folders.length > 0 ? (
                  <section className="flex flex-col gap-2">
                    <h2 className="text-muted text-xs font-medium tracking-wide uppercase">
                      Папки · {detail.folders.length}
                    </h2>
                    <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                      {detail.folders.map((folder) => (
                        <li key={folder.id} className="min-w-0">
                          <ItemCard
                            className="relative min-w-0 hover:bg-surface-tertiary"
                            variant="secondary"
                          >
                            <ItemCard.Icon>
                              <Folder />
                            </ItemCard.Icon>
                            <ItemCard.Content className="min-w-0">
                              <ItemCard.Title className="max-w-full">
                                <button
                                  className="block w-full truncate text-left after:absolute after:inset-0 after:rounded-2xl"
                                  type="button"
                                  onClick={() => openFolder(folder.id)}
                                >
                                  {folder.name}
                                </button>
                              </ItemCard.Title>
                            </ItemCard.Content>
                            <ItemCard.Action className="relative z-10">
                              {owner ? (
                                <Dropdown>
                                  <ButtonIcon
                                    label={`Действия с папкой «${folder.name}»`}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    <EllipsisVertical className="size-4" />
                                  </ButtonIcon>
                                  <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
                                    <Dropdown.Menu
                                      aria-label={`Действия с папкой «${folder.name}»`}
                                      onAction={(key) => {
                                        if (key === 'open') openFolder(folder.id);
                                        if (key === 'delete') void handleDeleteFolder(folder.id, folder.name);
                                      }}
                                    >
                                      <Dropdown.Item id="open" textValue="Открыть">
                                        <FolderOpen className="text-muted size-4 shrink-0" />
                                        <Label>Открыть</Label>
                                      </Dropdown.Item>
                                      <Dropdown.Item id="delete" textValue="Удалить папку" variant="danger">
                                        <TrashBin className="text-danger size-4 shrink-0" />
                                        <Label>Удалить папку</Label>
                                      </Dropdown.Item>
                                    </Dropdown.Menu>
                                  </Dropdown.Popover>
                                </Dropdown>
                              ) : (
                                <FolderOpen className="text-muted size-4" />
                              )}
                            </ItemCard.Action>
                          </ItemCard>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {detail.files.length > 0 ? (
                  <section className="flex flex-col gap-2">
                    <h2 className="text-muted text-xs font-medium tracking-wide uppercase">
                      Файлы · {detail.files.length}
                    </h2>
                    <ul className="flex flex-col gap-2">
                      {detail.files.map((file) => (
                        <li key={file.id} className="min-w-0">
                          <ItemCard className="min-w-0 flex-wrap gap-3" variant="outline">
                            <ItemCard.Icon className="bg-surface-secondary">
                              <FileTypeIcon name={file.name} className="size-4" />
                            </ItemCard.Icon>
                            <ItemCard.Content className="min-w-0 flex-1">
                              <ItemCard.Title className="max-w-full">
                                <span className="block truncate" title={file.name}>
                                  {file.name}
                                </span>
                              </ItemCard.Title>
                              <ItemCard.Description className="max-w-full">
                                <span className="block truncate">{fileMetaLine(file)}</span>
                              </ItemCard.Description>
                            </ItemCard.Content>
                            <ItemCard.Action className="flex shrink-0 items-center gap-1">
                              <Button
                                size="sm"
                                variant="secondary"
                                aria-label={`${fileActionLabel(file)}: ${file.name}`}
                                onPress={() => openFile(file)}
                              >
                                {isOfficeFile(file.name) && file.canWrite ? (
                                  <Pencil className="size-3.5" />
                                ) : isImageFile(file.name) ? (
                                  <Picture className="size-3.5" />
                                ) : (
                                  <ArrowDownToLine className="size-3.5" />
                                )}
                                <span className="hidden sm:inline">{fileActionLabel(file)}</span>
                              </Button>
                              {owner ? (
                                <Dropdown>
                                  <ButtonIcon
                                    label={`Действия с файлом «${file.name}»`}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    <EllipsisVertical className="size-4" />
                                  </ButtonIcon>
                                  <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
                                    <Dropdown.Menu
                                      aria-label={`Действия с файлом «${file.name}»`}
                                      onAction={(key) => {
                                        if (key === 'writers') setWritersFor(file);
                                        if (key === 'delete') void handleDeleteFile(file);
                                      }}
                                    >
                                      {isOfficeFile(file.name) ? (
                                        <Dropdown.Item id="writers" textValue="Права записи">
                                          <Pencil className="text-muted size-4 shrink-0" />
                                          <Label>Права записи</Label>
                                        </Dropdown.Item>
                                      ) : null}
                                      <Dropdown.Item id="delete" textValue="Удалить файл" variant="danger">
                                        <TrashBin className="text-danger size-4 shrink-0" />
                                        <Label>Удалить файл</Label>
                                      </Dropdown.Item>
                                    </Dropdown.Menu>
                                  </Dropdown.Popover>
                                </Dropdown>
                              ) : null}
                            </ItemCard.Action>
                          </ItemCard>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {owner ? (
                  <button
                    className="text-muted hover:border-accent hover:text-accent hidden items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-4 text-sm transition-colors sm:flex"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <CloudArrowUpIn className="size-4" />
                    Перетащите файлы сюда или нажмите, чтобы выбрать · до 10 МБ
                  </button>
                ) : null}
              </div>
            )}
          </Widget.Content>
        </Widget>
      </div>

      <FileGroupMembersDialog
        detail={detail}
        folderId={currentFolderId}
        groupId={groupId}
        isOpen={membersOpen}
        onChanged={apply}
        onOpenChange={setMembersOpen}
      />

      <FileGroupWritersDialog
        detail={detail}
        file={writersFor}
        folderId={currentFolderId}
        groupId={groupId}
        onOpenChange={(open) => {
          if (!open) setWritersFor(null);
        }}
        onSaved={apply}
      />

      <Modal.Backdrop isOpen={groupNameOpen} onOpenChange={setGroupNameOpen}>
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Название группы</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <TextField className="w-full" name="file-group-rename">
                <Label>Название</Label>
                <Input
                  autoFocus
                  fullWidth
                  maxLength={255}
                  value={groupNameDraft}
                  onChange={(event) => setGroupNameDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void handleRenameGroup();
                    }
                  }}
                />
              </TextField>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onPress={() => setGroupNameOpen(false)}>
                Отмена
              </Button>
              <Button
                variant="primary"
                isDisabled={renaming || groupNameDraft.trim() === ''}
                isPending={renaming}
                onPress={() => void handleRenameGroup()}
              >
                Сохранить
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
