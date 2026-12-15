'use client';

import {
  ChevronRight,
  EllipsisVertical,
  Folder,
  FolderOpen,
  Lock,
  Plus,
} from '@gravity-ui/icons';
import { Button, SearchField, Skeleton, Spinner } from '@heroui/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type MutableRefObject,
} from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import {
  ContextMenu,
  type ContextMenuAction,
  type ContextMenuAnchorRect,
} from '@/components/ContextMenu';
import { cn } from '@/lib/utils';
import {
  expandFolders,
  expandGroup,
  toggleExpandedFolder,
  toggleExpandedGroup,
} from '@/redux/fileGroups/fileGroupsSlice';
import { fetchFileGroupFoldersThunk } from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { FileGroupFolderItem, FileGroupSummary } from '@/types/features/fileGroups';

import {
  buildSidebarFolderContextMenuActions,
  buildSidebarGroupContextMenuActions,
  readAnchorRect,
} from './buildFileGroupContextMenu';
import {
  FILE_CARD_DRAG,
  buildFolderTree,
  canDropKeysOnFolder,
  canDropKeysOnGroup,
  collectAncestorFolderIds,
  eligibleTransferGroups,
  folderIdFromKey,
  folderKey,
  membersLabel,
  readDraggedKeys,
  writeDraggedKeys,
  type FileGroupTreeNode,
} from './fileGroupUtils';

type SidebarContextTarget =
  | { kind: 'group'; group: FileGroupSummary; showChevron: boolean; fromButton?: boolean }
  | {
      kind: 'folder';
      group: FileGroupSummary;
      folderId: number;
      name: string;
      hasChildren: boolean;
    }
  | { kind: 'sidebar' };

type SidebarContextMenuState = {
  target: SidebarContextTarget;
  position?: { x: number; y: number } | null;
  anchorRect?: ContextMenuAnchorRect | null;
};

type FileGroupSidebarProps = {
  groups: readonly FileGroupSummary[];
  groupsLoading: boolean;
  groupsError?: boolean;
  activeGroupId: number | null;
  activeFolders: readonly FileGroupFolderItem[] | null;
  activeIsOwner: boolean;
  panelFolderId: number | null;
  isLg: boolean;
  isModalOpen?: boolean;
  movingFolderIds: readonly number[];
  isMoving: boolean;
  draggingKeysRef: MutableRefObject<string[] | null>;
  onSelectGroup: (group: FileGroupSummary) => void;
  onSelectGroupFolder: (group: FileGroupSummary, folderId: number) => void;
  onSelectFolder: (folderId: number | null) => void;
  onMove: (keys: string[], targetFolderId: number | null) => void;
  onDropOnGroup: (
    keys: string[],
    targetGroup: FileGroupSummary,
    targetFolderId: number | null,
  ) => void;
  onCreateGroup: () => void;
  onCreateGroupFolder: (group: FileGroupSummary, parentId: number | null) => void;
  onCreatePersonalFolder: (group: FileGroupSummary) => void;
  onRenameGroup: (group: FileGroupSummary) => void;
  onRenameGroupFolder: (group: FileGroupSummary, folderId: number, currentName: string) => void;
  onMembersGroup: (group: FileGroupSummary) => void;
  onDeleteGroup: (group: FileGroupSummary) => void;
  onDeleteGroupFolder: (group: FileGroupSummary, folderId: number, name: string) => void;
  onLeaveGroup: (group: FileGroupSummary) => void;
  onMobileShowContent: () => void;
  onRetryGroups?: () => void;
};

