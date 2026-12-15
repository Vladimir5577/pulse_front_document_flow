'use client';

import {
  ArrowDownToLine,
  ArrowUpRightFromSquare,
  ChevronRight,
  Copy,
  EllipsisVertical,
  Eye,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  FileZipper,
  Folder,
  FolderArrowRight,
  FolderOpen,
  Link,
  Lock,
  Pencil,
  Persons,
  Picture,
  Text,
  TrashBin,
} from '@gravity-ui/icons';
import { Checkbox, Dropdown, Label, Separator } from '@heroui/react';
import { ItemCard } from '@heroui-pro/react';
import { useEffect, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DiagramIcon } from '@/components/Icons/DiagramIcon';
import { copyTextToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/utils';

import type { FileGroupFileItem, FileGroupFolderItem } from './api';
import { fileGroupFileLinkUrl, fileGroupFolderUrl } from './buildFileGroupContextMenu';
import {
  FILE_CARD_DRAG,
  fileKey,
  folderKey,
  fileAccessLabel,
  fileActionLabel,
  fileKind,
  fileMetaLine,
  fileTypeLabel,
  filesLabel,
  foldersLabel,
  formatFileSize,
  isEditableFile,
  isImageFile,
  isPreviewableOfficeFile,
  type FileGroupContentView,
  type FileGroupSort,
  type FileGroupSortKey,
} from './fileGroupUtils';

const FILE_ICONS = {
  diagram: { Icon: DiagramIcon, className: 'text-violet-600' },
  word: { Icon: FileLetterW, className: 'text-blue-600' },
  excel: { Icon: FileLetterX, className: 'text-emerald-600' },
  slides: { Icon: FileLetterP, className: 'text-orange-500' },
  pdf: { Icon: FileText, className: 'text-danger' },
  image: { Icon: Picture, className: 'text-accent' },
  archive: { Icon: FileZipper, className: 'text-warning' },
  other: { Icon: FileText, className: 'text-muted' },
} as const;

type FolderStats = { folders: number; files: number };

type FileGroupContentProps = {
  groupId: number;
  view: FileGroupContentView;
  sort: FileGroupSort;
  folders: FileGroupFolderItem[];
  files: FileGroupFileItem[];
  folderStats: Map<number, FolderStats>;
  /** Путь к папке (`Договоры / 2026`), передаётся при поиске по всему каталогу. */
  folderPaths?: Map<number, string>;
  owner: boolean;
  personal?: boolean;
  personalGroupAvailable?: boolean;
  canCopyFiles?: boolean;
  canCopyFolders?: boolean;
  highlightedFileId: number | null;
  contextTargetKey?: string | null;
  multiSelect?: boolean;
  pickedKeys?: string[];
  onPick?: (key: string) => void;
  movingFileIds?: number[];
  movingFolderIds?: number[];
  isTransferring?: boolean;
  canDropOnFolder?: (folderId: number) => boolean;
  onSortKey: (key: FileGroupSortKey) => void;
  onOpenFolder: (folderId: number) => void;
  onFolderContextMenu?: (folder: FileGroupFolderItem, event: MouseEvent<HTMLElement>) => void;
  onToPersonalFolder?: (folder: FileGroupFolderItem) => void;
  onCopyFolder?: (folder: FileGroupFolderItem) => void;
  onMoveFolder?: (folder: FileGroupFolderItem) => void;
  onRenameFolder: (folderId: number, name: string) => void;
  onDeleteFolder: (folderId: number, name: string) => void;
  onOpenFile: (file: FileGroupFileItem) => void;
  onFileContextMenu?: (file: FileGroupFileItem, event: MouseEvent<HTMLElement>) => void;
  onPreviewFile?: (file: FileGroupFileItem) => void;
  onDownloadFile: (file: FileGroupFileItem) => void;
  onToPersonalFile?: (file: FileGroupFileItem) => void;
  onCopyFile?: (file: FileGroupFileItem) => void;
  onMoveFile?: (file: FileGroupFileItem) => void;
  onRenameFile: (file: FileGroupFileItem) => void;
  onDeleteFile: (file: FileGroupFileItem) => void;
  onWriters: (file: FileGroupFileItem) => void;
  onFileDragStart: (file: FileGroupFileItem, event: DragEvent<HTMLElement>) => void;
  onFolderDragStart?: (folder: FileGroupFolderItem, event: DragEvent<HTMLElement>) => void;
  onFileDragEnd: () => void;
  onDropOnFolder: (folderId: number, event: DragEvent<HTMLElement>) => void;
};

function folderSubtitle(stats?: FolderStats): string {
  if (!stats || (stats.folders === 0 && stats.files === 0)) return 'Пусто';
  const parts: string[] = [];
  if (stats.folders > 0) parts.push(foldersLabel(stats.folders));
  if (stats.files > 0) parts.push(filesLabel(stats.files));
  return parts.join(' · ');
}

function PickBox({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <span
      className="inline-flex shrink-0"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <Checkbox
        aria-label={label}
        isSelected={checked}
        variant="primary"
        onChange={onToggle}
      >
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
        </Checkbox.Content>
      </Checkbox>
    </span>
  );
}

function FileGlyph({ name, className }: { name: string; className?: string }) {
  const { Icon, className: colorClass } = FILE_ICONS[fileKind(name)];
  return <Icon aria-hidden className={cn('shrink-0', colorClass, className)} />;
}

function FolderMenu({
  groupId,
  folderId,
  name,
  owner,
  personal = false,
  personalGroupAvailable = false,
  canCopy = false,
  onOpen,
  onToPersonal,
  onCopy,
  onMove,
  onRename,
  onDelete,
}: {
  groupId: number;
  folderId: number;
  name: string;
  owner: boolean;
  personal?: boolean;
  personalGroupAvailable?: boolean;
  canCopy?: boolean;
  onOpen: () => void;
  onToPersonal?: () => void;
  onCopy?: () => void;
  onMove?: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const showToPersonal = !personal && personalGroupAvailable && onToPersonal != null;
  const showCopy = canCopy && onCopy != null;
  const showMove = owner && onMove != null;
  const showCopyLink = !personal;
  const hasDomainSection = showToPersonal || showCopy || showMove || owner;
  const folderUrl = fileGroupFolderUrl({ id: groupId, personal }, folderId);

  return (
    <div
      className="inline-flex shrink-0"
      onClick={(event) => event.stopPropagation()}
      onDragStart={(event) => event.stopPropagation()}
    >
      <Dropdown>
        <ButtonIcon label={`Действия с папкой «${name}»`} size="sm" variant="ghost">
          <EllipsisVertical className="size-4" />
        </ButtonIcon>
        <Dropdown.Popover placement="bottom end" className="min-w-[220px]">
          <Dropdown.Menu
            aria-label={`Действия с папкой «${name}»`}
            onAction={(key) => {
              if (key === 'open') onOpen();
              if (key === 'open-new-tab') {
                window.open(folderUrl, '_blank', 'noopener,noreferrer');
              }
              if (key === 'to-personal') onToPersonal?.();
              if (key === 'copy-to') onCopy?.();
              if (key === 'move-to') onMove?.();
              if (key === 'rename') onRename();
              if (key === 'copy-link') {
                void copyTextToClipboard(
                  `${window.location.origin}${folderUrl}`,
                  'Ссылка на папку скопирована',
                );
              }
              if (key === 'delete') onDelete();
            }}
          >
            <Dropdown.Item id="open" textValue="Открыть">
              <FolderOpen className="text-muted size-4 shrink-0" />
              <Label>Открыть</Label>
            </Dropdown.Item>
            <Dropdown.Item id="open-new-tab" textValue="Открыть в новой вкладке">
              <ArrowUpRightFromSquare className="text-muted size-4 shrink-0" />
              <Label>Открыть в новой вкладке</Label>
            </Dropdown.Item>
            {hasDomainSection ? <Separator /> : null}
            {showToPersonal ? (
              <Dropdown.Item id="to-personal" textValue="В «Мои файлы»">
                <Lock className="text-muted size-4 shrink-0" />
                <Label>В «Мои файлы»</Label>
              </Dropdown.Item>
            ) : null}
            {showCopy ? (
              <Dropdown.Item id="copy-to" textValue="Копировать в…">
                <Copy className="text-muted size-4 shrink-0" />
                <Label>Копировать в…</Label>
              </Dropdown.Item>
            ) : null}
            {showMove ? (
              <Dropdown.Item id="move-to" textValue="Переместить в…">
                <FolderArrowRight className="text-muted size-4 shrink-0" />
                <Label>Переместить в…</Label>
              </Dropdown.Item>
            ) : null}
            {owner ? (
              <Dropdown.Item id="rename" textValue="Переименовать">
                <Pencil className="text-muted size-4 shrink-0" />
                <Label>Переименовать</Label>
              </Dropdown.Item>
            ) : null}
            {showCopyLink ? <Separator /> : null}
            {showCopyLink ? (
              <Dropdown.Item id="copy-link" textValue="Копировать ссылку">
                <Link className="text-muted size-4 shrink-0" />
                <Label>Копировать ссылку</Label>
              </Dropdown.Item>
            ) : null}
            {owner ? <Separator /> : null}
            {owner ? (
              <Dropdown.Item id="delete" textValue="Удалить папку" variant="danger">
                <TrashBin className="text-danger size-4 shrink-0" />
                <Label>Удалить папку</Label>
              </Dropdown.Item>
            ) : null}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </div>
  );
}

function FileMenu({
  groupId,
  file,
  owner,
  personal = false,
  personalGroupAvailable = false,
  canCopy = false,
  compact = false,
  onOpen,
  onPreview,
  onDownload,
  onToPersonal,
  onCopy,
  onMove,
  onRename,
  onWriters,
  onDelete,
}: {
  groupId: number;
  file: FileGroupFileItem;
  owner: boolean;
  personal?: boolean;
  personalGroupAvailable?: boolean;
  canCopy?: boolean;
  /** В сетке плиток все действия в одном выпадающем меню, чтобы не перекрывать карточку рядом кнопок. */
  compact?: boolean;
  onOpen: () => void;
  onPreview?: () => void;
  onDownload: () => void;
  onToPersonal?: () => void;
  onCopy?: () => void;
  onMove?: () => void;
  onRename: () => void;
  onWriters: () => void;
  onDelete: () => void;
}) {
  const editable = isEditableFile(file.name);
  const image = isImageFile(file.name);
  const canPreviewOffice = onPreview != null && isPreviewableOfficeFile(file.name);
  const canRename = owner || file.canRename === true;

  // Основное действие: просмотр (для офисных/PDF без редактирования или отдельно глазком), правка, скачивание.
  const primaryIsEdit = editable && file.canWrite;
  const primaryIsPreview = !primaryIsEdit && canPreviewOffice;
  const showSeparatePreviewButton = primaryIsEdit && canPreviewOffice;
  const handlePrimary = primaryIsPreview ? onPreview : onOpen;
  const primaryLabel = primaryIsPreview
    ? `Просмотреть: ${file.name}`
    : `${fileActionLabel(file)}: ${file.name}`;
  const hasSeparateDownload = editable || image || canPreviewOffice;

  const showPreviewInMenu = canPreviewOffice && compact;
  const showOpenInMenu = compact && (primaryIsEdit || (!canPreviewOffice && (editable || image)));
  const showOpenNewTabInMenu = editable;
  const showDownloadInMenu = compact;
  const showToPersonalInMenu = !personal && personalGroupAvailable && onToPersonal != null;
  const showCopyInMenu = canCopy && onCopy != null;
  const showMoveInMenu = owner && onMove != null;
  const showWritersInMenu = owner && !personal && editable;
  const showCopyLinkInMenu = !personal;

  const hasPrimarySection =
    showPreviewInMenu || showOpenInMenu || showOpenNewTabInMenu || showDownloadInMenu;
  const hasDomainSection =
    showToPersonalInMenu || showCopyInMenu || showMoveInMenu || canRename || showWritersInMenu;
  const hasAboveCopyLink = hasPrimarySection || hasDomainSection;
  const hasAboveDelete = hasAboveCopyLink || showCopyLinkInMenu;

  const hasMenu = hasAboveDelete || owner;

  const folderQuery = file.folderId != null ? `?folder=${file.folderId}` : '';
  const editorUrl = `/file-groups/${groupId}/files/${file.id}/edit${folderQuery}`;
  const fileUrl = fileGroupFileLinkUrl({ id: groupId, personal }, file);

  return (
    <div
      className="flex shrink-0 items-center gap-0.5"
      onClick={(event) => event.stopPropagation()}
      onDragStart={(event) => event.stopPropagation()}
    >
      {!compact ? (
        <>
          {showSeparatePreviewButton ? (
            <ButtonIcon
              label={`Просмотреть: ${file.name}`}
              size="sm"
              variant="ghost"
              onPress={onPreview}
            >
              <Eye className="size-3.5" />
            </ButtonIcon>
          ) : null}
          <ButtonIcon
            label={primaryLabel}
            size="sm"
            variant="ghost"
            onPress={handlePrimary}
          >
            {primaryIsEdit ? (
              <Pencil className="size-3.5" />
            ) : primaryIsPreview || editable ? (
              <Eye className="size-3.5" />
            ) : image ? (
              <Picture className="size-3.5" />
            ) : (
              <ArrowDownToLine className="size-3.5" />
            )}
          </ButtonIcon>
          {hasSeparateDownload ? (
            <ButtonIcon
              label={`Скачать: ${file.name}`}
              size="sm"
              variant="ghost"
              onPress={onDownload}
            >
              <ArrowDownToLine className="size-3.5" />
            </ButtonIcon>
          ) : null}
        </>
      ) : null}
      {hasMenu ? (
        <Dropdown>
          <ButtonIcon label={`Действия с файлом «${file.name}»`} size="sm" variant="ghost">
            <EllipsisVertical className="size-4" />
          </ButtonIcon>
          <Dropdown.Popover placement="bottom end" className="min-w-[220px]">
            <Dropdown.Menu
              aria-label={`Действия с файлом «${file.name}»`}
              onAction={(key) => {
                if (key === 'preview') onPreview?.();
                if (key === 'open') onOpen();
                if (key === 'open-new-tab') {
                  window.open(editorUrl, '_blank', 'noopener,noreferrer');
                }
                if (key === 'download') onDownload();
                if (key === 'to-personal') onToPersonal?.();
                if (key === 'copy-to') onCopy?.();
                if (key === 'move-to') onMove?.();
                if (key === 'rename') onRename();
                if (key === 'writers') onWriters();
                if (key === 'copy-link') {
                  void copyTextToClipboard(
                    `${window.location.origin}${fileUrl}`,
                    'Ссылка на файл скопирована',
                  );
                }
                if (key === 'delete') onDelete();
              }}
            >
              {showPreviewInMenu ? (
                <Dropdown.Item id="preview" textValue="Просмотреть">
                  <Eye className="text-muted size-4 shrink-0" />
                  <Label>Просмотреть</Label>
                </Dropdown.Item>
              ) : null}
              {showOpenInMenu ? (
                <Dropdown.Item id="open" textValue={fileActionLabel(file)}>
                  {primaryIsEdit ? (
                    <Pencil className="text-muted size-4 shrink-0" />
                  ) : image ? (
                    <Picture className="text-muted size-4 shrink-0" />
                  ) : (
                    <Eye className="text-muted size-4 shrink-0" />
                  )}
                  <Label>{fileActionLabel(file)}</Label>
                </Dropdown.Item>
              ) : null}
              {showOpenNewTabInMenu ? (
                <Dropdown.Item id="open-new-tab" textValue="Открыть в новой вкладке">
                  <ArrowUpRightFromSquare className="text-muted size-4 shrink-0" />
                  <Label>Открыть в новой вкладке</Label>
                </Dropdown.Item>
              ) : null}
              {showDownloadInMenu ? (
                <Dropdown.Item id="download" textValue="Скачать">
                  <ArrowDownToLine className="text-muted size-4 shrink-0" />
                  <Label>Скачать</Label>
                </Dropdown.Item>
              ) : null}
              {hasPrimarySection && hasDomainSection ? <Separator /> : null}
              {showToPersonalInMenu ? (
                <Dropdown.Item id="to-personal" textValue="В «Мои файлы»">
                  <Lock className="text-muted size-4 shrink-0" />
                  <Label>В «Мои файлы»</Label>
                </Dropdown.Item>
              ) : null}
              {showCopyInMenu ? (
                <Dropdown.Item id="copy-to" textValue="Копировать в…">
                  <Copy className="text-muted size-4 shrink-0" />
                  <Label>Копировать в…</Label>
                </Dropdown.Item>
              ) : null}
              {showMoveInMenu ? (
                <Dropdown.Item id="move-to" textValue="Переместить в…">
                  <FolderArrowRight className="text-muted size-4 shrink-0" />
                  <Label>Переместить в…</Label>
                </Dropdown.Item>
              ) : null}
              {canRename ? (
                <Dropdown.Item id="rename" textValue="Переименовать">
                  <Text className="text-muted size-4 shrink-0" />
                  <Label>Переименовать</Label>
                </Dropdown.Item>
              ) : null}
              {showWritersInMenu ? (
                <Dropdown.Item id="writers" textValue="Права записи">
                  <Persons className="text-muted size-4 shrink-0" />
                  <Label>Права записи</Label>
                </Dropdown.Item>
              ) : null}
              {showCopyLinkInMenu && hasAboveCopyLink ? <Separator /> : null}
              {showCopyLinkInMenu ? (
                <Dropdown.Item id="copy-link" textValue="Копировать ссылку">
                  <Link className="text-muted size-4 shrink-0" />
                  <Label>Копировать ссылку</Label>
                </Dropdown.Item>
              ) : null}
              {owner && hasAboveDelete ? <Separator /> : null}
              {owner ? (
                <Dropdown.Item id="delete" textValue="Удалить файл" variant="danger">
                  <TrashBin className="text-danger size-4 shrink-0" />
                  <Label>Удалить файл</Label>
                </Dropdown.Item>
              ) : null}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      ) : null}
    </div>
  );
}

function FilePreview({ file, tile }: { file: FileGroupFileItem; tile?: 'md' | 'lg' }) {
  if (file.previewUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- imgproxy URL, как у закупок
      <img
        src={file.previewUrl}
        alt=""
        className={cn(
          'rounded-lg object-cover',
          tile === 'lg' ? 'size-10' : tile === 'md' ? 'size-7' : 'size-5',
        )}
      />
    );
  }
  return (
    <FileGlyph
      name={file.name}
      className={tile === 'lg' ? 'size-10' : tile === 'md' ? 'size-7' : 'size-5'}
    />
  );
}

export function FileGroupContent({
  groupId,
  view,
  sort,
  folders,
  files,
  folderStats,
  folderPaths,
  owner,
  personal = false,
  personalGroupAvailable = false,
  canCopyFiles = false,
  canCopyFolders = false,
  highlightedFileId,
  contextTargetKey = null,
  multiSelect = false,
  pickedKeys = [],
  onPick,
  movingFileIds = [],
  movingFolderIds = [],
  isTransferring = false,
  canDropOnFolder,
  onSortKey,
  onOpenFolder,
  onFolderContextMenu,
  onToPersonalFolder,
  onCopyFolder,
  onMoveFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenFile,
  onFileContextMenu,
  onPreviewFile,
  onDownloadFile,
  onToPersonalFile,
  onCopyFile,
  onMoveFile,
  onRenameFile,
  onDeleteFile,
  onWriters,
  onFileDragStart,
  onFolderDragStart,
  onFileDragEnd,
  onDropOnFolder,
}: FileGroupContentProps) {
  const [dropFolderId, setDropFolderId] = useState<number | null>(null);

  useEffect(() => {
    const clearDrop = () => {
      setDropFolderId(null);
    };
    window.addEventListener('dragend', clearDrop);
    return () => {
      window.removeEventListener('dragend', clearDrop);
    };
  }, []);

  const picked = new Set(pickedKeys);
  const folderDraggable = owner || canCopyFolders;
  const fileDraggable = owner || canCopyFiles;
  const showFolderMenu = owner || !personal || canCopyFolders;

  const openFolder = (folderId: number) => {
    if (multiSelect) {
      onPick?.(folderKey(folderId));
      return;
    }
    onOpenFolder(folderId);
  };

  const clickFileTitle = (file: FileGroupFileItem) => {
    if (multiSelect) {
      onPick?.(fileKey(file.id));
      return;
    }
    if (onPreviewFile && isPreviewableOfficeFile(file.name)) {
      onPreviewFile(file);
      return;
    }
    onOpenFile(file);
  };

  const pickedClass = (key: string) =>
    multiSelect && picked.has(key) && 'bg-accent/10';

  const pickBox = (key: string, label: string) =>
    multiSelect ? (
      <PickBox checked={picked.has(key)} label={label} onToggle={() => onPick?.(key)} />
    ) : null;

  const folderDrag = (folderId: number) => ({
    onDragEnter: (event: DragEvent<HTMLElement>) => {
      if (!owner || isTransferring || !event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
      if (canDropOnFolder && !canDropOnFolder(folderId)) return;
      event.preventDefault();
      event.stopPropagation();
      setDropFolderId(folderId);
    },
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!owner || isTransferring || !event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
      if (canDropOnFolder && !canDropOnFolder(folderId)) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      setDropFolderId(folderId);
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      if (next instanceof Node && event.currentTarget.contains(next)) return;
      setDropFolderId((current) => (current === folderId ? null : current));
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (!owner || isTransferring || !event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
      if (canDropOnFolder && !canDropOnFolder(folderId)) {
        event.preventDefault();
        event.stopPropagation();
        setDropFolderId(null);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setDropFolderId(null);
      onDropOnFolder(folderId, event);
    },
  });

  if (view === 'table') {
    return (
      <div className="min-w-0 overflow-x-auto px-3 pb-2 pt-3 md:px-4">
        <table className="w-full min-w-[540px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-muted text-left text-xs">
              {multiSelect ? <th className="w-10 px-2 py-1.5" /> : null}
              <SortHeader
                className="w-full"
                label="Имя"
                active={sort.key === 'name'}
                dir={sort.dir}
                onPress={() => onSortKey('name')}
              />
              <SortHeader
                className="w-20 whitespace-nowrap"
                label="Тип"
                active={sort.key === 'type'}
                dir={sort.dir}
                onPress={() => onSortKey('type')}
              />
              <SortHeader
                className="w-28 whitespace-nowrap"
                label="Размер"
                active={sort.key === 'size'}
                dir={sort.dir}
                onPress={() => onSortKey('size')}
              />
              {!personal ? <th className="w-32 px-2 py-1.5 font-medium whitespace-nowrap">Доступ</th> : null}
              <th className="w-28 px-2 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {folders.map((folder) => {
              const parentPath = folder.parentId != null ? folderPaths?.get(folder.parentId) : undefined;
              return (
                <tr
                  key={`f-${folder.id}`}
                  className={cn(
                    'hover:bg-surface-secondary/50 group cursor-pointer',
                    folderDraggable && 'active:cursor-grabbing',
                    dropFolderId === folder.id && 'bg-accent/15 ring-accent ring-2 ring-inset',
                    pickedClass(folderKey(folder.id)),
                    contextTargetKey === folderKey(folder.id) && 'bg-accent/10 ring-accent/50 ring-1 ring-inset',
                    movingFolderIds.includes(folder.id) && 'pointer-events-none opacity-40',
                  )}
                  draggable={folderDraggable}
                  onClick={() => openFolder(folder.id)}
                  onContextMenu={
                    onFolderContextMenu
                      ? (event) => onFolderContextMenu(folder, event)
                      : undefined
                  }
                  onDragEnd={folderDraggable ? onFileDragEnd : undefined}
                  onDragStart={
                    folderDraggable && onFolderDragStart
                      ? (event) => onFolderDragStart(folder, event)
                      : undefined
                  }
                  {...folderDrag(folder.id)}
                >
                  {multiSelect ? (
                    <td className="border-separator/40 border-t px-2 py-1.5" onClick={(event) => event.stopPropagation()}>
                      {pickBox(folderKey(folder.id), `Выбрать папку «${folder.name}»`)}
                    </td>
                  ) : null}
                  <td className="border-separator/40 max-w-0 border-t px-2 py-1.5">
                    <div className="flex min-w-0 items-center gap-2 text-left" title={folder.name}>
                      <Folder className="text-accent size-5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium leading-5 underline-offset-2 group-hover:underline">
                          {folder.name}
                        </span>
                        {parentPath ? (
                          <span className="text-muted block truncate text-xs">{parentPath}</span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="border-separator/40 text-muted border-t px-2 py-1.5 whitespace-nowrap">Папка</td>
                  <td className="border-separator/40 text-muted border-t px-2 py-1.5 whitespace-nowrap">
                    {folderSubtitle(folderStats.get(folder.id))}
                  </td>
                  {!personal ? <td className="border-separator/40 text-muted border-t px-2 py-1.5">—</td> : null}
                  <td
                    className="border-separator/40 border-t px-2 py-1 text-end whitespace-nowrap"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {showFolderMenu ? (
                      <FolderMenu
                        canCopy={canCopyFolders}
                        folderId={folder.id}
                        groupId={groupId}
                        name={folder.name}
                        owner={owner}
                        personal={personal}
                        personalGroupAvailable={personalGroupAvailable}
                        onCopy={onCopyFolder ? () => onCopyFolder(folder) : undefined}
                        onDelete={() => onDeleteFolder(folder.id, folder.name)}
                        onMove={onMoveFolder ? () => onMoveFolder(folder) : undefined}
                        onOpen={() => onOpenFolder(folder.id)}
                        onRename={() => onRenameFolder(folder.id, folder.name)}
                        onToPersonal={
                          onToPersonalFolder ? () => onToPersonalFolder(folder) : undefined
                        }
                      />
                    ) : (
                      <ChevronRight className="text-muted ms-auto size-4" />
                    )}
                  </td>
                </tr>
              );
            })}
            {files.map((file) => {
              const fileLocation = file.folderId != null ? folderPaths?.get(file.folderId) : undefined;
              return (
                <tr
                  key={`d-${file.id}`}
                  className={cn(
                    'hover:bg-surface-secondary/40 group cursor-pointer',
                    fileDraggable && 'active:cursor-grabbing',
                    highlightedFileId === file.id && 'bg-accent/10',
                    pickedClass(fileKey(file.id)),
                    contextTargetKey === fileKey(file.id) && 'bg-accent/10 ring-accent/50 ring-1 ring-inset',
                    movingFileIds.includes(file.id) && 'pointer-events-none opacity-40',
                  )}
                  draggable={fileDraggable}
                  onClick={() => clickFileTitle(file)}
                  onContextMenu={
                    onFileContextMenu
                      ? (event) => onFileContextMenu(file, event)
                      : undefined
                  }
                  onDragStart={fileDraggable ? (event) => onFileDragStart(file, event) : undefined}
                  onDragEnd={fileDraggable ? onFileDragEnd : undefined}
                >
                  {multiSelect ? (
                    <td className="border-separator/40 border-t px-2 py-1.5" onClick={(event) => event.stopPropagation()}>
                      {pickBox(fileKey(file.id), `Выбрать файл «${file.name}»`)}
                    </td>
                  ) : null}
                  <td className="border-separator/40 max-w-0 border-t px-2 py-1.5">
                    <div
                      className="flex w-full min-w-0 items-center gap-2 text-left"
                      title={file.name}
                    >
                      <FilePreview file={file} />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium leading-5 underline-offset-2 group-hover:underline">
                          {file.name}
                        </span>
                        {fileLocation ? (
                          <span className="text-muted block truncate text-xs">{fileLocation}</span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="border-separator/40 text-muted border-t px-2 py-1.5 whitespace-nowrap">
                    {fileTypeLabel(file.name)}
                  </td>
                  <td className="border-separator/40 text-muted border-t px-2 py-1.5 whitespace-nowrap">
                    {formatFileSize(file.size)}
                  </td>
                  {!personal ? (
                    <td className="border-separator/40 text-muted border-t px-2 py-1.5 whitespace-nowrap">
                      {fileAccessLabel(file)}
                    </td>
                  ) : null}
                  <td
                    className="border-separator/40 border-t px-2 py-1 text-end whitespace-nowrap"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <span className="inline-flex justify-end">
                      <FileMenu
                        canCopy={canCopyFiles}
                        file={file}
                        groupId={groupId}
                        owner={owner}
                        personal={personal}
                        personalGroupAvailable={personalGroupAvailable}
                        onCopy={onCopyFile ? () => onCopyFile(file) : undefined}
                        onDelete={() => onDeleteFile(file)}
                        onDownload={() => onDownloadFile(file)}
                        onMove={onMoveFile ? () => onMoveFile(file) : undefined}
                        onOpen={() => onOpenFile(file)}
                        onPreview={onPreviewFile ? () => onPreviewFile(file) : undefined}
                        onRename={() => onRenameFile(file)}
                        onToPersonal={onToPersonalFile ? () => onToPersonalFile(file) : undefined}
                        onWriters={() => onWriters(file)}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (view === 'icons-md' || view === 'icons-lg') {
    const large = view === 'icons-lg';
    return (
      <ul
        className={cn(
          'grid gap-2 px-3 pt-3 pb-2 md:px-4',
          large
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
            : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6',
        )}
      >
        {folders.map((folder) => {
          const parentPath = folder.parentId != null ? folderPaths?.get(folder.parentId) : undefined;
          const baseSubtitle = folderSubtitle(folderStats.get(folder.id));
          return (
            <li
              key={folder.id}
              className={cn(
                'min-w-0',
                pickedClass(folderKey(folder.id)),
                movingFolderIds.includes(folder.id) && 'pointer-events-none opacity-40',
              )}
              {...folderDrag(folder.id)}
            >
              <IconTile
                title={folder.name}
                subtitle={parentPath ? `${parentPath} · ${baseSubtitle}` : baseSubtitle}
                large={large}
                contextActive={contextTargetKey === folderKey(folder.id)}
                draggable={folderDraggable}
                dropTarget={dropFolderId === folder.id}
                onContextMenu={
                  onFolderContextMenu
                    ? (event) => onFolderContextMenu(folder, event)
                    : undefined
                }
                onDragEnd={folderDraggable ? onFileDragEnd : undefined}
                onDragStart={
                  folderDraggable && onFolderDragStart
                    ? (event) => onFolderDragStart(folder, event)
                    : undefined
                }
                onOpen={() => openFolder(folder.id)}
                mark={pickBox(folderKey(folder.id), `Выбрать папку «${folder.name}»`)}
                icon={<Folder className={cn('text-accent', large ? 'size-10' : 'size-7')} />}
                menu={
                  showFolderMenu ? (
                    <FolderMenu
                      canCopy={canCopyFolders}
                      folderId={folder.id}
                      groupId={groupId}
                      name={folder.name}
                      owner={owner}
                      personal={personal}
                      personalGroupAvailable={personalGroupAvailable}
                      onCopy={onCopyFolder ? () => onCopyFolder(folder) : undefined}
                      onDelete={() => onDeleteFolder(folder.id, folder.name)}
                      onMove={onMoveFolder ? () => onMoveFolder(folder) : undefined}
                      onOpen={() => onOpenFolder(folder.id)}
                      onRename={() => onRenameFolder(folder.id, folder.name)}
                      onToPersonal={
                        onToPersonalFolder ? () => onToPersonalFolder(folder) : undefined
                      }
                    />
                  ) : null
                }
              />
            </li>
          );
        })}
        {files.map((file) => {
          const fileLocation = file.folderId != null ? folderPaths?.get(file.folderId) : undefined;
          const baseMeta = fileMetaLine(file, !personal);
          return (
            <li
              key={file.id}
              className={cn(
                'min-w-0',
                pickedClass(fileKey(file.id)),
                movingFileIds.includes(file.id) && 'pointer-events-none opacity-40',
              )}
            >
              <IconTile
                title={file.name}
                subtitle={fileLocation ? `${baseMeta} · ${fileLocation}` : baseMeta}
                large={large}
                highlighted={highlightedFileId === file.id}
                contextActive={contextTargetKey === fileKey(file.id)}
                draggable={fileDraggable}
                onContextMenu={
                  onFileContextMenu
                    ? (event) => onFileContextMenu(file, event)
                    : undefined
                }
                onOpen={() => clickFileTitle(file)}
                mark={pickBox(fileKey(file.id), `Выбрать файл «${file.name}»`)}
                onDragStart={fileDraggable ? (event) => onFileDragStart(file, event) : undefined}
                onDragEnd={fileDraggable ? onFileDragEnd : undefined}
                icon={<FilePreview file={file} tile={large ? 'lg' : 'md'} />}
                menu={
                  <FileMenu
                    compact
                    canCopy={canCopyFiles}
                    file={file}
                    groupId={groupId}
                    owner={owner}
                    personal={personal}
                    personalGroupAvailable={personalGroupAvailable}
                    onCopy={onCopyFile ? () => onCopyFile(file) : undefined}
                    onDelete={() => onDeleteFile(file)}
                    onDownload={() => onDownloadFile(file)}
                    onMove={onMoveFile ? () => onMoveFile(file) : undefined}
                    onOpen={() => onOpenFile(file)}
                    onPreview={onPreviewFile ? () => onPreviewFile(file) : undefined}
                    onRename={() => onRenameFile(file)}
                    onToPersonal={onToPersonalFile ? () => onToPersonalFile(file) : undefined}
                    onWriters={() => onWriters(file)}
                  />
                }
              />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="flex min-w-0 flex-col gap-2 px-3 pt-3 pb-2 md:px-4">
      {folders.map((folder) => {
        const parentPath = folder.parentId != null ? folderPaths?.get(folder.parentId) : undefined;
        const baseSubtitle = folderSubtitle(folderStats.get(folder.id));
        return (
          <li
            key={folder.id}
            className={cn(
              'min-w-0 cursor-pointer rounded-2xl',
              dropFolderId === folder.id && 'ring-accent ring-2',
              pickedClass(folderKey(folder.id)),
              movingFolderIds.includes(folder.id) && 'pointer-events-none opacity-40',
            )}
            onClick={() => openFolder(folder.id)}
            onContextMenu={
              onFolderContextMenu
                ? (event) => onFolderContextMenu(folder, event)
                : undefined
            }
            {...folderDrag(folder.id)}
          >
            <ItemCard
              className={cn(
                'border-border/70 hover:border-accent/40 hover:bg-surface-secondary/50 group relative w-full min-w-0 cursor-pointer overflow-hidden border transition-colors',
                folderDraggable && 'active:cursor-grabbing',
                contextTargetKey === folderKey(folder.id) && 'border-accent/60 bg-accent/8 ring-accent/40 ring-1',
              )}
              draggable={folderDraggable}
              variant="transparent"
              onDragEnd={folderDraggable ? onFileDragEnd : undefined}
              onDragStart={
                folderDraggable && onFolderDragStart
                  ? (event) => onFolderDragStart(folder, event)
                  : undefined
              }
            >
              {pickBox(folderKey(folder.id), `Выбрать папку «${folder.name}»`)}
              <ItemCard.Icon className="bg-accent/10 text-accent">
                <Folder className="size-5" />
              </ItemCard.Icon>
              <ItemCard.Content className="min-w-0 overflow-hidden">
                <ItemCard.Title className="w-full min-w-0">
                  <span className="block w-full truncate text-left text-sm font-medium leading-5 underline-offset-2 group-hover:underline" title={folder.name}>
                    {folder.name}
                  </span>
                </ItemCard.Title>
                <ItemCard.Description className="w-full min-w-0">
                  <span className="block truncate">
                    {parentPath ? `${parentPath} · ${baseSubtitle}` : baseSubtitle}
                  </span>
                </ItemCard.Description>
              </ItemCard.Content>
              <ItemCard.Action
                className="relative z-10"
                onClick={(event) => event.stopPropagation()}
              >
                {showFolderMenu ? (
                  <FolderMenu
                    canCopy={canCopyFolders}
                    folderId={folder.id}
                    groupId={groupId}
                    name={folder.name}
                    owner={owner}
                    personal={personal}
                    personalGroupAvailable={personalGroupAvailable}
                    onCopy={onCopyFolder ? () => onCopyFolder(folder) : undefined}
                    onDelete={() => onDeleteFolder(folder.id, folder.name)}
                    onMove={onMoveFolder ? () => onMoveFolder(folder) : undefined}
                    onOpen={() => onOpenFolder(folder.id)}
                    onRename={() => onRenameFolder(folder.id, folder.name)}
                    onToPersonal={
                      onToPersonalFolder ? () => onToPersonalFolder(folder) : undefined
                    }
                  />
                ) : (
                  <ChevronRight className="text-muted size-4" />
                )}
              </ItemCard.Action>
            </ItemCard>
          </li>
        );
      })}
      {files.map((file) => {
        const fileLocation = file.folderId != null ? folderPaths?.get(file.folderId) : undefined;
        const baseMeta = fileMetaLine(file, !personal);
        return (
          <li
            key={file.id}
            className="min-w-0"
            onContextMenu={
              onFileContextMenu
                ? (event) => onFileContextMenu(file, event)
                : undefined
            }
          >
            <ItemCard
              className={cn(
                'border-border/70 hover:border-accent/30 hover:bg-surface-secondary/40 group w-full min-w-0 cursor-pointer overflow-hidden border transition-colors',
                fileDraggable && 'active:cursor-grabbing',
                highlightedFileId === file.id && 'ring-accent ring-2',
                pickedClass(fileKey(file.id)),
                contextTargetKey === fileKey(file.id) && 'border-accent/60 bg-accent/8 ring-accent/40 ring-1',
                movingFileIds.includes(file.id) && 'pointer-events-none opacity-40',
              )}
              draggable={fileDraggable}
              variant="transparent"
              onClick={() => clickFileTitle(file)}
              onDragEnd={fileDraggable ? onFileDragEnd : undefined}
              onDragStart={fileDraggable ? (event) => onFileDragStart(file, event) : undefined}
            >
              {pickBox(fileKey(file.id), `Выбрать файл «${file.name}»`)}
              <ItemCard.Icon className="bg-surface-secondary overflow-hidden">
                <FilePreview file={file} />
              </ItemCard.Icon>
              <ItemCard.Content className="min-w-0 overflow-hidden">
                <ItemCard.Title className="w-full min-w-0">
                  <span
                    className="block w-full truncate text-left text-sm font-medium leading-5 underline-offset-2 group-hover:underline"
                    title={file.name}
                  >
                    {file.name}
                  </span>
                </ItemCard.Title>
                <ItemCard.Description className="w-full min-w-0">
                  <span className="block truncate">
                    {fileLocation ? `${baseMeta} · ${fileLocation}` : baseMeta}
                  </span>
                </ItemCard.Description>
              </ItemCard.Content>
              <ItemCard.Action
                className="flex shrink-0 items-center gap-0.5"
                onClick={(event) => event.stopPropagation()}
              >
                <FileMenu
                  canCopy={canCopyFiles}
                  file={file}
                  groupId={groupId}
                  owner={owner}
                  personal={personal}
                  personalGroupAvailable={personalGroupAvailable}
                  onCopy={onCopyFile ? () => onCopyFile(file) : undefined}
                  onDelete={() => onDeleteFile(file)}
                  onDownload={() => onDownloadFile(file)}
                  onMove={onMoveFile ? () => onMoveFile(file) : undefined}
                  onOpen={() => onOpenFile(file)}
                  onPreview={onPreviewFile ? () => onPreviewFile(file) : undefined}
                  onRename={() => onRenameFile(file)}
                  onToPersonal={onToPersonalFile ? () => onToPersonalFile(file) : undefined}
                  onWriters={() => onWriters(file)}
                />
              </ItemCard.Action>
            </ItemCard>
          </li>
        );
      })}
    </ul>
  );
}

function SortHeader({
  label,
  active,
  dir,
  className,
  onPress,
}: {
  label: string;
  active: boolean;
  dir: FileGroupSort['dir'];
  className?: string;
  onPress: () => void;
}) {
  return (
    <th className={cn('px-2 py-1.5 font-medium', className)}>
      <button className={cn('hover:text-foreground inline-flex items-center gap-1', active && 'text-foreground')} type="button" onClick={onPress}>
        {label}
        {active ? <span aria-hidden>{dir === 'asc' ? '↑' : '↓'}</span> : null}
      </button>
    </th>
  );
}

function IconTile({
  title,
  subtitle,
  icon,
  menu,
  mark,
  large,
  highlighted,
  contextActive,
  dropTarget,
  draggable,
  onOpen,
  onContextMenu,
  onDragStart,
  onDragEnd,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  menu: ReactNode;
  mark?: ReactNode;
  large: boolean;
  highlighted?: boolean;
  contextActive?: boolean;
  dropTarget?: boolean;
  draggable?: boolean;
  onOpen: () => void;
  onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
  onDragStart?: (event: DragEvent<HTMLElement>) => void;
  onDragEnd?: () => void;
}) {
  return (
    <div
      className={cn(
        'border-border/70 hover:border-accent/40 hover:bg-surface-secondary/50 group relative flex min-w-0 cursor-pointer flex-col items-center rounded-2xl border px-2 py-3 text-center transition-colors',
        draggable && 'active:cursor-grabbing',
        highlighted && 'ring-accent ring-2',
        contextActive && 'border-accent/60 bg-accent/8 ring-accent/40 ring-1',
        dropTarget && 'border-accent bg-accent/15 ring-accent ring-2',
      )}
      draggable={draggable}
      onContextMenu={onContextMenu}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <button className="flex w-full min-w-0 cursor-pointer flex-col items-center gap-2" type="button" title={title} onClick={onOpen}>
        <span className={cn('flex items-center justify-center', large ? 'h-14' : 'h-10')}>{icon}</span>
        <span className="line-clamp-2 w-full text-base font-medium leading-5 underline-offset-2 group-hover:underline">{title}</span>
        <span className="text-muted line-clamp-2 w-full text-xs">{subtitle}</span>
      </button>
      {mark ? <span className="absolute top-1.5 start-1.5 z-10">{mark}</span> : null}
      {menu ? <span className="absolute top-1 end-1 z-10">{menu}</span> : null}
    </div>
  );
}
