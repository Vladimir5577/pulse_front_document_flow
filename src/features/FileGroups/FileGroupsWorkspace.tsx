'use client';

import { ArrowRotateRight, FolderOpen, Plus } from '@gravity-ui/icons';
import { Button, useMediaQuery } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { Resizable } from '@heroui-pro/react/resizable';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import {
  createFileGroupFolderThunk,
  deleteFileGroupFolderThunk,
  deleteFileGroupThunk,
  fetchFileGroupDetail,
  fetchFileGroupFoldersThunk,
  fetchFileGroupsList,
  leaveFileGroupThunk,
  renameFileGroupFolderThunk,
  renameFileGroupThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { store } from '@/redux/store';
import type { FileGroupSummary } from '@/types/features/fileGroups';

import { FileGroupBrowser } from './FileGroupBrowser';
import { FileGroupCreateDialog } from './FileGroupCreateDialog';
import { FileGroupDropDialog } from './FileGroupDropDialog';
import { FileGroupMembersDialog } from './FileGroupMembersDialog';
import { FileGroupSidebar } from './FileGroupSidebar';
import {
  buildNewFolderPromptOptions,
  canDropKeysOnGroup,
  fileIdFromKey,
  filesLabel,
  folderIdFromKey,
  foldersLabel,
} from './fileGroupUtils';
import { useFileGroupCatalog } from './useFileGroupCatalog';

const LG_MEDIA = '(min-width: 1024px)';
const SIDEBAR_PANEL_ID = 'file-groups-spaces';
const CONTENT_PANEL_ID = 'file-groups-content';
const RESIZABLE_AUTO_SAVE_ID = 'file-groups:workspace';

type FileGroupsWorkspaceProps = {
  /** Конкретный каталог из `/file-groups/[id]`. Без него открываются «Мои файлы». */
  initialGroupId?: number;
};

export function FileGroupsWorkspace({ initialGroupId }: FileGroupsWorkspaceProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const isLg = useMediaQuery(LG_MEDIA);

  const { groups, groupsLoaded, groupsLoading, groupsError, detailsById, foldersByGroup } =
    useAppSelector((state) => state.fileGroups);

  const [createOpen, setCreateOpen] = useState(false);
  const [sidebarMembersGroupId, setSidebarMembersGroupId] = useState<number | null>(null);
  const [mobileShowContent, setMobileShowContent] = useState(true);
  const [dropChoice, setDropChoice] = useState<{
    keys: string[];
    targetGroup: FileGroupSummary;
    targetFolderId: number | null;
    subjectLabel: string;
    canMove: boolean;
  } | null>(null);

  const draggingKeysRef = useRef<string[] | null>(null);

  const loadGroups = useCallback(async () => {
    try {
      await dispatch(fetchFileGroupsList());
    } catch {
      // Ошибка сохранена в state.fileGroups.groupsError и показана через apiFetch
    }
  }, [dispatch]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  // Пригласили, пока вкладка была открыта — подтягиваем список общих каталогов при возврате.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadGroups();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadGroups]);

  const personalGroup = useMemo(
    () => groups.find((group) => group.personal) ?? null,
    [groups],
  );

  const activeGroupId = useMemo(() => {
    if (initialGroupId != null) return initialGroupId;
    return personalGroup?.id ?? groups[0]?.id ?? null;
  }, [groups, initialGroupId, personalGroup]);

  const basePath = initialGroupId != null ? `/file-groups/${initialGroupId}` : '/file-groups';

  const catalog = useFileGroupCatalog({
    groupId: activeGroupId,
    basePath,
  });

  const handleSelectGroup = useCallback(
    (group: FileGroupSummary) => {
      if (group.id === activeGroupId) {
        catalog.navigateFolder(null);
        return;
      }
      if (group.personal) {
        router.push('/file-groups');
        return;
      }
      router.push(`/file-groups/${group.id}`);
    },
    [activeGroupId, catalog, router],
  );

  const handleSelectGroupFolder = useCallback(
    (group: FileGroupSummary, folderId: number) => {
      if (group.id === activeGroupId) {
        catalog.navigateFolder(folderId);
        return;
      }
      if (group.personal) {
        router.push(`/file-groups?folder=${folderId}`);
        return;
      }
      router.push(`/file-groups/${group.id}?folder=${folderId}`);
    },
    [activeGroupId, catalog, router],
  );

  const handleCreatedGroup = useCallback(
    (created: FileGroupSummary) => {
      router.push(`/file-groups/${created.id}`);
    },
    [router],
  );

  const handleSidebarRename = useCallback(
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
        if (group.id === activeGroupId) {
          await catalog.handleRenameGroup(title);
        } else {
          await dispatch(renameFileGroupThunk(group.id, title));
          toast.success('Каталог переименован');
        }
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, dispatch, promptDialog],
  );

  const handleSidebarMembers = useCallback(
    async (group: FileGroupSummary) => {
      try {
        await dispatch(fetchFileGroupDetail(group.id));
        setSidebarMembersGroupId(group.id);
      } catch {
        // apiFetch показывает причину
      }
    },
    [dispatch],
  );

  const handleSidebarDelete = useCallback(
    async (group: FileGroupSummary) => {
      if (group.id === activeGroupId) {
        await catalog.handleDeleteGroup();
        return;
      }
      const ok = await confirmDialog({
        title: `Удалить каталог «${group.name}»?`,
        message: 'Вместе с папками и всеми файлами. Отменить это будет нельзя.',
        confirmLabel: 'Удалить каталог',
        danger: true,
      });
      if (!ok) return;
      try {
        await dispatch(deleteFileGroupThunk(group.id));
        toast.success('Каталог удалён');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, confirmDialog, dispatch],
  );

  const handleSidebarLeave = useCallback(
    async (group: FileGroupSummary) => {
      if (group.id === activeGroupId) {
        await catalog.handleLeaveGroup();
        return;
      }
      const ok = await confirmDialog({
        title: `Покинуть каталог «${group.name}»?`,
        message: 'Доступ к файлам каталога пропадет. Вернуться сможет только создатель.',
        confirmLabel: 'Покинуть',
        danger: true,
      });
      if (!ok) return;
      try {
        await dispatch(leaveFileGroupThunk(group.id));
        toast.success('Вы покинули каталог');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, confirmDialog, dispatch],
  );

  const loadKnownFolders = useCallback(
    async (groupId: number) => {
      const fgState = store.getState().fileGroups;
      const existing = fgState.foldersByGroup[groupId] ?? fgState.detailsById[groupId]?.folders;
      if (existing) return existing;
      try {
        return await dispatch(fetchFileGroupFoldersThunk(groupId));
      } catch {
        return null;
      }
    },
    [dispatch],
  );

  const createFolderInInactiveGroup = useCallback(
    async (group: FileGroupSummary, parentId: number | null, redirectToPersonal = false) => {
      const knownFolders = await loadKnownFolders(group.id);
      const value = await promptDialog(buildNewFolderPromptOptions(knownFolders, parentId));
      const name = value?.trim();
      if (!name) return;
      const duplicate = knownFolders?.some(
        (folder) =>
          (folder.parentId ?? null) === (parentId ?? null) &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (duplicate) {
        toast.error('Папка с таким названием уже есть');
        return;
      }
      try {
        await dispatch(createFileGroupFolderThunk(group.id, name, parentId ?? undefined));
        toast.success('Папка создана');
        if (redirectToPersonal) {
          router.push('/file-groups');
        }
      } catch {
        // apiFetch показывает причину
      }
    },
    [dispatch, loadKnownFolders, promptDialog, router],
  );

  const handleCreatePersonalFolder = useCallback(
    async (group: FileGroupSummary) => {
      if (group.id === activeGroupId) {
        await catalog.handleCreateFolder(null);
        return;
      }
      await createFolderInInactiveGroup(group, null, true);
    },
    [activeGroupId, catalog, createFolderInInactiveGroup],
  );

  const handleSidebarCreateFolder = useCallback(
    async (group: FileGroupSummary, parentId: number | null) => {
      if (group.id === activeGroupId) {
        await catalog.handleCreateFolder(parentId);
        return;
      }
      await createFolderInInactiveGroup(group, parentId);
    },
    [activeGroupId, catalog, createFolderInInactiveGroup],
  );

  const handleSidebarRenameFolder = useCallback(
    async (group: FileGroupSummary, folderId: number, currentName: string) => {
      if (group.id === activeGroupId) {
        await catalog.handleRenameFolder(folderId, currentName);
        return;
      }
      const value = await promptDialog({
        title: 'Переименовать папку',
        label: 'Название папки',
        defaultValue: currentName,
        required: true,
        confirmLabel: 'Сохранить',
      });
      const name = value?.trim();
      if (!name || name === currentName) return;
      const fgState = store.getState().fileGroups;
      const cachedFolders =
        fgState.foldersByGroup[group.id] ?? fgState.detailsById[group.id]?.folders;
      const targetFolder = cachedFolders?.find((folder) => folder.id === folderId);
      const parentId = targetFolder?.parentId ?? null;
      const duplicate = cachedFolders?.some(
        (folder) =>
          folder.id !== folderId &&
          (folder.parentId ?? null) === parentId &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (duplicate) {
        toast.error('Папка с таким названием уже есть');
        return;
      }
      try {
        await dispatch(renameFileGroupFolderThunk(group.id, folderId, name));
        toast.success('Папка переименована');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, dispatch, promptDialog],
  );

  const handleSidebarDeleteFolder = useCallback(
    async (group: FileGroupSummary, folderId: number, name: string) => {
      if (group.id === activeGroupId) {
        await catalog.handleDeleteFolder(folderId, name);
        return;
      }
      const ok = await confirmDialog({
        title: `Удалить папку «${name}»?`,
        message: 'Всё, что внутри, тоже удалится.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;
      try {
        await dispatch(deleteFileGroupFolderThunk(group.id, folderId));
        toast.success('Папка удалена');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, confirmDialog, dispatch],
  );

  const handleDropOnSidebarGroup = useCallback(
    (keys: string[], targetGroup: FileGroupSummary, targetFolderId: number | null) => {
      const activeIsOwner = catalog.detail?.group.isOwner ?? false;
      if (!canDropKeysOnGroup(targetGroup, keys, activeGroupId, activeIsOwner)) {
        return;
      }
      if (!activeIsOwner && targetFolderId !== null) {
        void catalog.handleTransfer(
          'copy',
          keys,
          targetGroup.id,
          targetFolderId,
          targetGroup.name,
        );
        return;
      }
      const folderCount = keys.filter((key) => folderIdFromKey(key) != null).length;
      const fileCount = keys.filter((key) => fileIdFromKey(key) != null).length;
      let subjectLabel = 'выбранными элементами';
      if (folderCount + fileCount === 1) {
        if (folderCount === 1) {
          const fid = folderIdFromKey(keys[0]);
          const folderName = catalog.detail?.folders.find((folder) => folder.id === fid)?.name;
          subjectLabel = folderName ? `папкой «${folderName}»` : 'папкой';
        } else {
          const did = fileIdFromKey(keys[0]);
          const fileName = catalog.detail?.files.find((file) => file.id === did)?.name;
          subjectLabel = fileName ? `файлом «${fileName}»` : 'файлом';
        }
      } else {
        const parts: string[] = [];
        if (folderCount > 0) parts.push(foldersLabel(folderCount));
        if (fileCount > 0) parts.push(filesLabel(fileCount));
        if (parts.length > 0) subjectLabel = parts.join(' и ');
      }
      setDropChoice({
        keys,
        targetGroup,
        targetFolderId,
        subjectLabel,
        canMove: activeIsOwner,
      });
    },
    [activeGroupId, catalog],
  );

  const activeFolders = useMemo(
    () =>
      catalog.detail?.folders ??
      (activeGroupId != null ? foldersByGroup[activeGroupId] : undefined) ??
      null,
    [activeGroupId, catalog.detail?.folders, foldersByGroup],
  );

  const sidebarMembersDetail =
    sidebarMembersGroupId != null ? (detailsById[sidebarMembersGroupId] ?? null) : null;

  useEffect(() => {
    if (sidebarMembersGroupId != null && !detailsById[sidebarMembersGroupId]) {
      setSidebarMembersGroupId(null);
    }
  }, [detailsById, sidebarMembersGroupId]);

  useEffect(() => {
    setSidebarMembersGroupId(null);
  }, [initialGroupId]);

  const isInitialGroupsLoading = !groupsLoaded && (groupsLoading || groupsError === null);

  if (!isInitialGroupsLoading && !groupsLoaded && groupsError && groups.length === 0 && initialGroupId == null) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden p-2 pb-3 md:p-4 lg:p-5">
        <div className="border-separator/60 bg-surface flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border shadow-lg shadow-black/5">
          <EmptyState className="py-12">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FolderOpen className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Не удалось загрузить каталоги</EmptyState.Title>
              <EmptyState.Description className="max-w-sm text-pretty">
                Проверьте соединение и попробуйте ещё раз.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button size="sm" variant="primary" onPress={() => void loadGroups()}>
                <ArrowRotateRight className="size-4" />
                Повторить
              </Button>
            </EmptyState.Content>
          </EmptyState>
        </div>
      </div>
    );
  }

  if (groupsLoaded && !groupsLoading && groups.length === 0 && initialGroupId == null) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden p-2 pb-3 md:p-4 lg:p-5">
        <div className="border-separator/60 bg-surface flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border shadow-lg shadow-black/5">
          <EmptyState className="py-12">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FolderOpen className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Каталогов пока нет</EmptyState.Title>
              <EmptyState.Description className="max-w-sm text-pretty">
                Создайте общий каталог, загрузите файлы и пригласите коллег.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button size="sm" variant="primary" onPress={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                Создать каталог
              </Button>
            </EmptyState.Content>
          </EmptyState>
        </div>

        <FileGroupCreateDialog
          isOpen={createOpen}
          onCreated={handleCreatedGroup}
          onOpenChange={setCreateOpen}
        />
      </div>
    );
  }

  const sidebar = (
    <FileGroupSidebar
      activeFolders={activeFolders}
      activeGroupId={activeGroupId}
      activeIsOwner={catalog.detail?.group.isOwner ?? false}
      draggingKeysRef={draggingKeysRef}
      groups={groups}
      groupsError={!groupsLoaded && Boolean(groupsError)}
      groupsLoading={isInitialGroupsLoading}
      isLg={isLg}
      isModalOpen={createOpen || sidebarMembersDetail !== null || dropChoice !== null}
      isMoving={catalog.transferring !== null}
      movingFolderIds={
        catalog.transferring?.mode === 'move' ? catalog.transferring.folderIds : []
      }
      panelFolderId={catalog.panelFolderId}
      onCreateGroup={() => setCreateOpen(true)}
      onRetryGroups={() => void loadGroups()}
      onCreateGroupFolder={(group, parentId) => void handleSidebarCreateFolder(group, parentId)}
      onCreatePersonalFolder={(group) => void handleCreatePersonalFolder(group)}
      onDeleteGroup={(group) => void handleSidebarDelete(group)}
      onDeleteGroupFolder={(group, folderId, name) =>
        void handleSidebarDeleteFolder(group, folderId, name)
      }
      onDropOnGroup={handleDropOnSidebarGroup}
      onLeaveGroup={(group) => void handleSidebarLeave(group)}
      onMembersGroup={(group) => void handleSidebarMembers(group)}
      onMobileShowContent={() => setMobileShowContent(true)}
      onMove={(keys, targetId) => void catalog.handleMove(keys, targetId)}
      onRenameGroup={(group) => void handleSidebarRename(group)}
      onRenameGroupFolder={(group, folderId, name) =>
        void handleSidebarRenameFolder(group, folderId, name)
      }
      onSelectFolder={(folderId) => catalog.navigateFolder(folderId)}
      onSelectGroup={handleSelectGroup}
      onSelectGroupFolder={handleSelectGroupFolder}
    />
  );

  const browser = (
    <FileGroupBrowser
      catalog={catalog}
      draggingKeysRef={draggingKeysRef}
      groups={groups}
      groupsLoading={isInitialGroupsLoading}
      isLg={isLg}
      onBackToSidebar={() => setMobileShowContent(false)}
      onFallbackToPersonal={() => router.push('/file-groups')}
    />
  );

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden p-2 pb-3 md:p-4 lg:p-5">
      <div className="border-separator/60 bg-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-lg shadow-black/5">
        {isLg ? (
          <Resizable
            autoSaveId={RESIZABLE_AUTO_SAVE_ID}
            className="min-h-0 flex-1"
            orientation="horizontal"
          >
            <Resizable.Panel
              id={SIDEBAR_PANEL_ID}
              className="flex min-h-0 min-w-0 flex-col"
              defaultSize={24}
              maxSize={40}
              minSize={18}
            >
              {sidebar}
            </Resizable.Panel>
            <Resizable.Handle
              aria-label="Изменить ширину панели разделов"
              type="line"
              withIndicator
            />
            <Resizable.Panel
              id={CONTENT_PANEL_ID}
              className="flex min-h-0 min-w-0 flex-col"
              defaultSize={76}
              minSize={50}
            >
              {browser}
            </Resizable.Panel>
          </Resizable>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {mobileShowContent ? browser : sidebar}
          </div>
        )}
      </div>

      <FileGroupCreateDialog
        isOpen={createOpen}
        onCreated={handleCreatedGroup}
        onOpenChange={setCreateOpen}
      />

      {sidebarMembersDetail ? (
        <FileGroupMembersDialog
          detail={sidebarMembersDetail}
          groupId={sidebarMembersDetail.group.id}
          isOpen
          onOpenChange={(open) => {
            if (!open) setSidebarMembersGroupId(null);
          }}
        />
      ) : null}

      <FileGroupDropDialog
        canMove={dropChoice?.canMove ?? false}
        initialFolderId={dropChoice?.targetFolderId ?? null}
        isOpen={dropChoice !== null}
        subjectLabel={dropChoice?.subjectLabel ?? 'выбранными элементами'}
        targetGroup={dropChoice?.targetGroup ?? null}
        onConfirm={(mode, targetFolderId) => {
          if (!dropChoice) return;
          const { keys, targetGroup } = dropChoice;
          setDropChoice(null);
          void catalog.handleTransfer(
            mode,
            keys,
            targetGroup.id,
            targetFolderId,
            targetGroup.name,
          );
        }}
        onOpenChange={(open) => {
          if (!open) setDropChoice(null);
        }}
      />
    </div>
  );
}