export function FileGroupSidebar({
  groups,
  groupsLoading,
  groupsError = false,
  activeGroupId,
  activeFolders,
  activeIsOwner,
  panelFolderId,
  isLg,
  isModalOpen = false,
  movingFolderIds,
  isMoving,
  draggingKeysRef,
  onSelectGroup,
  onSelectGroupFolder,
  onSelectFolder,
  onMove,
  onDropOnGroup,
  onCreateGroup,
  onCreateGroupFolder,
  onCreatePersonalFolder,
  onRenameGroup,
  onRenameGroupFolder,
  onMembersGroup,
  onDeleteGroup,
  onDeleteGroupFolder,
  onLeaveGroup,
  onMobileShowContent,
  onRetryGroups,
}: FileGroupSidebarProps) {
  const dispatch = useAppDispatch();
  const {
    expandedGroupIds: expandedGroupIdsList,
    expandedFolderIds: expandedFolderIdsList,
    foldersByGroup,
    detailsById,
    foldersLoadingByGroup,
    foldersErrorByGroup,
  } = useAppSelector((state) => state.fileGroups);

  const expandedGroupIds = useMemo(
    () => new Set(expandedGroupIdsList),
    [expandedGroupIdsList],
  );
  const expandedFolderIds = useMemo(
    () => new Set(expandedFolderIdsList),
    [expandedFolderIdsList],
  );

  const [groupQuery, setGroupQuery] = useState('');
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<SidebarContextMenuState | null>(null);

  const lastAutoExpandedRef = useRef<string | null>(null);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  useEffect(() => {
    if (isModalOpen) setContextMenu(null);
  }, [isModalOpen]);

  useEffect(() => {
    const onGlobalDragEnd = () => setDropTargetKey(null);
    window.addEventListener('dragend', onGlobalDragEnd);
    return () => {
      window.removeEventListener('dragend', onGlobalDragEnd);
    };
  }, []);

  // Автоматически раскрываем активный каталог при переключении.
  useEffect(() => {
    if (activeGroupId == null) return;
    dispatch(expandGroup(activeGroupId));
  }, [activeGroupId, dispatch]);

  // Автоматически раскрываем каталог и всех предков текущей открытой папки.
  useEffect(() => {
    if (activeGroupId == null || panelFolderId == null || !activeFolders) {
      lastAutoExpandedRef.current = null;
      return;
    }
    if (!activeFolders.some((folder) => folder.id === panelFolderId)) return;

    const ancestorIds = collectAncestorFolderIds(activeFolders, panelFolderId);
    const key = `${activeGroupId}:${panelFolderId}:${ancestorIds.join(',')}`;
    if (lastAutoExpandedRef.current === key) return;
    lastAutoExpandedRef.current = key;

    dispatch(expandGroup(activeGroupId));
    if (ancestorIds.length > 0) {
      dispatch(expandFolders(ancestorIds));
    }
  }, [activeFolders, activeGroupId, dispatch, panelFolderId]);

  const ensureGroupFoldersLoaded = useCallback(
    (groupId: number, force = false) => {
      if (groupId === activeGroupId) return;
      void dispatch(fetchFileGroupFoldersThunk(groupId, { force })).catch(() => undefined);
    },
    [activeGroupId, dispatch],
  );

  // Догружаем папки для всех раскрытых неактивных каталогов (упавшие не крутим в бесконечном цикле).
  useEffect(() => {
    const groupIdSet = new Set(groups.map((group) => group.id));
    for (const groupId of expandedGroupIdsList) {
      if (groupId === activeGroupId) continue;
      if (!groupIdSet.has(groupId)) continue;
      if (foldersByGroup[groupId] !== undefined || detailsById[groupId] !== undefined) continue;
      if (foldersLoadingByGroup[groupId] || foldersErrorByGroup[groupId]) continue;
      ensureGroupFoldersLoaded(groupId);
    }
  }, [
    activeGroupId,
    detailsById,
    ensureGroupFoldersLoaded,
    expandedGroupIdsList,
    foldersByGroup,
    foldersErrorByGroup,
    foldersLoadingByGroup,
    groups,
  ]);

  const toggleGroupExpanded = useCallback(
    (groupId: number) => {
      const willExpand = !expandedGroupIds.has(groupId);
      dispatch(toggleExpandedGroup(groupId));
      if (willExpand) {
        ensureGroupFoldersLoaded(groupId, Boolean(foldersErrorByGroup[groupId]));
      }
    },
    [dispatch, ensureGroupFoldersLoaded, expandedGroupIds, foldersErrorByGroup],
  );

  const toggleFolderExpanded = useCallback(
    (folderId: number) => {
      dispatch(toggleExpandedFolder(folderId));
    },
    [dispatch],
  );

  const expandGroupAndFolder = useCallback(
    (groupId: number, folderId: number | null) => {
      dispatch(expandGroup(groupId));
      ensureGroupFoldersLoaded(groupId, Boolean(foldersErrorByGroup[groupId]));
      if (folderId != null) {
        dispatch(expandFolders([folderId]));
      }
    },
    [dispatch, ensureGroupFoldersLoaded, foldersErrorByGroup],
  );

  const handleGroupContextMenu = useCallback(
    (group: FileGroupSummary, showChevron: boolean, event: MouseEvent<HTMLElement>) => {
      if (isModalOpen) return;
      event.preventDefault();
      event.stopPropagation();
      setContextMenu({
        target: { kind: 'group', group, showChevron },
        position: { x: event.clientX, y: event.clientY },
      });
    },
    [isModalOpen],
  );

  const handleGroupMenuPress = useCallback(
    (group: FileGroupSummary, showChevron: boolean, targetEl: Element) => {
      if (isModalOpen) return;
      const anchorRect = readAnchorRect(targetEl);
      setContextMenu((prev) =>
        prev?.target.kind === 'group' &&
        prev.target.group.id === group.id &&
        prev.target.fromButton
          ? null
          : { target: { kind: 'group', group, showChevron, fromButton: true }, anchorRect },
      );
    },
    [isModalOpen],
  );

  const handleSidebarFolderContextMenu = useCallback(
    (
      group: FileGroupSummary,
      folderId: number,
      name: string,
      hasChildren: boolean,
      event: MouseEvent<HTMLElement>,
    ) => {
      if (isModalOpen) return;
      event.preventDefault();
      event.stopPropagation();
      setContextMenu({
        target: { kind: 'folder', group, folderId, name, hasChildren },
        position: { x: event.clientX, y: event.clientY },
      });
    },
    [isModalOpen],
  );

  const handleSidebarEmptyContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (isModalOpen) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }
      event.preventDefault();
      setContextMenu({
        target: { kind: 'sidebar' },
        position: { x: event.clientX, y: event.clientY },
      });
    },
    [isModalOpen],
  );

  const contextMenuModel = useMemo<{
    title?: string;
    actions: ContextMenuAction[];
    targetKey: string | null;
  } | null>(() => {
    if (!contextMenu) return null;
    const { target } = contextMenu;

    if (target.kind === 'group') {
      const group = groups.find((item) => item.id === target.group.id) ?? target.group;
      const isActive = group.id === activeGroupId;
      return {
        title: target.fromButton ? undefined : group.name,
        targetKey: `g:${group.id}`,
        actions: buildSidebarGroupContextMenuActions({
          group,
          includeNavigation: !target.fromButton,
          showChevron: target.showChevron,
          isExpanded: expandedGroupIds.has(group.id),
          onOpen: () => {
            if (isActive) onSelectFolder(null);
            else onSelectGroup(group);
            onMobileShowContent();
          },
          onToggleExpand: () => toggleGroupExpanded(group.id),
          onCreateFolder: () => {
            expandGroupAndFolder(group.id, null);
            onCreateGroupFolder(group, null);
          },
          onRename: () => onRenameGroup(group),
          onMembers: () => onMembersGroup(group),
          onDelete: () => onDeleteGroup(group),
          onLeave: () => onLeaveGroup(group),
        }),
      };
    }

    if (target.kind === 'folder') {
      const group = groups.find((item) => item.id === target.group.id) ?? target.group;
      const isActive = group.id === activeGroupId;
      return {
        title: target.name,
        targetKey: `f:${group.id}:${target.folderId}`,
        actions: buildSidebarFolderContextMenuActions({
          group,
          folderId: target.folderId,
          hasChildren: target.hasChildren,
          isExpanded: expandedFolderIds.has(target.folderId),
          onOpen: () => {
            if (isActive) onSelectFolder(target.folderId);
            else onSelectGroupFolder(group, target.folderId);
            onMobileShowContent();
          },
          onToggleExpand: () => toggleFolderExpanded(target.folderId),
          onCreateSubfolder: () => {
            expandGroupAndFolder(group.id, target.folderId);
            onCreateGroupFolder(group, target.folderId);
          },
          onRename: () => onRenameGroupFolder(group, target.folderId, target.name),
          onDelete: () => onDeleteGroupFolder(group, target.folderId, target.name),
        }),
      };
    }

    return {
      title: 'Разделы файлов',
      targetKey: null,
      actions: [
        {
          id: 'create-group',
          label: 'Создать общий каталог',
          icon: Plus,
          section: 'primary',
          onSelect: onCreateGroup,
        },
      ],
    };
  }, [
    activeGroupId,
    contextMenu,
    expandGroupAndFolder,
    expandedFolderIds,
    expandedGroupIds,
    groups,
    onCreateGroup,
    onCreateGroupFolder,
    onDeleteGroup,
    onDeleteGroupFolder,
    onLeaveGroup,
    onMembersGroup,
    onMobileShowContent,
    onRenameGroup,
    onRenameGroupFolder,
    onSelectFolder,
    onSelectGroup,
    onSelectGroupFolder,
    toggleFolderExpanded,
    toggleGroupExpanded,
  ]);

  const personalGroup = useMemo(() => groups.find((group) => group.personal) ?? null, [groups]);
  const sharedGroupsAll = useMemo(() => groups.filter((group) => !group.personal), [groups]);

  const filteredShared = useMemo(() => {
    const q = groupQuery.trim().toLowerCase();
    if (!q) return sharedGroupsAll;
    return sharedGroupsAll.filter((group) => group.name.toLowerCase().includes(q));
  }, [groupQuery, sharedGroupsAll]);

  const ownedShared = useMemo(
    () => filteredShared.filter((group) => group.isOwner),
    [filteredShared],
  );
  const invitedShared = useMemo(
    () => filteredShared.filter((group) => !group.isOwner),
    [filteredShared],
  );

  const canCopyFolders = useMemo(
    () => eligibleTransferGroups(groups).some((group) => group.id !== activeGroupId),
    [activeGroupId, groups],
  );

  const canDrop = useCallback(
    (group: FileGroupSummary, folderId: number | null, keys: readonly string[]) =>
      folderId === null
        ? canDropKeysOnGroup(group, activeGroupId, activeIsOwner)
        : canDropKeysOnFolder(
          group,
          folderId,
          keys,
          activeGroupId,
          activeIsOwner,
          activeFolders ?? [],
        ),
    [activeFolders, activeGroupId, activeIsOwner],
  );

  const dropTargetHandlers = (group: FileGroupSummary, folderId: number | null) => {
    const targetKey = folderId === null ? `g:${group.id}` : `f:${group.id}:${folderId}`;
    const stopNested = folderId !== null;
    return {
      onDragEnter: (event: DragEvent<HTMLElement>) => {
        if (isMoving || !event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
        if (!canDrop(group, folderId, draggingKeysRef.current ?? [])) return;
        event.preventDefault();
        if (stopNested) event.stopPropagation();
        setDropTargetKey(targetKey);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (isMoving || !event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
        if (!canDrop(group, folderId, draggingKeysRef.current ?? [])) return;
        event.preventDefault();
        if (stopNested) event.stopPropagation();
        event.dataTransfer.dropEffect =
          group.id === activeGroupId || activeIsOwner ? 'move' : 'copy';
        setDropTargetKey(targetKey);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setDropTargetKey((current) => (current === targetKey ? null : current));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (isMoving || !event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
        setDropTargetKey(null);
        const resolved = readDraggedKeys(event.dataTransfer, draggingKeysRef.current);
        draggingKeysRef.current = null;
        if (resolved.length === 0 || !canDrop(group, folderId, resolved)) return;
        event.preventDefault();
        if (stopNested) event.stopPropagation();
        if (group.id === activeGroupId) onMove(resolved, folderId);
        else onDropOnGroup(resolved, group, folderId);
      },
    };
  };

  const handleFolderDragStart = useCallback(
    (folderId: number, event: DragEvent<HTMLElement>) => {
      const key = folderKey(folderId);
      draggingKeysRef.current = [key];
      writeDraggedKeys(event.dataTransfer, [key], activeIsOwner ? 'copyMove' : 'copy');
    },
    [activeIsOwner, draggingKeysRef],
  );

  const handleFolderDragEnd = useCallback(() => {
    setDropTargetKey(null);
    requestAnimationFrame(() => {
      draggingKeysRef.current = null;
    });
  }, [draggingKeysRef]);

  const renderFolderNodes = (
    group: FileGroupSummary,
    nodes: readonly FileGroupTreeNode[],
    depth: number,
  ) => {
    const isActiveGroup = group.id === activeGroupId;
    const canDragFolder = isActiveGroup && !isMoving && (activeIsOwner || canCopyFolders);

    return (
      <ul className="flex flex-col gap-0.5">
        {nodes.map((node) => {
          const nodeFolderId = folderIdFromKey(node.id);
          if (typeof nodeFolderId !== 'number') return null;
          const children = node.children ?? [];
          const hasChildren = children.length > 0;
          const isExpanded = expandedFolderIds.has(nodeFolderId);
          const isSelected = isActiveGroup && panelFolderId === nodeFolderId;
          const isDimmed = isActiveGroup && movingFolderIds.includes(nodeFolderId);
          const isDropTarget = dropTargetKey === `f:${group.id}:${nodeFolderId}`;
          const isContextActive =
            contextMenuModel?.targetKey === `f:${group.id}:${nodeFolderId}`;

          return (
            <li key={node.id} className="min-w-0">
              <div
                className={cn(
                  'flex min-w-0 items-center gap-1 rounded-lg py-1 pr-2 text-sm transition-colors',
                  isSelected
                    ? 'bg-accent/12 text-foreground'
                    : 'hover:bg-surface-secondary text-foreground/90',
                  isContextActive && 'bg-accent/10 ring-accent/50 ring-1',
                  isDropTarget && 'bg-accent/15 ring-accent ring-2',
                  isDimmed && 'pointer-events-none opacity-40',
                )}
                draggable={canDragFolder}
                style={{ paddingLeft: `${0.25 + depth * 0.875}rem` }}
                onContextMenu={(event) =>
                  handleSidebarFolderContextMenu(group, nodeFolderId, node.name, hasChildren, event)
                }
                onDragEnd={canDragFolder ? handleFolderDragEnd : undefined}
                onDragStart={
                  canDragFolder ? (event) => handleFolderDragStart(nodeFolderId, event) : undefined
                }
                {...dropTargetHandlers(group, nodeFolderId)}
              >
                {hasChildren ? (
                  <button
                    aria-expanded={isExpanded}
                    aria-label={
                      isExpanded
                        ? `Свернуть папку «${node.name}»`
                        : `Раскрыть папку «${node.name}»`
                    }
                    className="text-muted hover:text-foreground grid size-5 shrink-0 place-items-center rounded transition-colors"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleFolderExpanded(nodeFolderId);
                    }}
                  >
                    <ChevronRight
                      className={cn('size-3.5 transition-transform', isExpanded && 'rotate-90')}
                    />
                  </button>
                ) : (
                  <span aria-hidden className="size-5 shrink-0" />
                )}
                <button
                  aria-current={isSelected ? 'location' : undefined}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  title={node.name}
                  type="button"
                  onClick={() => {
                    if (isActiveGroup) onSelectFolder(nodeFolderId);
                    else onSelectGroupFolder(group, nodeFolderId);
                    onMobileShowContent();
                  }}
                >
                  {isExpanded ? (
                    <FolderOpen className="text-accent size-4 shrink-0" />
                  ) : (
                    <Folder className="text-accent size-4 shrink-0" />
                  )}
                  <span
                    className={cn(
                      'min-w-0 truncate text-sm leading-5',
                      isSelected ? 'text-foreground font-semibold' : 'text-foreground/90 font-medium',
                    )}
                  >
                    {node.name}
                  </span>
                </button>
              </div>
              {hasChildren && isExpanded ? renderFolderNodes(group, children, depth + 1) : null}
            </li>
          );
        })}
      </ul>
    );
  };

  const renderFolderTree = (group: FileGroupSummary) => {
    if (!expandedGroupIds.has(group.id)) return null;

    const isActive = group.id === activeGroupId;
    const isLoadingFolders = !isActive && Boolean(foldersLoadingByGroup[group.id]);
    const folders = isActive
      ? (activeFolders ?? undefined)
      : (foldersByGroup[group.id] ?? detailsById[group.id]?.folders ?? undefined);

    if (!folders) {
      if (isLoadingFolders) {
        return (
          <div className="text-muted flex items-center gap-1.5 py-1.5 pl-8 text-xs">
            <Spinner color="accent" size="sm" />
            <span>Загрузка папок…</span>
          </div>
        );
      }
      if (!isActive && foldersErrorByGroup[group.id]) {
        return (
          <div className="flex items-center gap-2 py-1 pl-8 text-xs">
            <span className="text-danger">Не удалось загрузить</span>
            <button
              className="text-accent hover:underline"
              type="button"
              onClick={() =>
                void dispatch(fetchFileGroupFoldersThunk(group.id, { force: true })).catch(
                  () => undefined,
                )
              }
            >
              Повторить
            </button>
          </div>
        );
      }
      return null;
    }

    const treeNodes = buildFolderTree(folders);
    if (treeNodes.length === 0) {
      if (isActive) return null;
      return <p className="text-muted/80 py-1 pl-8 text-[11px]">Папок нет</p>;
    }

    return <div className="mt-1 pl-3">{renderFolderNodes(group, treeNodes, 0)}</div>;
  };

  const renderCatalogRow = (group: FileGroupSummary) => {
    const isActive = group.id === activeGroupId;
    const isRootSelected = isActive && panelFolderId === null;
    const isExpanded = expandedGroupIds.has(group.id);
    const isLoadingFolders = !isActive && Boolean(foldersLoadingByGroup[group.id]);
    const isDropTarget = dropTargetKey === `g:${group.id}`;
    const isContextActive = contextMenuModel?.targetKey === `g:${group.id}`;
    const folders = isActive
      ? (activeFolders ?? undefined)
      : (foldersByGroup[group.id] ?? detailsById[group.id]?.folders ?? undefined);
    const knownFolderCount = folders?.length ?? group.folderCount;
    const showChevron = knownFolderCount === undefined || knownFolderCount > 0;
    const subtitle = group.personal
      ? null
      : group.isOwner
        ? membersLabel(group.memberCount)
        : group.owner?.fullName?.trim()
          ? `Владелец: ${group.owner.fullName.trim()}`
          : null;

    return (
      <div key={group.id} className="min-w-0">
        <div
          className={cn(
            'group relative flex min-w-0 items-center gap-1 rounded-xl px-1.5 py-2 transition-colors',
            isRootSelected
              ? 'bg-accent/12 text-foreground'
              : isActive
                ? 'bg-surface text-foreground ring-1 ring-separator/60'
                : 'hover:bg-surface-secondary text-foreground/90',
            isContextActive && 'bg-accent/10 ring-accent/50 ring-1',
            isDropTarget && 'bg-accent/15 ring-accent ring-2',
          )}
          onContextMenu={(event) => handleGroupContextMenu(group, showChevron, event)}
          {...dropTargetHandlers(group, null)}
        >
          {showChevron ? (
            <button
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `Свернуть папки «${group.name}»` : `Показать папки «${group.name}»`}
              className="text-muted hover:text-foreground grid size-5 shrink-0 place-items-center rounded transition-colors"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                toggleGroupExpanded(group.id);
              }}
            >
              {isLoadingFolders ? (
                <Spinner color="current" size="sm" />
              ) : (
                <ChevronRight
                  className={cn('size-3.5 transition-transform', isExpanded && 'rotate-90')}
                />
              )}
            </button>
          ) : (
            <span aria-hidden className="size-5 shrink-0" />
          )}

          <button
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            type="button"
            onClick={() => {
              if (isActive) onSelectFolder(null);
              else onSelectGroup(group);
              onMobileShowContent();
            }}
          >
            <span
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-lg transition-colors',
                group.personal
                  ? isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-accent/12 text-accent'
                  : isActive
                    ? 'bg-accent/15 text-accent'
                    : 'bg-default/60 text-muted group-hover:text-foreground',
              )}
            >
              {group.personal ? (
                <Lock className="size-4" />
              ) : isActive ? (
                <FolderOpen className="size-4" />
              ) : (
                <Folder className="size-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-sm leading-5', isActive ? 'font-semibold' : 'font-medium')}>
                {group.name}
              </span>
              {subtitle ? (
                <span className="text-muted block truncate text-[11px] leading-4">
                  {subtitle}
                </span>
              ) : null}
            </span>
          </button>

          {group.personal ? (
            <div className="shrink-0" onClick={(event) => event.stopPropagation()}>
              <ButtonIcon
                className="size-6 min-h-6 min-w-6"
                label="Создать папку в «Мои файлы»"
                size="sm"
                variant="ghost"
                onPress={() => onCreatePersonalFolder(group)}
              >
                <Plus className="size-3.5" />
              </ButtonIcon>
            </div>
          ) : (
            <div
              className={cn(
                'shrink-0 transition-opacity',
                isActive || isContextActive
                  ? 'opacity-100'
                  : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100',
              )}
              onClick={(event) => event.stopPropagation()}
            >
              <ButtonIcon
                className="size-6 min-h-6 min-w-6"
                data-context-menu-trigger="true"
                label={`Действия с каталогом «${group.name}»`}
                size="sm"
                variant="ghost"
                onPress={(event) => handleGroupMenuPress(group, showChevron, event.target)}
              >
                <EllipsisVertical className="size-3.5" />
              </ButtonIcon>
            </div>
          )}
        </div>
        {renderFolderTree(group)}
      </div>
    );
  };

  return (
    <aside className="bg-surface-secondary/40 flex h-full min-h-0 min-w-0 flex-col">
      {!isLg ? (
        <div className="border-separator/50 flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5">
          <span className="text-foreground text-sm font-semibold">Разделы</span>
          {activeGroupId !== null ? (
            <Button size="sm" variant="ghost" onPress={onMobileShowContent}>
              К файлам
              <ChevronRight className="size-3.5" />
            </Button>
          ) : null}
        </div>
      ) : null}

      <div
        className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3"
        onContextMenu={handleSidebarEmptyContextMenu}
      >
        {groupsLoading && groups.length === 0 ? (
          <div className="flex flex-col gap-2 px-1">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="mt-3 h-4 w-28 rounded-full" />
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-12 rounded-xl" />
          </div>
        ) : groupsError && groups.length === 0 ? (
          <div className="border-separator/60 mx-1 flex flex-col items-start gap-2 rounded-xl border border-dashed px-3 py-3 text-xs">
            <p className="text-danger">Не удалось загрузить список каталогов.</p>
            {onRetryGroups ? (
              <Button size="sm" variant="secondary" onPress={onRetryGroups}>
                Повторить
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {personalGroup ? (
              <section className="flex flex-col gap-1">
                <h2 className="text-muted px-2 text-[11px] font-medium tracking-wider uppercase">
                  Личное пространство
                </h2>
                {renderCatalogRow(personalGroup)}
              </section>
            ) : null}

            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-1 px-2">
                <h2 className="text-muted text-[11px] font-medium tracking-wider uppercase">
                  Общие каталоги
                </h2>
                <ButtonIcon
                  className="size-6 min-h-6 min-w-6"
                  label="Создать общий каталог"
                  size="sm"
                  variant="ghost"
                  onPress={onCreateGroup}
                >
                  <Plus className="size-3.5" />
                </ButtonIcon>
              </div>

              {sharedGroupsAll.length > 5 ? (
                <div className="px-1">
                  <SearchField
                    aria-label="Поиск по каталогам"
                    value={groupQuery}
                    variant="primary"
                    onChange={setGroupQuery}
                  >
                    <SearchField.Group className="w-full">
                      <SearchField.SearchIcon />
                      <SearchField.Input placeholder="Найти каталог…" />
                      <SearchField.ClearButton />
                    </SearchField.Group>
                  </SearchField>
                </div>
              ) : null}

              {sharedGroupsAll.length === 0 ? (
                <div className="border-separator/60 mx-1 rounded-xl border border-dashed px-3 py-3 text-xs">
                  <p className="text-muted text-pretty">
                    Общих каталогов пока нет. Создайте первый, чтобы делиться файлами с коллегами.
                  </p>
                  <Button
                    className="mt-2 h-7 px-2 text-xs"
                    size="sm"
                    variant="secondary"
                    onPress={onCreateGroup}
                  >
                    <Plus className="size-3.5" />
                    Создать каталог
                  </Button>
                </div>
              ) : filteredShared.length === 0 ? (
                <p className="text-muted px-2 py-2 text-xs">По запросу ничего не найдено</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {ownedShared.length > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      {invitedShared.length > 0 ? (
                        <span className="text-muted/80 px-2 pb-0.5 text-[11px]">Мои</span>
                      ) : null}
                      {ownedShared.map(renderCatalogRow)}
                    </div>
                  ) : null}

                  {invitedShared.length > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-muted/80 px-2 pb-0.5 text-[11px]">Доступные мне</span>
                      {invitedShared.map(renderCatalogRow)}
                    </div>
                  ) : null}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <ContextMenu
        actions={contextMenuModel?.actions ?? []}
        anchorRect={contextMenu?.anchorRect ?? null}
        isOpen={contextMenu !== null && contextMenuModel !== null}
        position={contextMenu?.position ?? null}
        title={contextMenuModel?.title}
        onClose={closeContextMenu}
      />
    </aside>
  );
}
