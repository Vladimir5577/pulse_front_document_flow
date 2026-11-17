'use client';

import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowRotateRight,
  ArrowUp,
  ChevronRight,
  CloudArrowUpIn,
  CrownDiamond,
  EllipsisVertical,
  Eye,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  FileZipper,
  Folder,
  FolderOpen,
  FolderPlus,
  House,
  Lock,
  Pencil,
  Persons,
  PersonXmark,
  Picture,
  TrashBin,
} from '@gravity-ui/icons';
import type { Selection } from '@heroui/react';
import {
  Button,
  Chip,
  Dropdown,
  Input,
  Label,
  Modal,
  SearchField,
  Skeleton,
  Spinner,
  TextField,
  useMediaQuery,
} from '@heroui/react';
import { EmptyState, FileTree, ItemCard } from '@heroui-pro/react';
import { Resizable } from '@heroui-pro/react/resizable';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Collection } from 'react-aria-components/Collection';
import { useDragAndDrop } from 'react-aria-components/useDragAndDrop';

import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useAlert, useConfirm, usePrompt } from '@/components/Dialog';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { subscribeMercure } from '@/lib/mercure';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import {
  createFileGroupFolder,
  deleteFileGroup,
  deleteFileGroupFile,
  deleteFileGroupFolder,
  fetchFileGroup,
  leaveFileGroup,
  moveFileGroupFile,
  moveFileGroupFolder,
  renameFileGroup,
  uploadFileGroupFile,
  type FileGroupDetail,
  type FileGroupFileItem,
} from './api';
import {
  buildFileGroupAccessNotice,
  diffFileGroupAccess,
  isFileGroupAccessError,
  type FileGroupAccessEvent,
} from './fileGroupAccessNotice';
import { FileGroupMembersDialog } from './FileGroupMembersDialog';
import { FileGroupWritersDialog } from './FileGroupWritersDialog';
import {
  ACCEPTED_EXTENSIONS,
  GROUP_ROOT_KEY,
  MAX_FILE_BYTES,
  buildGroupTree,
  collectFolderKeys,
  dropTargetFolderId,
  fileActionLabel,
  fileIdFromKey,
  fileKey,
  fileKind,
  fileMetaLine,
  filterGroupTree,
  filesLabel,
  findTreeNode,
  findTreePath,
  folderIdFromKey,
  folderKey,
  foldersLabel,
  isImageFile,
  isOfficeFile,
  type FileGroupTreeNode,
  type FileKind,
} from './fileGroupUtils';

/**
 * Иконка по семейству файла. Цвета те же, что в документообороте:
 * PDF — danger, Word — blue-600, Excel — emerald-600, картинки — accent,
 * архивы — warning, остальное — muted. Семейство узнаётся до чтения имени.
 */
const FILE_ICONS: Record<FileKind, { Icon: typeof FileText; className: string }> = {
  word: { Icon: FileLetterW, className: 'text-blue-600' },
  excel: { Icon: FileLetterX, className: 'text-emerald-600' },
  slides: { Icon: FileLetterP, className: 'text-orange-500' },
  // Лист, а не «P»: иначе PDF и PowerPoint не отличить без цвета.
  pdf: { Icon: FileText, className: 'text-danger' },
  image: { Icon: Picture, className: 'text-accent' },
  archive: { Icon: FileZipper, className: 'text-warning' },
  other: { Icon: FileText, className: 'text-muted' },
};

function FileTypeIcon({ name, className }: { name: string; className?: string }) {
  const { Icon, className: colorClass } = FILE_ICONS[fileKind(name)];
  return <Icon aria-hidden className={cn('shrink-0', colorClass, className)} />;
}

/** Вторая строка карточки папки: что лежит внутри, без обращения к API. */
function folderContentsLabel(stats?: { folders: number; files: number }): string {
  if (!stats || (stats.folders === 0 && stats.files === 0)) return 'Пусто';
  const parts: string[] = [];
  if (stats.folders > 0) parts.push(foldersLabel(stats.folders));
  if (stats.files > 0) parts.push(filesLabel(stats.files));
  return parts.join(' · ');
}

const LG_MEDIA = '(min-width: 1024px)';
const FOLDER_HISTORY_LIMIT = 50;
/** Свой тип, не `Files`: иначе правая панель примет перенос за загрузку с диска. */
const FILE_CARD_DRAG = 'application/x-file-group-file';

const TREE_PANEL_ID = 'file-groups-tree';
const CONTENT_PANEL_ID = 'file-groups-content';
const RESIZABLE_AUTO_SAVE_ID = 'file-groups:browser';

function folderNodeIcon({ isExpanded }: { isExpanded: boolean }) {
  return isExpanded ? (
    <FolderOpen className="size-4 shrink-0" />
  ) : (
    <Folder className="size-4 shrink-0" />
  );
}

type FileGroupRealtimeEvent = {
  type?: string;
  senderId?: number;
};

