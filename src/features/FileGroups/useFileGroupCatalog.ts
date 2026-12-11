'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAlert, useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { subscribeMercure } from '@/lib/mercure';
import { downloadAuthedFile } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';

import {
  createFileGroupFile,
  createFileGroupFolder,
  deleteFileGroup,
  deleteFileGroupFile,
  deleteFileGroupFolder,
  fetchFileGroup,
  leaveFileGroup,
  renameFileGroup,
  renameFileGroupFile,
  renameFileGroupFolder,
  transferFileGroupItems,
  uploadFileGroupFile,
  type FileGroupCreatableFormat,
  type FileGroupDetail,
  type FileGroupFileItem,
  type FileGroupTransferMode,
} from './api';
import {
  buildFileGroupAccessNotice,
  diffFileGroupAccess,
  isFileGroupAccessError,
  type FileGroupAccessEvent,
} from './fileGroupAccessNotice';
import {
  getCachedFileGroupDetail,
  getCachedFileGroupFolders,
  invalidateCachedFileGroupDetail,
  removeCachedFileGroup,
  setCachedFileGroupDetail,
} from './fileGroupCache';
import {
  MAX_FILE_BYTES,
  buildGroupTree,
  buildNewFolderPromptOptions,
  fileIdFromKey,
  fileKey,
  filesLabel,
  findTreePath,
  folderIdFromKey,
  foldersLabel,
  prepareTransferIds,
} from './fileGroupUtils';

const FOLDER_HISTORY_LIMIT = 50;

export const TEMPLATE_LABEL: Record<DocumentOfficeTemplate, string> = {
  order: 'Приказ',
  protocol: 'Протокол',
  directive: 'Распоряжение',
  decision: 'Решение',
  contract: 'Договор',
  letter: 'Письмо',
  'service-note': 'Служебная записка',
  'report-note': 'Докладная записка',
};

export const CREATE_FILE_PROMPTS: Record<
  FileGroupCreatableFormat,
  { title: string; defaultName: string; placeholder: string }
> = {
  excalidraw: {
    title: 'Новая схема (.excalidraw)',
    defaultName: 'Новая схема',
    placeholder: 'Например, «Схема согласования»',
  },
  docx: {
    title: 'Новый документ Word (.docx)',
    defaultName: 'Новый документ Word',
    placeholder: 'Например, «Договор»',
  },
  xlsx: {
    title: 'Новая таблица Excel (.xlsx)',
    defaultName: 'Новая таблица Excel',
    placeholder: 'Например, «Смета»',
  },
  pptx: {
    title: 'Новая презентация PowerPoint (.pptx)',
    defaultName: 'Новая презентация PowerPoint',
    placeholder: 'Например, «Отчёт»',
  },
  pdf: {
    title: 'Новый документ PDF (.pdf)',
    defaultName: 'Новый документ PDF',
    placeholder: 'Например, «Заявление»',
  },
};

export type ActiveTransfer = {
  mode: FileGroupTransferMode;
  names: string[];
  targetName: string;
  fileIds: number[];
  folderIds: number[];
};

type FileGroupRealtimeEvent = {
  type?: string;
  senderId?: number;
};

type UseFileGroupCatalogOptions = {
  groupId: number | null;
  basePath: string;
  onGroupRemoved?: (groupId: number) => void;
  onGroupDetailSynced?: (detail: FileGroupDetail) => void;
};

