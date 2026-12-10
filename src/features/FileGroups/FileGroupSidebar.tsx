'use client';

import {
  ChevronRight,
  EllipsisVertical,
  Folder,
  FolderOpen,
  Lock,
  Pencil,
  Persons,
  PersonXmark,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import type { Selection } from '@heroui/react';
import { Button, Dropdown, Label, SearchField, Skeleton } from '@heroui/react';
import { FileTree } from '@heroui-pro/react';
import { useMemo, useState, type DragEvent, type MutableRefObject } from 'react';
import { Collection } from 'react-aria-components/Collection';
import { useDragAndDrop } from 'react-aria-components/useDragAndDrop';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';

import type { FileGroupFolderItem, FileGroupSummary } from './api';
import {
  FILE_CARD_DRAG,
  buildFolderTree,
  dropTargetFolderId,
  findTreeNode,
  folderIdFromKey,
  folderKey,
  membersLabel,
  type FileGroupTreeNode,
} from './fileGroupUtils';

type FileGroupSidebarProps = {
  groups: readonly FileGroupSummary[];
  groupsLoading: boolean;
  activeGroupId: number | null;
  activeFolders: readonly FileGroupFolderItem[];
  activeIsOwner: boolean;
  panelFolderId: number | null;
  isLg: boolean;
  movingFolderIds: readonly number[];
  isMoving: boolean;
  draggingKeysRef: MutableRefObject<string[] | null>;
  onSelectGroup: (group: FileGroupSummary) => void;
  onSelectFolder: (folderId: number | null) => void;
  onMove: (keys: string[], targetFolderId: number | null) => void;
  onCreateGroup: () => void;
  onRenameGroup: (group: FileGroupSummary) => void;
  onMembersGroup: (group: FileGroupSummary) => void;
  onDeleteGroup: (group: FileGroupSummary) => void;
  onLeaveGroup: (group: FileGroupSummary) => void;
  onMobileShowContent: () => void;
};

function folderNodeIcon({ isExpanded }: { isExpanded: boolean }) {
  return isExpanded ? (
    <FolderOpen className="text-accent size-4 shrink-0" />
  ) : (
    <Folder className="text-accent size-4 shrink-0" />
  );
}

export function FileGroupSidebar({
  groups,
  groupsLoading,
  activeGroupId,
  activeFolders,
  activeIsOwner,
  panelFolderId,
  isLg,
  movingFolderIds,
  isMoving,
  draggingKeysRef,
  onSelectGroup,
  onSelectFolder,
  onMove,
  onCreateGroup,
  onRenameGroup,
  onMembersGroup,
  onDeleteGroup,
  onLeaveGroup,
  onMobileShowContent,
}: FileGroupSidebarProps) {
  const [groupQuery, setGroupQuery] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Selection>(() => new Set());
  const [rootDropGroupId, setRootDropGroupId] = useState<number | null>(null);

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

  const folderTree = useMemo(
    () => buildFolderTree([...activeFolders]),
    [activeFolders],
  );

  const virtualRootNode = useMemo<FileGroupTreeNode>(
    () => ({
      id: 'root',
      name: '',
      kind: 'root',
      parentId: null,
      children: folderTree,
    }),
    [folderTree],
  );

  const selectedTreeKeys = useMemo<Selection>(
    () => (panelFolderId != null ? new Set([folderKey(panelFolderId)]) : new Set()),
    [panelFolderId],
  );

  const { dragAndDropHooks } = useDragAndDrop<string>({
    isDisabled: !activeIsOwner || isMoving,
    getItems: (keys) =>
      [...keys].map((key) => ({
        'text/plain': String(key),
        [FILE_CARD_DRAG]: String(key),
      })),
    getDropOperation: (target) =>
      target.type === 'item' &&
      dropTargetFolderId(findTreeNode(virtualRootNode, String(target.key)), target.dropPosition) !== undefined
        ? 'move'
        : 'cancel',
    onDrop: (event) => {
      if (event.target.type !== 'item') return;
      const targetFolderId = dropTargetFolderId(
        findTreeNode(virtualRootNode, String(event.target.key)),
        event.target.dropPosition,
      );
      if (targetFolderId === undefined) return;
      const cardKeys = draggingKeysRef.current;
      void Promise.all(
        event.items.map(async (item) => {
          if (item.kind !== 'text') return '';
          const plain = await item.getText('text/plain').catch(() => '');
          if (plain) return plain;
          return item.getText(FILE_CARD_DRAG).catch(() => '');
        }),
      ).then((keys) => {
        const resolved = keys
          .flatMap((value) => value.split('\n'))
          .map((value) => value.trim())
          .filter(Boolean);
        const finalKeys = resolved.length > 0 ? resolved : (cardKeys ?? []);
        draggingKeysRef.current = null;
        if (finalKeys.length === 0) return;
        onMove(finalKeys, targetFolderId);
      });
    },
  });

  const handleTreeSelection = (keys: Selection) => {
    if (keys === 'all') return;
    const key = [...keys][0];
    if (key == null) return;
    const targetFolderId = folderIdFromKey(String(key));
    if (targetFolderId !== undefined) {
      onSelectFolder(targetFolderId);
      onMobileShowContent();
    }
  };

  const rootDropProps = (group: FileGroupSummary) => {
    const canDropToRoot = group.id === activeGroupId && activeIsOwner && !isMoving;
    if (!canDropToRoot) return {};
    return {
      onDragEnter: (event: DragEvent<HTMLElement>) => {
        if (!event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
        event.preventDefault();
        setRootDropGroupId(group.id);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setRootDropGroupId(group.id);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setRootDropGroupId((current) => (current === group.id ? null : current));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (!event.dataTransfer.types.includes(FILE_CARD_DRAG)) return;
        event.preventDefault();
        setRootDropGroupId(null);
        const raw =
          event.dataTransfer.getData(FILE_CARD_DRAG) ||
          event.dataTransfer.getData('text/plain');
        const keys = raw
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean);
        const resolved = keys.length > 0 ? keys : (draggingKeysRef.current ?? []);
        draggingKeysRef.current = null;
        if (resolved.length > 0) onMove(resolved, null);
      },
    };
  };

  const renderFolderTree = (groupId: number) => {
    if (groupId !== activeGroupId || folderTree.length === 0) return null;
    return (
      <div className="mt-1 pl-3">
        <FileTree
          aria-label="Папки каталога"
          className="file-groups-tree w-full min-w-0 overflow-x-hidden"
          dragAndDropHooks={dragAndDropHooks}
          expandedKeys={expandedKeys}
          items={folderTree}
          selectedKeys={selectedTreeKeys}
          selectionBehavior="replace"
          selectionMode="single"
          showGuideLines="hover"
          size="sm"
          onExpandedChange={setExpandedKeys}
          onSelectionChange={handleTreeSelection}
        >
          {function renderItem(node: FileGroupTreeNode) {
            const nodeFolderId = folderIdFromKey(node.id);
            const dimmed =
              typeof nodeFolderId === 'number' && movingFolderIds.includes(nodeFolderId);
            return (
              <FileTree.Item
                className={dimmed ? 'opacity-40' : undefined}
                icon={folderNodeIcon}
                id={node.id}
                textValue={node.name}
                title={
                  <span className="block min-w-0 truncate" title={node.name}>
                    {node.name}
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
      </div>
    );
  };

  const renderCatalogRow = (group: FileGroupSummary) => {
    const isActive = group.id === activeGroupId;
    const isRootSelected = isActive && panelFolderId === null;
    const isDropTarget = rootDropGroupId === group.id;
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
            'group relative flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 transition-colors',
            isRootSelected
              ? 'bg-accent/12 text-foreground'
              : isActive
                ? 'bg-surface text-foreground ring-1 ring-separator/60'
                : 'hover:bg-surface-secondary text-foreground/90',
            isDropTarget && 'bg-accent/15 ring-accent ring-2',
          )}
          {...rootDropProps(group)}
        >
          <button
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            type="button"
            onClick={() => {
              if (isActive) {
                onSelectFolder(null);
              } else {
                onSelectGroup(group);
              }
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

          {!group.personal ? (
            <div
              className={cn(
                'shrink-0 transition-opacity',
                isActive ? 'opacity-100' : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100',
              )}
              onClick={(event) => event.stopPropagation()}
            >
              <Dropdown>
                <ButtonIcon
                  className="size-6 min-h-6 min-w-6"
                  label={`Действия с каталогом «${group.name}»`}
                  size="sm"
                  variant="ghost"
                >
                  <EllipsisVertical className="size-3.5" />
                </ButtonIcon>
                <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
                  <Dropdown.Menu
                    aria-label={`Действия с каталогом «${group.name}»`}
                    onAction={(key) => {
                      if (key === 'rename') onRenameGroup(group);
                      if (key === 'members') onMembersGroup(group);
                      if (key === 'delete') onDeleteGroup(group);
                      if (key === 'leave') onLeaveGroup(group);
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
            </div>
          ) : null}
        </div>
        {renderFolderTree(group.id)}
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

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
        {groupsLoading && groups.length === 0 ? (
          <div className="flex flex-col gap-2 px-1">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="mt-3 h-4 w-28 rounded-full" />
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-12 rounded-xl" />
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
    </aside>
  );
}
