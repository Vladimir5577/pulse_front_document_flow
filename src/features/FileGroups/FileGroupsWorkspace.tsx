'use client';

import { FolderOpen, Plus } from '@gravity-ui/icons';
import { Button, useMediaQuery } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { Resizable } from '@heroui-pro/react/resizable';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';

import {
  createFileGroupFolder,
  deleteFileGroup,
  deleteFileGroupFolder,
  fetchFileGroup,
  fetchFileGroups,
  leaveFileGroup,
  renameFileGroup,
  renameFileGroupFolder,
  type FileGroupDetail,
  type FileGroupSummary,
} from './api';
import { FileGroupBrowser } from './FileGroupBrowser';
import {
  getCachedFileGroupFolders,
  getCachedFileGroups,
  removeCachedFileGroup,
  setCachedFileGroupDetail,
  setCachedFileGroups,
  updateCachedFileGroupSummary,
} from './fileGroupCache';
import { FileGroupCreateDialog } from './FileGroupCreateDialog';
import { FileGroupDropDialog } from './FileGroupDropDialog';
import { FileGroupMembersDialog } from './FileGroupMembersDialog';
import { FileGroupSidebar } from './FileGroupSidebar';
import {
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
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const isLg = useMediaQuery(LG_MEDIA);

  const [groups, setGroups] = useState<FileGroupSummary[]>(() => getCachedFileGroups() ?? []);
  const [groupsLoading, setGroupsLoading] = useState(() => getCachedFileGroups() === null);
  const [createOpen, setCreateOpen] = useState(false);
  const [sidebarMembersDetail, setSidebarMembersDetail] = useState<FileGroupDetail | null>(null);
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
      const next = await fetchFileGroups();
      setCachedFileGroups(next);
      setGroups(next);
    } finally {
      setGroupsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  // Пригласили, пока вкладка была открыта — подтягиваем список общих каталогов при возврате.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadGroups();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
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

  const handleGroupRemoved = useCallback((removedId: number) => {
    setGroups((current) => {
      const next = current.filter((item) => item.id !== removedId);
      setCachedFileGroups(next);
      return next;
    });
  }, []);

  const handleGroupDetailSynced = useCallback((detail: FileGroupDetail) => {
    setGroups((current) => {
      const exists = current.some((item) => item.id === detail.group.id);
      if (!exists) return current;
      const next = current.map((item) =>
        item.id === detail.group.id
          ? {
            ...item,
            name: detail.group.name,
            memberCount: detail.members.length,
            folderCount: detail.folders.length,
          }
          : item,
      );
      setCachedFileGroups(next);
      return next;
    });
  }, []);

  const catalog = useFileGroupCatalog({
    groupId: activeGroupId,
    basePath,
    onGroupRemoved: handleGroupRemoved,
    onGroupDetailSynced: handleGroupDetailSynced,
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
      setGroups((current) => {
        const next = [...current, created];
        setCachedFileGroups(next);
        return next;
      });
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
          await renameFileGroup(group.id, title);
          toast.success('Каталог переименован');
        }
        updateCachedFileGroupSummary(group.id, (item) => ({ ...item, name: title }));
        setGroups((current) =>
          current.map((item) => (item.id === group.id ? { ...item, name: title } : item)),
        );
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, promptDialog],
  );

  const handleSidebarMembers = useCallback(async (group: FileGroupSummary) => {
    try {
      const detail = await fetchFileGroup(group.id);
      setCachedFileGroupDetail(detail);
      setSidebarMembersDetail(detail);
    } catch {
      // apiFetch показывает причину
    }
  }, []);

  const handleSidebarMembersChanged = useCallback(
    (next: FileGroupDetail) => {
      setSidebarMembersDetail(next);
      setCachedFileGroupDetail(next);
      if (next.group.id === activeGroupId) {
        catalog.apply(next);
      } else {
        handleGroupDetailSynced(next);
      }
    },
    [activeGroupId, catalog, handleGroupDetailSynced],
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
        await deleteFileGroup(group.id);
        removeCachedFileGroup(group.id);
        handleGroupRemoved(group.id);
        toast.success('Каталог удалён');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, confirmDialog, handleGroupRemoved],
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
        await leaveFileGroup(group.id);
        removeCachedFileGroup(group.id);
        handleGroupRemoved(group.id);
        toast.success('Вы покинули каталог');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, confirmDialog, handleGroupRemoved],
  );

  const handleCreatePersonalFolder = useCallback(
    async (group: FileGroupSummary) => {
      if (group.id === activeGroupId) {
        await catalog.handleCreateFolder(null);
        return;
      }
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
        const next = await createFileGroupFolder(group.id, name);
        setCachedFileGroupDetail(next);
        handleGroupDetailSynced(next);
        toast.success('Папка создана');
        router.push('/file-groups');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, handleGroupDetailSynced, promptDialog, router],
  );

  const handleSidebarCreateFolder = useCallback(
    async (group: FileGroupSummary, parentId: number | null) => {
      if (group.id === activeGroupId) {
        await catalog.handleCreateFolder(parentId);
        return;
      }
      const value = await promptDialog({
        title: 'Новая папка',
        label: 'Название папки',
        placeholder: 'Например, «Договоры»',
        required: true,
        confirmLabel: 'Создать',
      });
      const name = value?.trim();
      if (!name) return;
      const cachedFolders = getCachedFileGroupFolders(group.id);
      const duplicate = cachedFolders?.some(
        (folder) =>
          (folder.parentId ?? null) === (parentId ?? null) &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (duplicate) {
        toast.error('Папка с таким названием уже есть');
        return;
      }
      try {
        const next = await createFileGroupFolder(group.id, name, parentId ?? undefined);
        setCachedFileGroupDetail(next);
        handleGroupDetailSynced(next);
        toast.success('Папка создана');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, handleGroupDetailSynced, promptDialog],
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
      const cachedFolders = getCachedFileGroupFolders(group.id);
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
        const next = await renameFileGroupFolder(group.id, folderId, name);
        setCachedFileGroupDetail(next);
        handleGroupDetailSynced(next);
        toast.success('Папка переименована');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, handleGroupDetailSynced, promptDialog],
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
        const next = await deleteFileGroupFolder(group.id, folderId);
        setCachedFileGroupDetail(next);
        handleGroupDetailSynced(next);
        toast.success('Папка удалена');
      } catch {
        // apiFetch показывает причину
      }
    },
    [activeGroupId, catalog, confirmDialog, handleGroupDetailSynced],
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
      (activeGroupId != null ? getCachedFileGroupFolders(activeGroupId) : null) ??
      null,
    [activeGroupId, catalog.detail?.folders],
  );

  if (!groupsLoading && groups.length === 0 && initialGroupId == null) {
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
      groupsLoading={groupsLoading}
      isLg={isLg}
      isModalOpen={createOpen || sidebarMembersDetail !== null || dropChoice !== null}
      isMoving={catalog.transferring !== null}
      movingFolderIds={
        catalog.transferring?.mode === 'move' ? catalog.transferring.folderIds : []
      }
      panelFolderId={catalog.panelFolderId}
      onCreateGroup={() => setCreateOpen(true)}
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
      groupsLoading={groupsLoading}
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
          onChanged={handleSidebarMembersChanged}
          onOpenChange={(open) => {
            if (!open) setSidebarMembersDetail(null);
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