export function useFileGroupCatalog({
  groupId,
  basePath,
  onGroupRemoved,
  onGroupDetailSynced,
}: UseFileGroupCatalogOptions) {
  const router = useRouter();
  const alertDialog = useAlert();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const searchParams = useSearchParams();

  const folderParam = searchParams.get('folder');
  const fileParam = searchParams.get('file');
  const parsedFolder = folderParam ? Number.parseInt(folderParam, 10) : undefined;
  const parsedFile = fileParam ? Number.parseInt(fileParam, 10) : undefined;
  const requestedFolderId = parsedFolder && parsedFolder > 0 ? parsedFolder : null;
  const requestedFileId = parsedFile && parsedFile > 0 ? parsedFile : null;

  const [folderHistory, setFolderHistory] = useState<{
    ids: Array<number | null>;
    index: number;
  }>(() => ({ ids: [requestedFolderId], index: 0 }));

  const [detail, setDetail] = useState<FileGroupDetail | null>(() =>
    groupId != null ? getCachedFileGroupDetail(groupId) : null,
  );
  const [loading, setLoading] = useState(() =>
    groupId != null ? getCachedFileGroupDetail(groupId) === null : false,
  );
  const [failedGroupId, setFailedGroupId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [creating, setCreating] = useState(false);
  const [templateAction, setTemplateAction] = useState<'edit' | 'save' | null>(null);
  const [transferring, setTransferring] = useState<ActiveTransfer | null>(null);
  const [selectedFileId, setSelectedFileId] = useState<number | null>(null);

  const detailRef = useRef<FileGroupDetail | null>(detail);
  const accessNoticeRef = useRef(false);
  const accessLeaveRef = useRef(false);
  const appliedFileLinkRef = useRef<number | null>(null);

  const commit = useCallback(
    (next: FileGroupDetail) => {
      detailRef.current = next;
      setDetail(next);
      setCachedFileGroupDetail(next);
      onGroupDetailSynced?.(next);
    },
    [onGroupDetailSynced],
  );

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
      if (leave) {
        if (groupId != null) {
          removeCachedFileGroup(groupId);
          onGroupRemoved?.(groupId);
        }
        router.push('/file-groups');
      }
    },
    [alertDialog, groupId, onGroupRemoved, router],
  );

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
    if (groupId == null) return;
    const hasCache = detailRef.current !== null && detailRef.current.group.id === groupId;
    if (!hasCache) setLoading(true);
    setFailedGroupId(null);
    try {
      const next = await fetchFileGroup(groupId, undefined, { silent: true });
      const previous = detailRef.current;
      commit(next);
      setFailedGroupId(null);
      void announceAccess(diffFileGroupAccess(previous, next), {
        groupName: next.group.name,
        ownerName: next.group.owner.fullName,
      });
    } catch (error) {
      if (isFileGroupAccessError(error) && detailRef.current) {
        reportAccessLost();
      } else {
        detailRef.current = null;
        setDetail(null);
        setFailedGroupId(groupId);
        if (!isFileGroupAccessError(error)) {
          toast.error('Каталог не загрузился', {
            description: 'Проверьте соединение и попробуйте ещё раз.',
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [announceAccess, commit, groupId, reportAccessLost]);

  useEffect(() => {
    if (groupId == null) {
      detailRef.current = null;
      setDetail(null);
      setFailedGroupId(null);
      setLoading(false);
      return;
    }
    const cached = getCachedFileGroupDetail(groupId);
    detailRef.current = cached;
    setDetail(cached);
    setFailedGroupId(null);
    setLoading(cached === null);
    accessNoticeRef.current = false;
    accessLeaveRef.current = false;
    appliedFileLinkRef.current = null;
    setSelectedFileId(null);
    setFolderHistory({ ids: [requestedFolderId], index: 0 });
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- перезагружаем только при смене groupId
  }, [groupId]);

  const refresh = useCallback(async () => {
    if (groupId == null) return;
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
        toast.error('Каталог не обновился', {
          description: 'Проверьте соединение и попробуйте ещё раз.',
        });
      }
    } finally {
      setRefreshing(false);
    }
  }, [announceAccess, commit, groupId, reportAccessLost]);

  useEffect(() => {
    if (groupId == null) return;
    return subscribeMercure(`/file-groups/${groupId}`, {
      onMessage: (raw) => {
        let data: FileGroupRealtimeEvent;
        try {
          data = JSON.parse(raw) as FileGroupRealtimeEvent;
        } catch {
          return;
        }
        if (data.type === 'group_deleted') {
          removeCachedFileGroup(groupId);
          onGroupRemoved?.(groupId);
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
  }, [announceAccess, currentUserId, groupId, onGroupRemoved, refresh, router]);

  const tree = useMemo(
    () => buildGroupTree(detail?.group.name ?? '', detail?.folders ?? [], detail?.files ?? []),
    [detail],
  );

  const folderIds = useMemo(
    () => new Set((detail?.folders ?? []).map((folder) => folder.id)),
    [detail],
  );

  const panelFolderId = requestedFolderId && folderIds.has(requestedFolderId) ? requestedFolderId : null;

  const path = useMemo(() => findTreePath(tree, panelFolderId), [panelFolderId, tree]);

  const folderUrl = useCallback(
    (id: number | null) => (id === null ? basePath : `${basePath}?folder=${id}`),
    [basePath],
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
      setSelectedFileId(null);
      rememberFolder(id ?? null, options?.replace ? 'replace' : 'push');
      router.replace(folderUrl(id ?? null), { scroll: false });
    },
    [folderUrl, rememberFolder, router],
  );

  const goHistory = useCallback(
    (delta: -1 | 1) => {
      const target = folderHistory.index + delta;
      if (target < 0 || target >= folderHistory.ids.length) return;
      setSelectedFileId(null);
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

  // Deep-link ?folder=&file=
  useEffect(() => {
    if (groupId == null || requestedFileId == null) {
      appliedFileLinkRef.current = null;
      return;
    }
    if (!detail || detail.group.id !== groupId || appliedFileLinkRef.current === requestedFileId) {
      return;
    }
    const file = detail.files.find((item) => item.id === requestedFileId);
    if (!file) return;
    appliedFileLinkRef.current = requestedFileId;
    setSelectedFileId(file.id);
    if ((file.folderId ?? null) === panelFolderId) return;
    const params = new URLSearchParams({ file: String(file.id) });
    if (file.folderId != null) params.set('folder', String(file.folderId));
    rememberFolder(file.folderId ?? null, 'replace');
    router.replace(`${basePath}?${params}`, { scroll: false });
  }, [basePath, detail, groupId, panelFolderId, rememberFolder, requestedFileId, router]);

  const downloadFile = useCallback(
    (file: FileGroupFileItem) => {
      if (groupId == null) return;
      const url = `/spa/api/file-groups/${groupId}/files/${file.id}/content`;
      void downloadAuthedFile(url, file.name).catch(() => undefined);
    },
    [groupId],
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (groupId == null) return;
      const accepted = files.filter((file) => file.size <= MAX_FILE_BYTES);
      if (accepted.length < files.length) {
        toast.error('Файл больше 10 МБ', { description: 'Такие файлы каталог не примет.' });
      }
      if (accepted.length === 0) return;
      setUploading(accepted.length);
      try {
        let latest: FileGroupDetail | null = null;
        const renamed: string[] = [];
        for (const file of accepted) {
          const res = await uploadFileGroupFile(groupId, file, panelFolderId ?? undefined);
          latest = res;
          if (res.uploadedFileName && res.uploadedFileName !== file.name) {
            renamed.push(res.uploadedFileName);
          }
          setUploading((current) => current - 1);
        }
        if (latest) commit(latest);
        if (accepted.length === 1 && renamed.length === 1) {
          toast.success(`Файл загружен как «${renamed[0]}»`);
        } else if (renamed.length > 0) {
          toast.success(`Загружено файлов: ${accepted.length}`, {
            description: 'Совпадающие имена дополнены (1), чтобы сохранить оба файла.',
          });
        } else {
          toast.success(accepted.length === 1 ? 'Файл загружен' : `Загружено файлов: ${accepted.length}`);
        }
      } catch {
        await load();
      } finally {
        setUploading(0);
      }
    },
    [commit, groupId, load, panelFolderId],
  );

  const handleTransfer = useCallback(
    async (
      mode: FileGroupTransferMode,
      keys: string[],
      targetGroupId: number,
      targetFolderId: number | null,
      targetGroupName?: string,
    ): Promise<boolean> => {
      if (groupId == null) return false;
      const { folderIds, fileIds } = prepareTransferIds({
        mode,
        keys,
        sameGroup: targetGroupId === groupId,
        targetFolderId,
        folders: detail?.folders ?? [],
        files: detail?.files ?? [],
      });

      if (folderIds.length === 0 && fileIds.length === 0) return true;

      const names = [
        ...folderIds.map((id) => detail?.folders.find((folder) => folder.id === id)?.name ?? 'Папка'),
        ...fileIds.map((id) => detail?.files.find((file) => file.id === id)?.name ?? 'Файл'),
      ];

      const isSameGroup = targetGroupId === groupId;
      const resolvedTargetGroupName =
        targetGroupName ?? (isSameGroup ? detail?.group.name : undefined) ?? 'каталог';
      let targetName: string;
      let targetLabel: string;
      if (isSameGroup) {
        if (targetFolderId === null) {
          targetName = `корень «${resolvedTargetGroupName}»`;
          targetLabel = resolvedTargetGroupName;
        } else {
          const folderName =
            detail?.folders.find((folder) => folder.id === targetFolderId)?.name ?? 'папку';
          targetName = `«${folderName}»`;
          targetLabel = folderName;
        }
      } else if (targetFolderId === null) {
        targetName = `«${resolvedTargetGroupName}»`;
        targetLabel = resolvedTargetGroupName;
      } else {
        const cachedFolders = getCachedFileGroupFolders(targetGroupId);
        const folderName = cachedFolders?.find((folder) => folder.id === targetFolderId)?.name;
        targetName = folderName ? `«${resolvedTargetGroupName}» / «${folderName}»` : `«${resolvedTargetGroupName}»`;
        targetLabel = folderName ? `${resolvedTargetGroupName} / ${folderName}` : resolvedTargetGroupName;
      }

      setTransferring({
        mode,
        names,
        targetName,
        fileIds,
        folderIds,
      });

      try {
        const res = await transferFileGroupItems(groupId, {
          mode,
          fileIds,
          folderIds,
          targetGroupId,
          targetFolderId,
          sourceFolderId: panelFolderId ?? 0,
        });
        commit(res);

        if (
          mode === 'move' &&
          targetGroupId !== groupId &&
          panelFolderId != null &&
          !res.folders.some((f) => f.id === panelFolderId)
        ) {
          navigateFolder(res.folderId ?? null, { replace: true });
        }

        if (targetGroupId !== groupId) {
          invalidateCachedFileGroupDetail(targetGroupId);
        }

        if (
          mode === 'move' &&
          targetGroupId !== groupId &&
          selectedFileId != null &&
          (fileIds.includes(selectedFileId) || !res.files.some((f) => f.id === selectedFileId))
        ) {
          setSelectedFileId(null);
        }

        if (res.transferredCount === 0) {
          return true;
        }

        const renamed = res.renamed ?? [];
        const count = res.transferredCount;
        if (count === 1 && renamed.length === 1) {
          toast.success(
            mode === 'copy'
              ? `Скопировано как «${renamed[0]}»`
              : `Перенесено как «${renamed[0]}»`,
          );
        } else if (count === 1) {
          toast.success(
            mode === 'copy'
              ? `Скопировано в «${targetLabel}»`
              : `Перемещено в «${targetLabel}»`,
          );
        } else if (renamed.length > 0) {
          toast.success(
            mode === 'copy'
              ? `Скопировано объектов: ${count}`
              : `Перенесено объектов: ${count}`,
            {
              description: 'Совпадающие имена в целевой папке дополнены (1).',
            },
          );
        } else {
          toast.success(
            mode === 'copy'
              ? `Скопировано объектов: ${count}`
              : `Перенесено объектов: ${count}`,
          );
        }
        return true;
      } catch {
        await load();
        return false;
      } finally {
        setTransferring(null);
      }
    },
    [commit, detail, groupId, load, navigateFolder, panelFolderId, selectedFileId],
  );

  const handleMove = useCallback(
    (keys: string[], targetFolderId: number | null) => {
      if (groupId == null) return Promise.resolve(false);
      return handleTransfer('move', keys, groupId, targetFolderId);
    },
    [groupId, handleTransfer],
  );

  const handleCreateFolder = useCallback(
    async (targetParentId?: number | null) => {
      if (groupId == null) return;
      const parentId = targetParentId === undefined ? panelFolderId : targetParentId;
      const value = await promptDialog(
        buildNewFolderPromptOptions(detail?.folders, parentId ?? null),
      );
      const name = value?.trim();
      if (!name) return;
      const duplicate = detail?.folders.some(
        (folder) =>
          (folder.parentId ?? null) === (parentId ?? null) &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (duplicate) {
        toast.error('Папка с таким названием уже есть');
        return;
      }
      setCreating(true);
      try {
        commit(await createFileGroupFolder(groupId, name, parentId ?? undefined));
        toast.success('Папка создана');
      } catch {
        // apiFetch показывает причину
      } finally {
        setCreating(false);
      }
    },
    [commit, detail?.folders, groupId, panelFolderId, promptDialog],
  );

  const handleCreateFile = useCallback(
    async (format: FileGroupCreatableFormat) => {
      if (groupId == null) return;
      const spec = CREATE_FILE_PROMPTS[format];
      const value = await promptDialog({
        title: spec.title,
        label: 'Название файла',
        defaultValue: spec.defaultName,
        fallbackValue: spec.defaultName,
        selectOnOpen: true,
        placeholder: spec.placeholder,
        required: true,
        confirmLabel: 'Создать',
      });
      const name = value?.trim();
      if (!name) return;
      setCreating(true);
      try {
        const created = await createFileGroupFile(groupId, format, name, panelFolderId ?? undefined);
        commit(created);
        const expected = name.toLowerCase().endsWith(`.${format}`) ? name : `${name}.${format}`;
        if (created.createdFileName && created.createdFileName !== expected) {
          toast.success(`Файл создан как «${created.createdFileName}»`);
        }
        const folderQuery = panelFolderId ? `?folder=${panelFolderId}` : '';
        router.push(`/file-groups/${groupId}/files/${created.createdFileId}/edit${folderQuery}`);
      } catch {
        // apiFetch показывает причину
      } finally {
        setCreating(false);
      }
    },
    [commit, groupId, panelFolderId, promptDialog, router],
  );

  const templateTargetName = useMemo(() => {
    if (panelFolderId !== null) {
      const folderName = detail?.folders.find((folder) => folder.id === panelFolderId)?.name?.trim();
      if (folderName) return folderName;
    }
    const groupName = detail?.group.name?.trim();
    return groupName || null;
  }, [detail, panelFolderId]);

  const handleCreateFromTemplate = useCallback(
    async (
      template: DocumentOfficeTemplate,
      withAutofill: boolean,
      openEditor = true,
      onDone?: () => void,
    ) => {
      if (groupId == null) return;
      const baseName = TEMPLATE_LABEL[template];
      setCreating(true);
      setTemplateAction(openEditor ? 'edit' : 'save');
      try {
        const created = await createFileGroupFile(
          groupId,
          'docx',
          baseName,
          panelFolderId ?? undefined,
          { template, autofill: withAutofill },
        );
        commit(created);
        onDone?.();
        const expected = `${baseName}.docx`;
        if (created.createdFileName && created.createdFileName !== expected) {
          toast.success(`Файл создан как «${created.createdFileName}»`);
        } else if (!openEditor) {
          const targetLabel = templateTargetName ? `«${templateTargetName}»` : 'каталог';
          toast.success(`Файл «${created.createdFileName ?? expected}» сохранён в ${targetLabel}`);
        }
        if (openEditor) {
          const folderQuery = panelFolderId ? `?folder=${panelFolderId}` : '';
          router.push(`/file-groups/${groupId}/files/${created.createdFileId}/edit${folderQuery}`);
        } else {
          setSelectedFileId(created.createdFileId);
        }
      } catch {
        // apiFetch показывает причину
      } finally {
        setCreating(false);
        setTemplateAction(null);
      }
    },
    [commit, groupId, panelFolderId, router, templateTargetName],
  );

  const handleRenameGroup = useCallback(
    async (nextName: string) => {
      if (!detail || groupId == null) return false;
      const trimmed = nextName.trim();
      if (!trimmed || trimmed === detail.group.name) return true;
      await renameFileGroup(groupId, trimmed);
      commit({ ...detail, group: { ...detail.group, name: trimmed } });
      toast.success('Каталог переименован');
      return true;
    },
    [commit, detail, groupId],
  );

  const handleDeleteGroup = useCallback(async () => {
    if (!detail || groupId == null) return;
    const ok = await confirmDialog({
      title: `Удалить каталог «${detail.group.name}»?`,
      message: 'Вместе с папками и всеми файлами. Отменить это будет нельзя.',
      confirmLabel: 'Удалить каталог',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteFileGroup(groupId);
      removeCachedFileGroup(groupId);
      onGroupRemoved?.(groupId);
      toast.success('Каталог удалён');
      router.push('/file-groups');
    } catch {
      // apiFetch показывает причину
    }
  }, [confirmDialog, detail, groupId, onGroupRemoved, router]);

  const handleLeaveGroup = useCallback(async () => {
    if (!detail || groupId == null) return;
    const ok = await confirmDialog({
      title: `Покинуть каталог «${detail.group.name}»?`,
      message: 'Доступ к файлам каталога пропадет. Вернуться сможет только создатель.',
      confirmLabel: 'Покинуть',
      danger: true,
    });
    if (!ok) return;
    try {
      await leaveFileGroup(groupId);
      removeCachedFileGroup(groupId);
      onGroupRemoved?.(groupId);
      toast.success('Вы покинули каталог');
      router.push('/file-groups');
    } catch {
      // apiFetch показывает причину
    }
  }, [confirmDialog, detail, groupId, onGroupRemoved, router]);

  const handleRenameFolder = useCallback(
    async (id: number, currentName: string) => {
      if (groupId == null) return;
      const value = await promptDialog({
        title: 'Переименовать папку',
        label: 'Название папки',
        defaultValue: currentName,
        required: true,
        confirmLabel: 'Сохранить',
      });
      const name = value?.trim();
      if (!name || name === currentName) return;
      const targetFolder = detail?.folders.find((folder) => folder.id === id);
      const parentId = targetFolder?.parentId ?? panelFolderId ?? null;
      const duplicate = detail?.folders.some(
        (folder) =>
          folder.id !== id &&
          (folder.parentId ?? null) === parentId &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (duplicate) {
        toast.error('Папка с таким названием уже есть');
        return;
      }
      try {
        commit(await renameFileGroupFolder(groupId, id, name));
        toast.success('Папка переименована');
      } catch {
        // apiFetch показывает причину
      }
    },
    [commit, detail?.folders, groupId, panelFolderId, promptDialog],
  );

  const handleDeleteFolder = useCallback(
    async (id: number, name: string) => {
      if (groupId == null) return;
      const ok = await confirmDialog({
        title: `Удалить папку «${name}»?`,
        message: 'Всё, что внутри, тоже удалится.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;
      try {
        const next = await deleteFileGroupFolder(groupId, id);
        commit(next);
        if (id === panelFolderId) navigateFolder(next.folderId ?? null, { replace: true });
        toast.success('Папка удалена');
      } catch {
        // apiFetch показывает причину
      }
    },
    [commit, confirmDialog, groupId, navigateFolder, panelFolderId],
  );

  const handleRenameFile = useCallback(
    async (file: FileGroupFileItem) => {
      if (groupId == null) return;
      const dot = file.name.lastIndexOf('.');
      const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : '';
      const value = await promptDialog({
        title: ext ? `Переименовать (.${ext})` : 'Переименовать',
        label: 'Имя файла',
        defaultValue: file.name,
        required: true,
        confirmLabel: 'Сохранить',
      });
      const name = value?.trim();
      if (!name || name === file.name) return;
      try {
        const next = await renameFileGroupFile(groupId, file.id, name, panelFolderId ?? undefined);
        commit(next);
        const finalName = next.renamedFileName ?? name;
        toast.success(
          finalName === name ? 'Файл переименован' : `Файл переименован в «${finalName}»`,
        );
      } catch {
        // apiFetch показывает причину
      }
    },
    [commit, groupId, panelFolderId, promptDialog],
  );

  const handleDeleteFile = useCallback(
    async (file: FileGroupFileItem) => {
      if (groupId == null) return;
      const ok = await confirmDialog({
        title: `Удалить файл «${file.name}»?`,
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;
      try {
        commit(await deleteFileGroupFile(groupId, file.id));
        if (selectedFileId === file.id) setSelectedFileId(null);
        toast.success('Файл удалён');
      } catch {
        // apiFetch показывает причину
      }
    },
    [commit, confirmDialog, groupId, selectedFileId],
  );

  const handleDeletePicked = useCallback(
    async (keys: string[]) => {
      if (groupId == null || !detail) return false;
      const folderIdsToDelete = keys
        .map(folderIdFromKey)
        .filter((id): id is number => typeof id === 'number');
      const fileIdsToDelete = keys
        .map(fileIdFromKey)
        .filter((id): id is number => typeof id === 'number');
      const count = folderIdsToDelete.length + fileIdsToDelete.length;
      if (count === 0) return false;

      const parts: string[] = [];
      if (folderIdsToDelete.length > 0) parts.push(foldersLabel(folderIdsToDelete.length));
      if (fileIdsToDelete.length > 0) parts.push(filesLabel(fileIdsToDelete.length));
      const subject = parts.join(' и ');

      const ok = await confirmDialog({
        title: `Удалить ${subject}?`,
        message:
          folderIdsToDelete.length > 0
            ? 'Содержимое выбранных папок тоже удалится. Отменить это нельзя.'
            : 'Отменить удаление будет нельзя.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return false;

      try {
        let latest: FileGroupDetail | null = null;
        for (const id of folderIdsToDelete) {
          latest = await deleteFileGroupFolder(groupId, id);
        }
        for (const id of fileIdsToDelete) {
          latest = await deleteFileGroupFile(groupId, id);
        }
        if (latest) commit(latest);
        if (selectedFileId != null && fileIdsToDelete.includes(selectedFileId)) {
          setSelectedFileId(null);
        }
        toast.success(`Удалено: ${subject}`);
        return true;
      } catch {
        await load();
        return false;
      }
    },
    [commit, confirmDialog, detail, groupId, load, selectedFileId],
  );

  const effectiveLoading =
    loading || (groupId != null && detail?.group.id !== groupId && failedGroupId !== groupId);

  return {
    detail,
    loading: effectiveLoading,
    refreshing,
    uploading,
    creating,
    templateAction,
    transferring,
    panelFolderId,
    parentFolderId,
    path,
    canGoBack,
    canGoForward,
    canGoUp,
    requestedFileId,
    selectedFileId,
    setSelectedFileId,
    templateTargetName,
    apply: commit,
    refresh,
    navigateFolder,
    goHistory,
    downloadFile,
    uploadFiles,
    handleTransfer,
    handleMove,
    handleCreateFolder,
    handleCreateFile,
    handleCreateFromTemplate,
    handleRenameGroup,
    handleDeleteGroup,
    handleLeaveGroup,
    handleRenameFolder,
    handleDeleteFolder,
    handleRenameFile,
    handleDeleteFile,
    handleDeletePicked,
    fileKeySelected: selectedFileId != null ? fileKey(selectedFileId) : null,
  };
}