export function FileGroupBrowser({ groupId }: { groupId: number }) {
  const router = useRouter();
  const alertDialog = useAlert();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const isLg = useMediaQuery(LG_MEDIA);
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const searchParams = useSearchParams();
  const folderParam = searchParams.get('folder');
  const fileParam = searchParams.get('file');
  const folderId = folderParam ? Number.parseInt(folderParam, 10) : undefined;
  const fileId = fileParam ? Number.parseInt(fileParam, 10) : undefined;
  const requestedFolderId = folderId && folderId > 0 ? folderId : null;
  const requestedFileId = fileId && fileId > 0 ? fileId : null;

  const [folderHistory, setFolderHistory] = useState<{
    ids: Array<number | null>;
    index: number;
  }>(() => ({ ids: [requestedFolderId], index: 0 }));

  const [detail, setDetail] = useState<FileGroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [writersFor, setWritersFor] = useState<FileGroupFileItem | null>(null);
  const [previewFile, setPreviewFile] = useState<FileGroupFileItem | null>(null);
  const [groupNameOpen, setGroupNameOpen] = useState(false);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [creatingFolder, setCreatingFolder] = useState(false);
  /** Перенос строки дерева/карточки над правой панелью — оверлей «отпустите». */
  const [isMoveOver, setIsMoveOver] = useState(false);
  const [moving, setMoving] = useState(false);
  const [treeQuery, setTreeQuery] = useState('');
  const [selectedFileKey, setSelectedFileKey] = useState<string | null>(null);
  // На узком экране дерево и содержимое — два экрана: назад ведёт отдельная кнопка.
  // Стартуем с содержимого, если папка/файл пришли ссылкой (колокольчик).
  const [mobileShowContent, setMobileShowContent] = useState(
    requestedFolderId !== null || requestedFileId !== null,
  );
  const [expandedKeys, setExpandedKeys] = useState<Selection>(() => new Set([GROUP_ROOT_KEY]));
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  /** Ключ файла с карточки. Дерево глушит всплытие drop, а DataTransfer на сбросе часто пустой. */
  const draggingCardKey = useRef<string | null>(null);
  /** Deep-link `?file=` применяем один раз на id — refresh каталога не должен снова выделять файл. */
  const appliedFileLinkRef = useRef<number | null>(null);

  /** Последний показанный detail: по нему видно, что именно отобрали. */
  const detailRef = useRef<FileGroupDetail | null>(null);
  /** Диалог об отзыве прав уже открыт — второй поверх не показываем. */
  const accessNoticeRef = useRef(false);
  /** Уход из каталога после потери доступа — только один раз. */
  const accessLeaveRef = useRef(false);

  const commit = useCallback((next: FileGroupDetail) => {
    detailRef.current = next;
    setDetail(next);
  }, []);

  const announceAccess = useCallback(
    async (
      events: FileGroupAccessEvent[],
      context: { groupName: string; ownerName?: string | null },
      leave = false,
    ) => {
      if (events.length === 0) return;
      if (leave) {
        if (accessLeaveRef.current) return;
        accessLeaveRef.current = true;
      } else if (accessNoticeRef.current) {
        return;
      }
      accessNoticeRef.current = true;
      try {
        await alertDialog(buildFileGroupAccessNotice(events, context));
      } finally {
        accessNoticeRef.current = false;
      }
      if (leave) router.push('/file-groups');
    },
    [alertDialog, router],
  );

  /** Detail больше не отдаётся (404/403) — сессию доступа прервали. */
  const reportAccessLost = useCallback(() => {
    const previous = detailRef.current;
    if (!previous) return;
    void announceAccess(
      [{ kind: 'catalog' }],
      { groupName: previous.group.name, ownerName: previous.group.owner.fullName },
      true,
    );
  }, [announceAccess]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchFileGroup(groupId, undefined, { silent: true });
      const previous = detailRef.current;
      commit(next);
      void announceAccess(diffFileGroupAccess(previous, next), {
        groupName: next.group.name,
        ownerName: next.group.owner.fullName,
      });
    } catch (error) {
      if (isFileGroupAccessError(error) && detailRef.current) {
        reportAccessLost();
      } else {
        setDetail(null);
        if (!isFileGroupAccessError(error)) {
          toast.error('Каталог не загрузился', { description: 'Проверьте соединение и попробуйте ещё раз.' });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [announceAccess, commit, groupId, reportAccessLost]);

  useEffect(() => {
    void load();
  }, [load]);

  // Повторный запрос не сбрасывает уже показанный каталог: ошибка сети не должна
  // подменять каталог экраном «недоступен». А вот 404/403 — это отзыв доступа.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await fetchFileGroup(groupId, undefined, { silent: true });
      const previous = detailRef.current;
      commit(next);
      void announceAccess(diffFileGroupAccess(previous, next), {
        groupName: next.group.name,
        ownerName: next.group.owner.fullName,
      });
    } catch (error) {
      if (isFileGroupAccessError(error)) {
        reportAccessLost();
      } else {
        toast.error('Каталог не обновился', { description: 'Проверьте соединение и попробуйте ещё раз.' });
      }
    } finally {
      setRefreshing(false);
    }
  }, [announceAccess, commit, groupId, reportAccessLost]);

  // Чужие мутации: пинг Mercure → тот же refresh, что у кнопки «Обновить».
  // Своё эхо пропускаем — локальный apply уже обновил detail.
  useEffect(() => {
    return subscribeMercure(`/file-groups/${groupId}`, {
      onMessage: (raw) => {
        let data: FileGroupRealtimeEvent;
        try {
          data = JSON.parse(raw) as FileGroupRealtimeEvent;
        } catch {
          return;
        }
        if (data.type === 'group_deleted') {
          if (currentUserId != null && data.senderId === currentUserId) {
            toast.success('Каталог удалён');
            router.push('/file-groups');
            return;
          }
          const previous = detailRef.current;
          if (!previous) {
            router.push('/file-groups');
            return;
          }
          void announceAccess(
            [{ kind: 'deleted' }],
            { groupName: previous.group.name, ownerName: previous.group.owner.fullName },
            true,
          );
          return;
        }
        if (data.type !== 'catalog_changed') return;
        if (currentUserId != null && data.senderId === currentUserId) return;
        void refresh();
      },
    });
  }, [announceAccess, currentUserId, groupId, refresh, router]);

  const apply = useCallback((next: FileGroupDetail) => commit(next), [commit]);

  // Другой каталог — другой снимок прав: без сброса diff сравнил бы чужие id.
  useEffect(() => {
    detailRef.current = null;
    accessNoticeRef.current = false;
    accessLeaveRef.current = false;
  }, [groupId]);

  // Каталог строится один раз на ответ: и дерево, и панель берут из него.
  // Пустой каталог — тоже дерево (с одним корнем), поэтому `tree` не бывает null.
  const tree = useMemo(
    () => buildGroupTree(detail?.group.name ?? '', detail?.folders ?? [], detail?.files ?? []),
    [detail],
  );

  const folderIds = useMemo(
    () => new Set((detail?.folders ?? []).map((folder) => folder.id)),
    [detail],
  );

  // Папка из URL могла быть удалена соседом — тогда показываем корень, а не 404.
  const panelFolderId = requestedFolderId && folderIds.has(requestedFolderId) ? requestedFolderId : null;

  const panelFolders = useMemo(
    () => (detail?.folders ?? []).filter((folder) => folder.parentId === panelFolderId),
    [detail, panelFolderId],
  );
  const panelFiles = useMemo(
    () => (detail?.files ?? []).filter((file) => file.folderId === panelFolderId),
    [detail, panelFolderId],
  );

  /** Прямое содержимое каждой папки: по нему карточка папки говорит, что внутри. */
  const folderStats = useMemo(() => {
    const stats = new Map<number, { folders: number; files: number }>();
    const bump = (parentId: number | null, kind: 'folders' | 'files') => {
      if (parentId === null) return;
      const current = stats.get(parentId) ?? { folders: 0, files: 0 };
      current[kind] += 1;
      stats.set(parentId, current);
    };
    for (const folder of detail?.folders ?? []) bump(folder.parentId, 'folders');
    for (const file of detail?.files ?? []) bump(file.folderId, 'files');
    return stats;
  }, [detail]);

  const selectedKey = selectedFileKey ?? (panelFolderId ? folderKey(panelFolderId) : GROUP_ROOT_KEY);
  const selectedKeys = useMemo<Selection>(() => new Set([selectedKey]), [selectedKey]);
  const highlightedFileId = fileIdFromKey(selectedKey);

  const visibleTree = useMemo(() => filterGroupTree([tree], treeQuery), [tree, treeQuery]);

  const path = useMemo(() => findTreePath(tree, panelFolderId), [panelFolderId, tree]);

  const folderUrl = useCallback(
    (id: number | null) => (id === null ? `/file-groups/${groupId}` : `/file-groups/${groupId}?folder=${id}`),
    [groupId],
  );

  const rememberFolder = useCallback(
    (id: number | null, mode: 'push' | 'replace' = 'push') => {
      setFolderHistory((prev) => {
        if (mode === 'replace') {
          if (prev.ids[prev.index] === id) return prev;
          const ids = [...prev.ids];
          ids[prev.index] = id;
          return { ...prev, ids };
        }
        if (prev.ids[prev.index] === id) return prev;
        const ids = [...prev.ids.slice(0, prev.index + 1), id];
        if (ids.length > FOLDER_HISTORY_LIMIT) ids.shift();
        return { ids, index: ids.length - 1 };
      });
    },
    [],
  );

  const navigateFolder = useCallback(
    (id?: number | null, options?: { replace?: boolean }) => {
      setSelectedFileKey(null);
      rememberFolder(id ?? null, options?.replace ? 'replace' : 'push');
      router.replace(folderUrl(id ?? null), { scroll: false });
    },
    [folderUrl, rememberFolder, router],
  );

  const goHistory = useCallback(
    (delta: -1 | 1) => {
      const target = folderHistory.index + delta;
      if (target < 0 || target >= folderHistory.ids.length) return;
      setSelectedFileKey(null);
      setFolderHistory((prev) => ({ ...prev, index: target }));
      router.replace(folderUrl(folderHistory.ids[target] ?? null), { scroll: false });
    },
    [folderHistory, folderUrl, router],
  );

  const parentFolderId = useMemo(() => {
    if (panelFolderId === null) return null;
    const parent = path.at(-2);
    return parent ? (folderIdFromKey(parent.id) ?? null) : null;
  }, [panelFolderId, path]);

  const canGoBack = folderHistory.index > 0;
  const canGoForward = folderHistory.index < folderHistory.ids.length - 1;
  const canGoUp = panelFolderId !== null;

  // Раскрываем путь к текущей папке. При активном фильтре — ещё и ветки с
  // совпадениями: иначе папка с найденным файлом остаётся свёрнутой и фильтр
  // выглядит пустым.
  const isFiltering = treeQuery.trim().length > 0;
  useEffect(() => {
    const keys = collectFolderKeys(path);
    if (isFiltering) keys.push(...collectFolderKeys(visibleTree));
    setExpandedKeys((prev) => (prev === 'all' ? prev : new Set([...prev, ...keys])));
  }, [isFiltering, path, visibleTree]);

  // Deep-link из колокольчика: ?folder=&file= → папка уже из URL, файл выделяем после load.
  useEffect(() => {
    if (requestedFileId == null) {
      appliedFileLinkRef.current = null;
      return;
    }
    if (!detail || appliedFileLinkRef.current === requestedFileId) return;
    const file = detail.files.find((item) => item.id === requestedFileId);
    if (!file) return;
    appliedFileLinkRef.current = requestedFileId;
    setSelectedFileKey(fileKey(file.id));
    setMobileShowContent(true);
    if ((file.folderId ?? null) === panelFolderId) return;
    const params = new URLSearchParams({ file: String(file.id) });
    if (file.folderId != null) params.set('folder', String(file.folderId));
    rememberFolder(file.folderId ?? null, 'replace');
    router.replace(`/file-groups/${groupId}?${params}`, { scroll: false });
  }, [detail, groupId, panelFolderId, rememberFolder, requestedFileId, router]);

  const openFile = useCallback(
    (file: FileGroupFileItem) => {
      const url = `/spa/api/file-groups/${groupId}/files/${file.id}/content`;
      if (isImageFile(file.name)) {
        setPreviewFile(file);
        return;
      }
      if (!isOfficeFile(file.name)) {
        void downloadAuthedFile(url, file.name).catch(() => undefined);
        return;
      }
      const folderQuery = panelFolderId ? `?folder=${panelFolderId}` : '';
      router.push(`/file-groups/${groupId}/files/${file.id}/edit${folderQuery}`);
    },
    [groupId, panelFolderId, router],
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const accepted = files.filter((file) => file.size <= MAX_FILE_BYTES);
      if (accepted.length < files.length) {
        toast.error('Файл больше 10 МБ', { description: 'Такие файлы каталог не примет.' });
      }
      if (accepted.length === 0) return;
      setUploading(accepted.length);
      try {
        let latest: FileGroupDetail | null = null;
        for (const file of accepted) {
          latest = await uploadFileGroupFile(groupId, file, panelFolderId ?? undefined);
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
    [apply, groupId, load, panelFolderId],
  );

  /** Перенос из дерева: папку — в папку, файл — в папку. Цель всегда одна. */
  const handleMove = useCallback(
    async (keys: string[], targetFolderId: number | null) => {
      const foldersToMove = keys
        .map(folderIdFromKey)
        .filter((id): id is number => typeof id === 'number' && id !== targetFolderId);
      const filesToMove = keys
        .map(fileIdFromKey)
        .filter((id): id is number => {
          if (typeof id !== 'number') return false;
          const current = detail?.files.find((item) => item.id === id);
          return !current || current.folderId !== targetFolderId;
        });
      if (foldersToMove.length === 0 && filesToMove.length === 0) return;

      setMoving(true);
      try {
        let latest: FileGroupDetail | null = null;
        for (const id of foldersToMove) latest = await moveFileGroupFolder(groupId, id, targetFolderId);
        for (const id of filesToMove) latest = await moveFileGroupFile(groupId, id, targetFolderId);
        if (latest) apply(latest);
        // Цель раскрываем: иначе перетаскивание выглядит как потеря строки.
        if (targetFolderId !== null) {
          const key = folderKey(targetFolderId);
          setExpandedKeys((prev) => (prev === 'all' ? prev : new Set([...prev, key])));
        }
        const count = foldersToMove.length + filesToMove.length;
        toast.success(count > 1 ? `Перенесено: ${count}` : 'Перемещено');
      } catch {
        // apiFetch показывает причину
        await load();
      } finally {
        setMoving(false);
      }
    },
    [apply, detail, groupId, load],
  );

  const { dragAndDropHooks } = useDragAndDrop<string>({
    // Права проверяет бэк (`canManage`); здесь только гасим ручки у участников.
    isDisabled: !(detail?.group.isOwner ?? false) || moving,
    getItems: (keys) => [...keys].map((key) => ({
      'text/plain': String(key),
      // Свой тип: по нему правая панель отличает перенос внутри каталога от файлов ОС.
      [FILE_CARD_DRAG]: String(key),
    })),
    // Любая строка каталога — цель: папка принимает в себя, файл — в свою папку,
    // корень каталога тоже (иначе не вернуть файл из подпапки наверх).
    getDropOperation: (target) =>
      target.type === 'item' &&
      dropTargetFolderId(findTreeNode(tree, String(target.key)), target.dropPosition) !== undefined
        ? 'move'
        : 'cancel',
    // Своими руками, а не через `onMove`: тот срабатывает лишь когда RAC успел
    // пометить коллекцию «внутренней», а быстрый бросок это состояние обгоняет.
    onDrop: (event) => {
      if (event.target.type !== 'item') return;
      const targetFolderId = dropTargetFolderId(
        findTreeNode(tree, String(event.target.key)),
        event.target.dropPosition,
      );
      if (targetFolderId === undefined) return;
      // Карточка справа — не элемент дерева: её ключ лежит в ref, дерево stopPropagation на drop.
      const cardKey = draggingCardKey.current;
      void Promise.all(
        event.items.map(async (item) => {
          if (item.kind !== 'text') return '';
          const plain = await item.getText('text/plain').catch(() => '');
          if (plain) return plain;
          return item.getText(FILE_CARD_DRAG).catch(() => '');
        }),
      ).then((keys) => {
        const resolved = keys.filter(Boolean);
        if (resolved.length === 0 && cardKey) resolved.push(cardKey);
        draggingCardKey.current = null;
        void handleMove(resolved, targetFolderId);
      });
    },
  });

  const handleTreeSelection = useCallback(
    (keys: Selection) => {
      if (keys === 'all') return;
      const key = [...keys][0];
      if (key == null) return;
      const nextKey = String(key);
      const targetFolderId = folderIdFromKey(nextKey);
      if (targetFolderId !== undefined) {
        setSelectedFileKey(null);
        navigateFolder(targetFolderId);
        setMobileShowContent(true);
        return;
      }
      setSelectedFileKey(nextKey);
      const fileId = fileIdFromKey(nextKey);
      const file = detail?.files.find((item) => item.id === fileId);
      if (file && file.folderId !== panelFolderId) navigateFolder(file.folderId);
      setMobileShowContent(true);
    },
    [detail, navigateFolder, panelFolderId],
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
    setCreatingFolder(true);
    try {
      apply(await createFileGroupFolder(groupId, name, panelFolderId ?? undefined));
      toast.success('Папка создана');
    } catch {
      // apiFetch показывает причину
    } finally {
      setCreatingFolder(false);
    }
  }, [apply, groupId, panelFolderId, promptDialog]);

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
      apply({ ...detail, group: { ...detail.group, name } });
      setGroupNameOpen(false);
      toast.success('Каталог переименован');
    } catch {
      // apiFetch показывает причину
    } finally {
      setRenaming(false);
    }
  }, [apply, detail, groupId, groupNameDraft]);

  const handleDeleteGroup = useCallback(async () => {
    if (!detail) return;
    const ok = await confirmDialog({
      title: `Удалить каталог «${detail.group.name}»?`,
      message: 'Вместе с папками и всеми файлами. Отменить это будет нельзя.',
      confirmLabel: 'Удалить каталог',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteFileGroup(groupId);
      toast.success('Каталог удалён');
      router.push('/file-groups');
    } catch {
      // apiFetch показывает причину
    }
  }, [confirmDialog, detail, groupId, router]);

  const handleLeaveGroup = useCallback(async () => {
    if (!detail) return;
    const ok = await confirmDialog({
      title: `Покинуть каталог «${detail.group.name}»?`,
      message: 'Доступ к файлам каталога пропадет. Вернуться сможет только создатель.',
      confirmLabel: 'Покинуть',
      danger: true,
    });
    if (!ok) return;
    try {
      await leaveFileGroup(groupId);
      toast.success('Вы покинули каталог');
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
        const next = await deleteFileGroupFolder(groupId, id);
        apply(next);
        // Сервер отвечает содержимым родителя удалённой папки — туда и уводим.
        if (id === panelFolderId) navigateFolder(next.folderId ?? null, { replace: true });
        toast.success('Папка удалена');
      } catch {
        // apiFetch показывает причину
      }
    },
    [apply, confirmDialog, groupId, navigateFolder, panelFolderId],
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
        apply(await deleteFileGroupFile(groupId, file.id));
        if (selectedFileKey === fileKey(file.id)) setSelectedFileKey(null);
        toast.success('Файл удалён');
      } catch {
        // apiFetch показывает причину
      }
    },
    [apply, confirmDialog, groupId, selectedFileKey],
  );

  const isInternalDrag = (event: DragEvent<HTMLDivElement>) =>
    event.dataTransfer.types.includes(FILE_CARD_DRAG);

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    // Перенос внутри каталога: строка дерева или карточка → текущая папка справа.
    if (isInternalDrag(event)) {
      if (!detail?.group.isOwner) return;
      event.preventDefault();
      dragDepth.current += 1;
      setIsMoveOver(true);
      return;
    }
    if (!detail?.group.canUpload) return;
    // Внутренний перенос из дерева тоже тащат мышью: оверлей «загрузить» только для файлов ОС.
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (dragDepth.current === 0) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) {
      setIsDragging(false);
      setIsMoveOver(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    dragDepth.current = 0;
    setIsDragging(false);
    setIsMoveOver(false);

    if (event.dataTransfer.types.includes('Files')) {
      if (!detail?.group.canUpload) return;
      event.preventDefault();
      void uploadFiles(Array.from(event.dataTransfer.files));
      return;
    }

    // Строка дерева или карточка → в папку, открытую справа.
    if (!detail?.group.isOwner || !isInternalDrag(event)) return;
    event.preventDefault();
    const key =
      event.dataTransfer.getData(FILE_CARD_DRAG) ||
      event.dataTransfer.getData('text/plain') ||
      draggingCardKey.current;
    draggingCardKey.current = null;
    if (!key) return;
    void handleMove([key], panelFolderId);
  };

  if (loading && !detail) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden p-2 pb-3 md:p-4 lg:p-5">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-separator/60 bg-surface shadow-lg shadow-black/5">
          <div className="flex items-center gap-3 border-b border-separator/50 px-4 py-4 md:px-5">
            <Skeleton className="size-12 shrink-0 rounded-2xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-24 rounded-full" />
              <Skeleton className="h-6 w-56 max-w-full rounded-lg" />
              <Skeleton className="h-3 w-72 max-w-full rounded-full" />
            </div>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[minmax(240px,30%)_1fr]">
            <Skeleton className="h-full min-h-40 rounded-xl" />
            <Skeleton className="h-full min-h-40 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!detail || !tree) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden p-2 pb-3 md:p-4 lg:p-5">
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-separator/60 bg-surface shadow-lg shadow-black/5">
          <EmptyState className="py-14">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Lock className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Каталог недоступен</EmptyState.Title>
              <EmptyState.Description className="max-w-sm text-pretty">
                Его удалили или доступ закрыли. Попросите создателя пригласить вас снова.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button size="sm" variant="secondary" onPress={() => router.push('/file-groups')}>
                К каталогам
              </Button>
            </EmptyState.Content>
          </EmptyState>
        </div>
      </div>
    );
  }

  const owner = detail.group.isOwner;
  const canUpload = detail.group.canUpload;
  const isEmpty = panelFolders.length === 0 && panelFiles.length === 0;
  const panelTitle = panelFolderId ? (path.at(-1)?.name ?? detail.group.name) : 'Все файлы';
  const panelContentsLabel = [
    panelFolders.length > 0 ? foldersLabel(panelFolders.length) : '',
    panelFiles.length > 0 ? filesLabel(panelFiles.length) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const groupMenu = (
    <Dropdown>
      <ButtonIcon label="Действия с каталогом" size="sm" variant="ghost">
        <EllipsisVertical className="size-4" />
      </ButtonIcon>
      <Dropdown.Popover placement="bottom end" className="min-w-[220px]">
        <Dropdown.Menu
          aria-label="Действия с каталогом"
          onAction={(key) => {
            if (key === 'members') setMembersOpen(true);
            if (key === 'rename') {
              setGroupNameDraft(detail.group.name);
              setGroupNameOpen(true);
            }
            if (key === 'delete') void handleDeleteGroup();
            if (key === 'leave') void handleLeaveGroup();
          }}
        >
          {owner ? (
            <>
              <Dropdown.Item id="rename" textValue="Переименовать каталог">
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
  );

  const treePanel = (
    <div className="bg-surface-secondary/40 flex h-full min-h-0 min-w-0 flex-col">
      <div className="border-separator/50 flex shrink-0 flex-col gap-2 border-b px-3 pb-2.5 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Folder className="text-muted size-4 shrink-0" />
            <span className="text-foreground truncate text-sm font-semibold">Структура</span>
            <span className="text-muted hidden truncate text-xs sm:inline">
              · {foldersLabel(detail.folders.length)}
            </span>
          </div>
          {!isLg ? (
            <Button
              className="shrink-0"
              size="sm"
              variant="ghost"
              onPress={() => setMobileShowContent(true)}
            >
              Содержимое
              <ChevronRight className="size-3.5" />
            </Button>
          ) : null}
        </div>
        <SearchField
          aria-label="Фильтр по содержимому"
          value={treeQuery}
          variant="primary"
          onChange={setTreeQuery}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Фильтр по названию…" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-auto p-2">
        {visibleTree.length === 0 ? (
          <p className="text-muted px-2 py-4 text-sm">Ничего не найдено</p>
        ) : (
          <FileTree
            aria-label="Дерево файлов"
            className="w-full min-w-0 overflow-x-hidden [&_[data-slot=file-tree-item-content]]:min-w-0 [&_[data-slot=file-tree-label]]:flex [&_[data-slot=file-tree-label]]:min-w-0 [&_[data-slot=file-tree-label]]:items-center"
            dragAndDropHooks={dragAndDropHooks}
            expandedKeys={expandedKeys}
            items={visibleTree}
            selectedKeys={selectedKeys}
            selectionBehavior="replace"
            selectionMode="single"
            showGuideLines="hover"
            size="sm"
            onExpandedChange={setExpandedKeys}
            onSelectionChange={handleTreeSelection}
          >
            {function renderItem(node: FileGroupTreeNode) {
              const label = node.kind === 'root' ? detail.group.name : node.name;
              const file = node.file;
              const canAssignWriters = owner && file != null && isOfficeFile(file.name);
              return (
                <FileTree.Item
                  dragIcon={node.kind === 'root' ? false : undefined}
                  icon={
                    node.kind === 'file' ? (
                      <FileTypeIcon className="size-4 shrink-0" name={node.name} />
                    ) : (
                      folderNodeIcon
                    )
                  }
                  id={node.id}
                  textValue={label}
                  title={
                    <span className="flex min-w-0 flex-1 items-center">
                      <span className="min-w-0 flex-1 truncate" title={label}>
                        {label}
                      </span>
                      {canAssignWriters ? (
                        <span
                          className="inline-flex shrink-0"
                          onClick={(event) => event.stopPropagation()}
                          onPointerDown={(event) => event.stopPropagation()}
                        >
                          <ButtonIcon
                            className="text-muted size-5 min-h-5 min-w-5"
                            label={`Права записи: ${label}`}
                            size="sm"
                            variant="ghost"
                            onPress={() => {
                              if (file) setWritersFor(file);
                            }}
                          >
                            <Persons className="size-3" />
                          </ButtonIcon>
                        </span>
                      ) : null}
                    </span>
                  }
                >
                  {node.children && node.children.length > 0 ? (
                    <Collection items={node.children}>{renderItem}</Collection>
                  ) : null}
                </FileTree.Item>
              );
            }}
          </FileTree>
        )}
      </div>
    </div>
  );

  const contentPanel = (
    <div
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(event) => {
        // Перенос внутри каталога — панель принимает его как «в текущую папку».
        if (owner && event.dataTransfer.types.includes(FILE_CARD_DRAG)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          return;
        }
        // Иначе панель станет «целью» и для внутреннего переноса, где дропа нет.
        if (canUpload && event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={onDrop}
    >
      {isDragging ? (
        <div className="bg-background/85 border-accent absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed backdrop-blur-sm">
          <CloudArrowUpIn className="text-accent size-8" />
          <p className="text-sm font-medium">Отпустите, чтобы загрузить</p>
          <p className="text-muted text-xs">
            {panelFolderId ? `В папку «${panelTitle}»` : 'В корень каталога'} · до 10 МБ на файл
          </p>
        </div>
      ) : null}
      {isMoveOver ? (
        <div className="bg-background/85 border-accent absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed backdrop-blur-sm">
          <Folder className="text-accent size-8" />
          <p className="text-sm font-medium">Отпустите, чтобы переместить</p>
          <p className="text-muted text-xs">
            {panelFolderId ? `В папку «${panelTitle}»` : 'В корень каталога'}
          </p>
        </div>
      ) : null}

      <div className="bg-surface flex h-full min-h-0 min-w-0 flex-col">
        <div className="border-separator/50 flex shrink-0 flex-col gap-1 border-b px-3 pb-2.5 pt-2.5 md:px-4">
          {!isLg ? (
            <Button
              className="-ml-2 h-7 self-start px-2"
              size="sm"
              variant="ghost"
              onPress={() => {
                setSelectedFileKey(null);
                setMobileShowContent(false);
              }}
            >
              <ArrowLeft className="size-4" />
              К структуре
            </Button>
          ) : null}
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <div className="flex shrink-0 items-center gap-0.5">
              <ButtonIcon
                label="Назад"
                size="sm"
                variant="ghost"
                isDisabled={!canGoBack}
                onPress={() => goHistory(-1)}
              >
                <ArrowLeft className="size-4" />
              </ButtonIcon>
              <ButtonIcon
                label="Вперёд"
                size="sm"
                variant="ghost"
                isDisabled={!canGoForward}
                onPress={() => goHistory(1)}
              >
                <ArrowRight className="size-4" />
              </ButtonIcon>
              <ButtonIcon
                label="На уровень выше"
                size="sm"
                variant="ghost"
                isDisabled={!canGoUp}
                onPress={() => navigateFolder(parentFolderId)}
              >
                <ArrowUp className="size-4" />
              </ButtonIcon>
              <span aria-hidden className="bg-separator/60 mx-1 h-5 w-px shrink-0" />
              <ButtonIcon
                label="Обновить"
                size="sm"
                variant="ghost"
                isDisabled={refreshing || moving}
                isPending={refreshing}
                onPress={() => void refresh()}
              >
                {refreshing ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowRotateRight className="size-4" />
                )}
              </ButtonIcon>
            </div>
            <nav
              aria-label="Путь по папкам"
              className="text-muted flex w-full min-w-0 flex-wrap items-center gap-0.5 text-[11px] md:w-auto md:flex-1 md:text-xs"
            >
              <button
                aria-label="Корень"
                title="Корень"
                className="hover:bg-default/60 hover:text-foreground inline-flex size-7 shrink-0 items-center justify-center rounded-md transition-colors"
                type="button"
                onClick={() => {
                  setSelectedFileKey(null);
                  navigateFolder(null);
                }}
              >
                <House className="size-4" />
              </button>
              {path.slice(1, -1).map((node) => {
                const id = folderIdFromKey(node.id);
                return (
                  <span key={node.id} className="flex min-w-0 items-center gap-0.5">
                    <ChevronRight className="size-3 shrink-0 opacity-60" />
                    <button
                      className="hover:bg-default/60 hover:text-foreground max-w-48 truncate rounded px-1 py-0.5 font-medium transition-colors"
                      title={node.name}
                      type="button"
                      onClick={() => {
                        setSelectedFileKey(null);
                        navigateFolder(id ?? null);
                      }}
                    >
                      {node.name}
                    </button>
                  </span>
                );
              })}
            </nav>
          </div>
          <div className="flex min-w-0 items-baseline gap-2">
            <h2 className="text-foreground min-w-0 truncate text-base font-semibold tracking-tight md:text-lg">
              {panelTitle}
            </h2>
            {panelContentsLabel ? (
              <span className="text-muted hidden shrink-0 text-xs sm:inline">{panelContentsLabel}</span>
            ) : null}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
          {uploading > 0 ? (
            <div className="border-border bg-surface-secondary/60 mx-3 mt-3 flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 md:mx-4">
              <Spinner color="accent" size="sm" />
              <span className="text-sm">Загружаем файлов: {uploading}</span>
            </div>
          ) : null}
          {moving ? (
            <div className="border-border bg-surface-secondary/60 mx-3 mt-3 flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 md:mx-4">
              <Spinner color="accent" size="sm" />
              <span className="text-sm">Перемещаем…</span>
            </div>
          ) : null}

          {isEmpty ? (
            <EmptyState className="px-4 py-12">
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <Folder className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>
                  {panelFolderId ? 'Папка пустая' : 'В каталоге пока ничего нет'}
                </EmptyState.Title>
                <EmptyState.Description className="max-w-sm text-pretty">
                  {owner
                    ? 'Загрузите файл или создайте папку. Файлы до 10 МБ: Word, Excel, PowerPoint, PDF, картинки и архивы.'
                    : canUpload
                      ? 'Загрузите файл. Свой файл сможете править сразу, папки создаёт владелец каталога.'
                      : 'Создатель ещё не добавил сюда файлы. Как только появятся — увидите их здесь.'}
                </EmptyState.Description>
              </EmptyState.Header>
              {owner || canUpload ? (
                <EmptyState.Content className="flex-row flex-wrap justify-center gap-2">
                  {canUpload ? (
                    <Button
                      size="sm"
                      variant="primary"
                      isDisabled={uploading > 0 || moving}
                      isPending={uploading > 0}
                      onPress={() => fileInputRef.current?.click()}
                    >
                      {({ isPending }) => (
                        <>
                          {isPending ? <Spinner color="current" size="sm" /> : <CloudArrowUpIn className="size-4" />}
                          Загрузить файл
                        </>
                      )}
                    </Button>
                  ) : null}
                  {owner ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={creatingFolder || moving}
                      isPending={creatingFolder}
                      onPress={() => void handleCreateFolder()}
                    >
                      {({ isPending }) => (
                        <>
                          {isPending ? <Spinner color="current" size="sm" /> : <FolderPlus className="size-4" />}
                          Создать папку
                        </>
                      )}
                    </Button>
                  ) : null}
                </EmptyState.Content>
              ) : null}
            </EmptyState>
          ) : (
            <div className="flex min-w-0 flex-col gap-5 px-3 pb-4 pt-3 md:px-4">
              {panelFolders.length > 0 ? (
                <section className="flex flex-col gap-2">
                  <h2 className="text-muted px-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]">
                    Папки
                    <span className="ms-1.5 font-medium normal-case tracking-normal opacity-70">
                      {panelFolders.length}
                    </span>
                  </h2>
                  <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3">
                    {panelFolders.map((folder) => (
                      <li key={folder.id} className="min-w-0">
                        <ItemCard
                          className="border-border/70 hover:border-accent/40 hover:bg-surface-secondary/50 relative w-full min-w-0 overflow-hidden border transition-colors"
                          variant="transparent"
                        >
                          <ItemCard.Icon className="bg-accent/10 text-accent">
                            <Folder />
                          </ItemCard.Icon>
                          <ItemCard.Content className="min-w-0 overflow-hidden">
                            {/* Title сам ставит width:fit-content — без w-full длинное имя раздувает карточку. */}
                            <ItemCard.Title className="w-full min-w-0">
                              <button
                                className="block w-full truncate text-left after:absolute after:inset-0 after:rounded-2xl"
                                title={folder.name}
                                type="button"
                                onClick={() => {
                                  setSelectedFileKey(null);
                                  navigateFolder(folder.id);
                                }}
                              >
                                {folder.name}
                              </button>
                            </ItemCard.Title>
                            <ItemCard.Description className="w-full min-w-0">
                              <span className="block truncate">
                                {folderContentsLabel(folderStats.get(folder.id))}
                              </span>
                            </ItemCard.Description>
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
                                      if (key === 'open') {
                                        setSelectedFileKey(null);
                                        navigateFolder(folder.id);
                                      }
                                      if (key === 'delete') {
                                        void handleDeleteFolder(folder.id, folder.name);
                                      }
                                    }}
                                  >
                                    <Dropdown.Item id="open" textValue="Открыть">
                                      <FolderOpen className="text-muted size-4 shrink-0" />
                                      <Label>Открыть</Label>
                                    </Dropdown.Item>
                                    <Dropdown.Item
                                      id="delete"
                                      textValue="Удалить папку"
                                      variant="danger"
                                    >
                                      <TrashBin className="text-danger size-4 shrink-0" />
                                      <Label>Удалить папку</Label>
                                    </Dropdown.Item>
                                  </Dropdown.Menu>
                                </Dropdown.Popover>
                              </Dropdown>
                            ) : (
                              <ChevronRight className="text-muted size-4" />
                            )}
                          </ItemCard.Action>
                        </ItemCard>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {panelFiles.length > 0 ? (
                <section className="flex flex-col gap-2">
                  <h2 className="text-muted px-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]">
                    Файлы
                    <span className="ms-1.5 font-medium normal-case tracking-normal opacity-70">
                      {panelFiles.length}
                    </span>
                  </h2>
                  <ul className="flex min-w-0 flex-col gap-2">
                    {panelFiles.map((file) => (
                      <li key={file.id} className="min-w-0">
                        <ItemCard
                          className={cn(
                            'border-border/70 hover:border-accent/30 hover:bg-surface-secondary/40 w-full min-w-0 overflow-hidden border transition-colors',
                            owner && 'cursor-grab active:cursor-grabbing',
                            highlightedFileId === file.id && 'ring-accent ring-2',
                          )}
                          draggable={owner}
                          variant="transparent"
                          onDragEnd={() => {
                            // drop на дереве читает ref синхронно и сам его сбрасывает; здесь — отменённый жест.
                            requestAnimationFrame(() => {
                              draggingCardKey.current = null;
                            });
                          }}
                          onDragStart={(event) => {
                            const key = fileKey(file.id);
                            draggingCardKey.current = key;
                            // text/plain читает дерево. Свой тип — не Files, иначе правая панель решит, что это загрузка.
                            event.dataTransfer.setData('text/plain', key);
                            event.dataTransfer.setData(FILE_CARD_DRAG, key);
                            event.dataTransfer.effectAllowed = 'move';
                          }}
                        >
                          <ItemCard.Icon className="bg-surface-secondary overflow-hidden">
                            {file.previewUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- imgproxy URL, как у закупок
                              <img
                                src={file.previewUrl}
                                alt=""
                                className="size-8 rounded object-cover"
                              />
                            ) : (
                              <FileTypeIcon className="size-4" name={file.name} />
                            )}
                          </ItemCard.Icon>
                          <ItemCard.Content className="min-w-0 overflow-hidden">
                            <ItemCard.Title className="w-full min-w-0">
                              <span className="block truncate" title={file.name}>
                                {file.name}
                              </span>
                            </ItemCard.Title>
                            <ItemCard.Description className="w-full min-w-0">
                              <span className="block truncate">{fileMetaLine(file)}</span>
                            </ItemCard.Description>
                          </ItemCard.Content>
                          <ItemCard.Action
                            className="flex shrink-0 items-center gap-0.5"
                            onDragStart={(event) => event.stopPropagation()}
                          >
                            <ButtonIcon
                              label={`${fileActionLabel(file)}: ${file.name}`}
                              size="sm"
                              variant="ghost"
                              onPress={() => openFile(file)}
                            >
                              {isOfficeFile(file.name) && file.canWrite ? (
                                <Pencil className="size-3.5" />
                              ) : isOfficeFile(file.name) ? (
                                <Eye className="size-3.5" />
                              ) : isImageFile(file.name) ? (
                                <Picture className="size-3.5" />
                              ) : (
                                <ArrowDownToLine className="size-3.5" />
                              )}
                            </ButtonIcon>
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
                                    <Dropdown.Item
                                      id="delete"
                                      textValue="Удалить файл"
                                      variant="danger"
                                    >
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

              {canUpload ? (
                <button
                  className="text-muted hover:border-accent/60 hover:bg-accent/5 hover:text-accent hidden items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm transition-colors sm:flex"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <CloudArrowUpIn className="size-4" />
                  Перетащите файлы сюда или нажмите, чтобы выбрать · до 10 МБ
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden p-2 pb-3 md:p-4 lg:p-5">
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

      {/* Одна рабочая поверхность: шапка каталога + дерево и содержимое */}
      <div className="border-separator/60 bg-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-lg shadow-black/5">
        <header className="border-separator/50 relative shrink-0 overflow-hidden border-b">
          <div
            aria-hidden="true"
            className="from-accent/10 pointer-events-none absolute inset-0 bg-gradient-to-br via-transparent to-transparent"
          />
          <div className="relative flex flex-col gap-3 px-4 py-3 md:gap-4 md:px-5 md:py-4 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
              <div className="bg-accent/10 text-accent ring-accent/15 grid size-10 shrink-0 place-items-center rounded-xl ring-1 sm:size-12 sm:rounded-2xl">
                <FolderOpen className="size-5 sm:size-6" />
              </div>
              <div className="min-w-0">
                <Button
                  className="text-muted -ml-2 h-6 gap-1 px-1.5 text-xs"
                  size="sm"
                  variant="ghost"
                  onPress={() => router.push('/file-groups')}
                >
                  <ArrowLeft className="size-3.5" />
                  Все каталоги
                </Button>
                <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <h1 className="text-foreground min-w-0 text-xl font-semibold tracking-tight break-words sm:text-2xl">
                    {detail.group.name}
                  </h1>
                  {groupMenu}
                  {!owner ? (
                    <Chip className="shrink-0" color="default" size="sm" variant="soft">
                      Доступ по приглашению
                    </Chip>
                  ) : null}
                </div>
                <div className="text-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  {owner ? (
                    <span className="text-foreground/80 inline-flex items-center gap-1.5 font-medium">
                      <CrownDiamond className="text-accent size-3.5 shrink-0" />
                      Вы — создатель
                    </span>
                  ) : (
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <AvatarWithNameLetters className="size-5" name={detail.group.owner.fullName} />
                      <span className="max-w-[22rem] truncate">
                        Владелец: {detail.group.owner.fullName}
                      </span>
                    </span>
                  )}
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <Folder className="size-3.5 shrink-0" />
                    {foldersLabel(detail.folders.length)}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <FileText className="size-3.5 shrink-0" />
                    {filesLabel(detail.files.length)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                aria-label={`Участники: ${detail.members.length}`}
                className="shrink-0"
                size="sm"
                variant="secondary"
                onPress={() => setMembersOpen(true)}
              >
                <Persons className="size-4" />
                <span className="hidden sm:inline">Участники</span>
                <Chip color="default" size="sm" variant="soft" className="ms-0.5">
                  {detail.members.length}
                </Chip>
              </Button>
              {canUpload ? (
                <Button
                  aria-label="Загрузить файл"
                  size="sm"
                  variant="primary"
                  isDisabled={uploading > 0 || moving}
                  isPending={uploading > 0}
                  onPress={() => fileInputRef.current?.click()}
                >
                  {({ isPending }) => (
                    <>
                      {isPending ? (
                        <Spinner color="current" size="sm" />
                      ) : (
                        <CloudArrowUpIn className="size-4" />
                      )}
                      <span className="hidden sm:inline">Загрузить</span>
                    </>
                  )}
                </Button>
              ) : null}
              {owner ? (
                <Button
                  aria-label="Новая папка"
                  size="sm"
                  variant="secondary"
                  isDisabled={creatingFolder || moving}
                  isPending={creatingFolder}
                  onPress={() => void handleCreateFolder()}
                >
                  {({ isPending }) => (
                    <>
                      {isPending ? (
                        <Spinner color="current" size="sm" />
                      ) : (
                        <FolderPlus className="size-4" />
                      )}
                      <span className="hidden sm:inline">Новая папка</span>
                    </>
                  )}
                </Button>
              ) : null}
            </div>
          </div>
        </header>

        {isLg ? (
          <Resizable
            autoSaveId={RESIZABLE_AUTO_SAVE_ID}
            className="min-h-0 flex-1"
            orientation="horizontal"
          >
            <Resizable.Panel
              id={TREE_PANEL_ID}
              className="flex min-h-0 min-w-0 flex-col"
              defaultSize={30}
              maxSize={50}
              minSize={18}
            >
              {treePanel}
            </Resizable.Panel>
            <Resizable.Handle
              aria-label="Изменить ширину панели содержимого"
              type="line"
              withIndicator
            />
            <Resizable.Panel
              id={CONTENT_PANEL_ID}
              className="flex min-h-0 min-w-0 flex-col"
              defaultSize={70}
              minSize={40}
            >
              {contentPanel}
            </Resizable.Panel>
          </Resizable>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {mobileShowContent ? contentPanel : treePanel}
          </div>
        )}
      </div>

      <FileGroupMembersDialog
        detail={detail}
        folderId={panelFolderId ?? undefined}
        groupId={groupId}
        isOpen={membersOpen}
        onChanged={apply}
        onOpenChange={setMembersOpen}
      />

      <FileGroupWritersDialog
        detail={detail}
        file={writersFor}
        folderId={panelFolderId ?? undefined}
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
              <Modal.Heading>Название каталога</Modal.Heading>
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

      {previewFile ? (
        <DialogImagePreview
          filename={previewFile.name}
          isOpen
          url={`/spa/api/file-groups/${groupId}/files/${previewFile.id}/content`}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}
    </div>
  );
}
