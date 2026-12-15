'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useAlert, useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { subscribeMercure } from '@/lib/mercure';
import { fileGroupRemoved } from '@/redux/fileGroups/fileGroupsSlice';
import {
  createFileGroupFileThunk,
  createFileGroupFolderThunk,
  deleteFileGroupFileThunk,
  deleteFileGroupFolderThunk,
  deleteFileGroupThunk,
  fetchFileGroupDetail,
  leaveFileGroupThunk,
  renameFileGroupFileThunk,
  renameFileGroupFolderThunk,
  renameFileGroupThunk,
  transferFileGroupItemsThunk,
  uploadFileGroupFileThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { store } from '@/redux/store';
import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';
import type {
  FileGroupCreatableFormat,
  FileGroupDetail,
  FileGroupFileItem,
  FileGroupTransferMode,
} from '@/types/features/fileGroups';

import { fileGroupFileContentUrl } from './api';
import {
  buildFileGroupAccessNotice,
  diffFileGroupAccess,
  isFileGroupAccessError,
  type FileGroupAccessEvent,
} from './fileGroupAccessNotice';
import {
  MAX_FILE_BYTES,
  buildGroupTree,
  buildNewFolderPromptOptions,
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
};

export function useFileGroupCatalog({ groupId, basePath }: UseFileGroupCatalogOptions) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const alertDialog = useAlert();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const detail = useAppSelector((state) =>
    groupId != null ? (state.fileGroups.detailsById[groupId] ?? null) : null,
  );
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

  const [loading, setLoading] = useState(() => groupId != null && detail === null);
  const [failedGroupId, setFailedGroupId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [creating, setCreating] = useState(false);
  const [templateAction, setTemplateAction] = useState<'edit' | 'save' | null>(null);
  const [transferring, setTransferring] = useState<ActiveTransfer | null>(null);
  const [selectedFileId, setSelectedFileId] = useState<number | null>(null);

  const detailRef = useRef<FileGroupDetail | null>(detail);
  const groupIdRef = useRef<number | null>(groupId);
  const transferringRef = useRef(false);
  const deletingSelfRef = useRef(false);
  const accessNoticeRef = useRef(false);
  const accessLeaveRef = useRef(false);
  const appliedFileLinkRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    detailRef.current = detail;
    groupIdRef.current = groupId;
  });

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
          dispatch(fileGroupRemoved(groupId));
        }
        router.push('/file-groups');
      }
    },
    [alertDialog, dispatch, groupId, router],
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
    const previous = store.getState().fileGroups.detailsById[groupId] ?? null;
    if (!previous) setLoading(true);
    setFailedGroupId(null);
    try {
      const next = await dispatch(fetchFileGroupDetail(groupId, undefined, { silent: true }));
      if (groupIdRef.current !== groupId) return;
      setFailedGroupId(null);
      void announceAccess(diffFileGroupAccess(previous, next), {
        groupName: next.group.name,
        ownerName: next.group.owner.fullName,
      });
    } catch (error) {
      if (groupIdRef.current !== groupId) return;
      if (isFileGroupAccessError(error) && previous) {
        reportAccessLost();
      } else {
        setFailedGroupId(groupId);
        if (!isFileGroupAccessError(error)) {
          toast.error('Каталог не загрузился', {
            description: 'Проверьте соединение и попробуйте ещё раз.',
          });
        }
      }
    } finally {
      if (groupIdRef.current === groupId) {
        setLoading(false);
      }
    }
  }, [announceAccess, dispatch, groupId, reportAccessLost]);

  useEffect(() => {
    if (groupId == null) {
      setFailedGroupId(null);
      setLoading(false);
      return;
    }
    const cached = store.getState().fileGroups.detailsById[groupId] ?? null;
    setFailedGroupId(null);
    setLoading(cached === null);
    deletingSelfRef.current = false;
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
    const previous = store.getState().fileGroups.detailsById[groupId] ?? null;
    try {
      const next = await dispatch(fetchFileGroupDetail(groupId, undefined, { silent: true }));
      if (groupIdRef.current !== groupId) return;
      void announceAccess(diffFileGroupAccess(previous, next), {
        groupName: next.group.name,
        ownerName: next.group.owner.fullName,
      });
    } catch (error) {
      if (groupIdRef.current !== groupId) return;
      if (isFileGroupAccessError(error)) {
        reportAccessLost();
      } else {
        toast.error('Каталог не обновился', {
          description: 'Проверьте соединение и попробуйте ещё раз.',
        });
      }
    } finally {
      if (groupIdRef.current === groupId) {
        setRefreshing(false);
      }
    }
  }, [announceAccess, dispatch, groupId, reportAccessLost]);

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
          const previous = detailRef.current;
          if (currentUserId != null && data.senderId === currentUserId) {
            dispatch(fileGroupRemoved(groupId));
            if (!deletingSelfRef.current) {
              toast.success('Каталог удалён');
            }
            router.push('/file-groups');
            return;
          }
          if (!previous) {
            dispatch(fileGroupRemoved(groupId));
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
  }, [announceAccess, currentUserId, dispatch, groupId, refresh, router]);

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
      void downloadAuthedFile(fileGroupFileContentUrl(groupId, file.id), file.name).catch(
        () => undefined,
      );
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
      let remaining = accepted.length;
      setUploading((current) => current + remaining);
      try {
        const renamed: string[] = [];
        for (const file of accepted) {
          const res = await dispatch(
            uploadFileGroupFileThunk(groupId, file, panelFolderId ?? undefined),
          );
          if (res.uploadedFileName && res.uploadedFileName !== file.name) {
            renamed.push(res.uploadedFileName);
          }
          remaining -= 1;
          setUploading((current) => Math.max(0, current - 1));
        }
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
        if (remaining > 0) {
          setUploading((current) => Math.max(0, current - remaining));
        }
      }
    },
    [dispatch, groupId, load, panelFolderId],
  );

  const handleTransfer = useCallback(
    async (
      mode: FileGroupTransferMode,
      keys: string[],
      targetGroupId: number,
      targetFolderId: number | null,
      targetGroupName?: string,
    ): Promise<boolean> => {
      if (groupId == null || transferringRef.current) return false;
      const { folderIds: nextFolderIds, fileIds } = prepareTransferIds({
        mode,
        keys,
        sameGroup: targetGroupId === groupId,
        targetFolderId,
        folders: detail?.folders ?? [],
        files: detail?.files ?? [],
      });

      if (nextFolderIds.length === 0 && fileIds.length === 0) return true;

      const names = [
        ...nextFolderIds.map((id) => detail?.folders.find((folder) => folder.id === id)?.name ?? 'Папка'),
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
        const fgState = store.getState().fileGroups;
        const targetFolders =
          fgState.foldersByGroup[targetGroupId] ?? fgState.detailsById[targetGroupId]?.folders;
        const folderName = targetFolders?.find((folder) => folder.id === targetFolderId)?.name;
        targetName = folderName
          ? `«${resolvedTargetGroupName}» / «${folderName}»`
          : `«${resolvedTargetGroupName}»`;
        targetLabel = folderName ? `${resolvedTargetGroupName} / ${folderName}` : resolvedTargetGroupName;
      }

      transferringRef.current = true;
      setTransferring({
        mode,
        names,
        targetName,
        fileIds,
        folderIds: nextFolderIds,
      });

      try {
        const res = await dispatch(
          transferFileGroupItemsThunk(groupId, {
            mode,
            fileIds,
            folderIds: nextFolderIds,
            targetGroupId,
            targetFolderId,
            sourceFolderId: panelFolderId ?? 0,
          }),
        );

        if (
          mode === 'move' &&
          targetGroupId !== groupId &&
          panelFolderId != null &&
          !res.folders.some((f) => f.id === panelFolderId)
        ) {
          navigateFolder(res.folderId ?? null, { replace: true });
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
        transferringRef.current = false;
        setTransferring(null);
      }
    },
    [detail, dispatch, groupId, load, navigateFolder, panelFolderId, selectedFileId],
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
        await dispatch(createFileGroupFolderThunk(groupId, name, parentId ?? undefined));
        toast.success('Папка создана');
      } catch {
        // apiFetch показывает причину
      } finally {
        setCreating(false);
      }
    },
    [detail?.folders, dispatch, groupId, panelFolderId, promptDialog],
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
        const created = await dispatch(
          createFileGroupFileThunk(groupId, format, name, panelFolderId ?? undefined),
        );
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
    [dispatch, groupId, panelFolderId, promptDialog, router],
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
        const created = await dispatch(
          createFileGroupFileThunk(groupId, 'docx', baseName, panelFolderId ?? undefined, {
            template,
            autofill: withAutofill,
          }),
        );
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
    [dispatch, groupId, panelFolderId, router, templateTargetName],
  );

  const handleRenameGroup = useCallback(
    async (nextName: string) => {
      if (!detail || groupId == null) return false;
      const trimmed = nextName.trim();
      if (!trimmed || trimmed === detail.group.name) return true;
      await dispatch(renameFileGroupThunk(groupId, trimmed));
      toast.success('Каталог переименован');
      return true;
    },
    [detail, dispatch, groupId],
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
    deletingSelfRef.current = true;
    try {
      await dispatch(deleteFileGroupThunk(groupId));
      toast.success('Каталог удалён');
      router.push('/file-groups');
    } catch {
      deletingSelfRef.current = false;
      // apiFetch показывает причину
    }
  }, [confirmDialog, detail, dispatch, groupId, router]);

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
      await dispatch(leaveFileGroupThunk(groupId));
      toast.success('Вы покинули каталог');
      router.push('/file-groups');
    } catch {
      // apiFetch показывает причину
    }
  }, [confirmDialog, detail, dispatch, groupId, router]);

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
      const parentId = targetFolder ? targetFolder.parentId : (panelFolderId ?? null);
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
        await dispatch(renameFileGroupFolderThunk(groupId, id, name));
        toast.success('Папка переименована');
      } catch {
        // apiFetch показывает причину
      }
    },
    [detail?.folders, dispatch, groupId, panelFolderId, promptDialog],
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
      const fallbackParentId = detail?.folders.find((folder) => folder.id === id)?.parentId ?? null;
      try {
        const next = await dispatch(deleteFileGroupFolderThunk(groupId, id));
        if (panelFolderId != null && !next.folders.some((folder) => folder.id === panelFolderId)) {
          const targetFolderId =
            fallbackParentId != null && next.folders.some((folder) => folder.id === fallbackParentId)
              ? fallbackParentId
              : (next.folderId ?? null);
          navigateFolder(targetFolderId, { replace: true });
        }
        toast.success('Папка удалена');
      } catch {
        // apiFetch показывает причину
      }
    },
    [confirmDialog, detail?.folders, dispatch, groupId, navigateFolder, panelFolderId],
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
        const next = await dispatch(
          renameFileGroupFileThunk(groupId, file.id, name, panelFolderId ?? undefined),
        );
        const finalName = next.renamedFileName ?? name;
        toast.success(
          finalName === name ? 'Файл переименован' : `Файл переименован в «${finalName}»`,
        );
      } catch {
        // apiFetch показывает причину
      }
    },
    [dispatch, groupId, panelFolderId, promptDialog],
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
        await dispatch(deleteFileGroupFileThunk(groupId, file.id));
        if (selectedFileId === file.id) setSelectedFileId(null);
        toast.success('Файл удалён');
      } catch {
        // apiFetch показывает причину
      }
    },
    [confirmDialog, dispatch, groupId, selectedFileId],
  );

  const handleDeletePicked = useCallback(
    async (keys: string[]) => {
      if (groupId == null || !detail) return false;
      // Отфильтровываем подпапки и файлы внутри уже выбранных папок (в режиме поиска они видны одновременно),
      // чтобы каскадное удаление родительской папки не роняло следующие запросы в 404.
      const { folderIds: folderIdsToDelete, fileIds: fileIdsToDelete } = prepareTransferIds({
        mode: 'copy',
        keys,
        sameGroup: false,
        targetFolderId: null,
        folders: detail.folders,
        files: detail.files,
      });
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
          latest = await dispatch(deleteFileGroupFolderThunk(groupId, id));
        }
        for (const id of fileIdsToDelete) {
          latest = await dispatch(deleteFileGroupFileThunk(groupId, id));
        }
        if (latest && panelFolderId != null && !latest.folders.some((f) => f.id === panelFolderId)) {
          navigateFolder(latest.folderId ?? null, { replace: true });
        }
        if (
          selectedFileId != null &&
          (fileIdsToDelete.includes(selectedFileId) ||
            (latest != null && !latest.files.some((f) => f.id === selectedFileId)))
        ) {
          setSelectedFileId(null);
        }
        toast.success(`Удалено: ${subject}`);
        return true;
      } catch {
        await load();
        return false;
      }
    },
    [confirmDialog, detail, dispatch, groupId, load, navigateFolder, panelFolderId, selectedFileId],
  );

  const effectiveLoading =
    loading || (groupId != null && detail?.group.id !== groupId && failedGroupId !== groupId);

  return {
    groupId,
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
    selectedFileId,
    setSelectedFileId,
    templateTargetName,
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
  };
}
