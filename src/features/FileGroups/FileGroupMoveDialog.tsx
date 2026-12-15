'use client';

import { Folder, FolderPlus, House, Lock } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Modal, Select, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import {
  createFileGroupFolderThunk,
  fetchFileGroupFoldersThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { store } from '@/redux/store';
import type {
  FileGroupDetail,
  FileGroupFolderItem,
  FileGroupSummary,
  FileGroupTransferMode,
} from '@/types/features/fileGroups';

import {
  buildNewFolderPromptOptions,
  collectDescendantFolderIds,
  eligibleTransferGroups,
  flattenFolderList,
} from './fileGroupUtils';

const EMPTY_FOLDERS: FileGroupFolderItem[] = [];

type FlatFolderOption = {
  id: number;
  name: string;
  depth: number;
  disabled: boolean;
};

type FileGroupMoveDialogProps = {
  isOpen: boolean;
  mode: FileGroupTransferMode;
  sourceGroupId: number;
  currentFolderId: number | null | undefined;
  groups: readonly FileGroupSummary[];
  activeDetail: FileGroupDetail;
  movingFolderIds: readonly number[];
  subjectLabel: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    targetGroupId: number,
    targetFolderId: number | null,
    targetGroupName: string,
  ) => void | Promise<void>;
};

export function FileGroupMoveDialog({
  isOpen,
  mode,
  sourceGroupId,
  currentFolderId,
  groups,
  activeDetail,
  movingFolderIds,
  subjectLabel,
  onOpenChange,
  onConfirm,
}: FileGroupMoveDialogProps) {
  const dispatch = useAppDispatch();
  const promptDialog = usePrompt();
  const hasFolders = movingFolderIds.length > 0;

  const { foldersByGroup, detailsById, foldersLoadingByGroup, foldersErrorByGroup } =
    useAppSelector((state) => state.fileGroups);

  const targets = useMemo(
    () => eligibleTransferGroups(groups, { mode, hasFolders }),
    [groups, hasFolders, mode],
  );

  const defaultGroupId = useMemo(() => {
    if (targets.length === 0) return null;
    const sourceInTargets = targets.some((group) => group.id === sourceGroupId);
    if (mode === 'copy') {
      const personalTarget = targets.find((group) => group.personal);
      if (!activeDetail.group.personal && personalTarget) {
        return personalTarget.id;
      }
      return sourceInTargets ? sourceGroupId : targets[0].id;
    }
    return sourceInTargets ? sourceGroupId : targets[0].id;
  }, [activeDetail.group.personal, mode, sourceGroupId, targets]);

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(defaultGroupId);
  const [syncedForOpen, setSyncedForOpen] = useState(false);
  const [targetId, setTargetId] = useState<number | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSyncedForOpen(false);
      setSelectedGroupId(defaultGroupId);
      setTargetId(null);
      return;
    }
    setSelectedGroupId(defaultGroupId);
    setTargetId(null);
    setSyncedForOpen(true);
  }, [defaultGroupId, isOpen]);

  const storedTargetFolders = useMemo(() => {
    if (selectedGroupId == null) return undefined;
    if (selectedGroupId === sourceGroupId) return activeDetail.folders;
    return foldersByGroup[selectedGroupId] ?? detailsById[selectedGroupId]?.folders;
  }, [activeDetail.folders, detailsById, foldersByGroup, selectedGroupId, sourceGroupId]);

  const foldersLoading =
    selectedGroupId != null &&
    selectedGroupId !== sourceGroupId &&
    storedTargetFolders === undefined &&
    Boolean(foldersLoadingByGroup[selectedGroupId]);

  const foldersError =
    selectedGroupId != null &&
    selectedGroupId !== sourceGroupId &&
    storedTargetFolders === undefined &&
    Boolean(foldersErrorByGroup[selectedGroupId]);

  useEffect(() => {
    if (!isOpen || !syncedForOpen || selectedGroupId == null) return;
    if (selectedGroupId === sourceGroupId) return;
    const fg = store.getState().fileGroups;
    const cached = fg.foldersByGroup[selectedGroupId] ?? fg.detailsById[selectedGroupId]?.folders;
    if (cached !== undefined || fg.foldersLoadingByGroup[selectedGroupId]) return;

    void dispatch(fetchFileGroupFoldersThunk(selectedGroupId, { force: true })).catch(
      () => undefined,
    );
  }, [dispatch, isOpen, selectedGroupId, sourceGroupId, syncedForOpen]);

  const selectedGroup = useMemo(
    () => targets.find((group) => group.id === selectedGroupId) ?? null,
    [selectedGroupId, targets],
  );

  const folders = storedTargetFolders ?? EMPTY_FOLDERS;

  const forbiddenFolderIds = useMemo(() => {
    if (selectedGroupId !== sourceGroupId) return new Set<number>();
    const blocked = new Set<number>();
    for (const folderId of movingFolderIds) {
      for (const descendant of collectDescendantFolderIds(folders, folderId)) {
        blocked.add(descendant);
      }
    }
    return blocked;
  }, [folders, movingFolderIds, selectedGroupId, sourceGroupId]);

  const flatFolders = useMemo<FlatFolderOption[]>(
    () =>
      flattenFolderList(folders).map((folder) => ({
        ...folder,
        disabled: forbiddenFolderIds.has(folder.id),
      })),
    [folders, forbiddenFolderIds],
  );

  const handleCreateTargetFolder = useCallback(async () => {
    if (!selectedGroup || !selectedGroup.isOwner || creatingFolder) return;
    const value = await promptDialog(buildNewFolderPromptOptions(folders, targetId));
    const name = value?.trim();
    if (!name) return;

    const duplicate = folders.some(
      (folder) =>
        (folder.parentId ?? null) === targetId &&
        folder.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      toast.error('Папка с таким названием уже есть');
      return;
    }

    setCreatingFolder(true);
    try {
      const prevIds = new Set(folders.map((folder) => folder.id));
      const detail = await dispatch(
        createFileGroupFolderThunk(selectedGroup.id, name, targetId ?? undefined),
      );
      const created = detail.folders.find(
        (folder) =>
          !prevIds.has(folder.id) &&
          (folder.parentId ?? null) === targetId &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (created) {
        setTargetId(created.id);
      }
      toast.success('Папка создана');
    } catch {
      // apiFetch показывает причину
    } finally {
      setCreatingFolder(false);
    }
  }, [creatingFolder, dispatch, folders, promptDialog, selectedGroup, targetId]);

  const isSameSourceNoOpCheck =
    mode === 'move' &&
    selectedGroupId === sourceGroupId &&
    currentFolderId !== undefined;

  const rootDisabled = isSameSourceNoOpCheck && currentFolderId === null;
  const isConfirmDisabled =
    foldersLoading ||
    foldersError ||
    creatingFolder ||
    targets.length === 0 ||
    selectedGroup == null ||
    (isSameSourceNoOpCheck && targetId === currentFolderId);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {mode === 'copy' ? `Копировать ${subjectLabel}` : `Переместить ${subjectLabel}`}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            {targets.length === 0 ? (
              <p className="text-muted text-sm">Нет доступных каталогов для переноса.</p>
            ) : (
              <>
                <Select
                  aria-label="Каталог"
                  className="w-full"
                  value={selectedGroupId != null ? String(selectedGroupId) : null}
                  onChange={(next: Key | null) => {
                    if (next == null) return;
                    const nextId = Number(next);
                    if (!Number.isFinite(nextId) || nextId === selectedGroupId) return;
                    setSelectedGroupId(nextId);
                    setTargetId(null);
                  }}
                >
                  <Label>Каталог</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {targets.map((group) => (
                        <ListBox.Item key={group.id} id={String(group.id)} textValue={group.name}>
                          <span className="inline-flex min-w-0 items-center gap-2">
                            {group.personal ? (
                              <Lock className="text-accent size-3.5 shrink-0" />
                            ) : (
                              <Folder className="text-muted size-3.5 shrink-0" />
                            )}
                            <span className="truncate">{group.name}</span>
                          </span>
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted text-xs">
                    Папка в каталоге «{selectedGroup?.name ?? ''}»
                  </p>
                  {selectedGroup?.isOwner ? (
                    <Button
                      className="h-7 px-2 text-xs"
                      isDisabled={foldersLoading || foldersError || creatingFolder}
                      isPending={creatingFolder}
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleCreateTargetFolder()}
                    >
                      <FolderPlus className="size-3.5" />
                      Новая папка
                    </Button>
                  ) : null}
                </div>

                <div className="border-border max-h-72 overflow-y-auto rounded-xl border p-1.5">
                  {foldersLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Spinner color="accent" size="sm" />
                    </div>
                  ) : foldersError ? (
                    <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
                      <p className="text-danger text-xs">Не удалось загрузить папки каталога</p>
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => {
                          if (selectedGroupId != null) {
                            void dispatch(
                              fetchFileGroupFoldersThunk(selectedGroupId, { force: true }),
                            ).catch(() => undefined);
                          }
                        }}
                      >
                        Повторить
                      </Button>
                    </div>
                  ) : (
                    <>
                      <button
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                          targetId === null && !rootDisabled
                            ? 'bg-accent/12 text-accent font-medium'
                            : 'hover:bg-surface-secondary text-foreground',
                          rootDisabled && 'cursor-not-allowed opacity-45 hover:bg-transparent',
                        )}
                        disabled={rootDisabled}
                        type="button"
                        onClick={() => setTargetId(null)}
                      >
                        <House className="size-4 shrink-0" />
                        <span className="truncate">{selectedGroup?.name ?? ''} (корень)</span>
                      </button>
                      {flatFolders.map((folder) => {
                        const isSameCurrent = isSameSourceNoOpCheck && folder.id === currentFolderId;
                        const disabled = folder.disabled || isSameCurrent;
                        const isSelected = targetId === folder.id && !disabled;
                        return (
                          <button
                            key={folder.id}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-lg py-2 pr-2.5 text-left text-sm transition-colors',
                              isSelected
                                ? 'bg-accent/12 text-accent font-medium'
                                : 'hover:bg-surface-secondary text-foreground',
                              disabled && 'cursor-not-allowed opacity-45 hover:bg-transparent',
                            )}
                            disabled={disabled}
                            style={{ paddingLeft: `${0.625 + (folder.depth + 1) * 1}rem` }}
                            type="button"
                            onClick={() => setTargetId(folder.id)}
                          >
                            <Folder className="text-accent size-4 shrink-0" />
                            <span className="min-w-0 truncate">{folder.name}</span>
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button
              isDisabled={isConfirmDisabled}
              variant="primary"
              onPress={() => {
                if (!selectedGroup || isConfirmDisabled) return;
                onOpenChange(false);
                void onConfirm(selectedGroup.id, targetId, selectedGroup.name);
              }}
            >
              {mode === 'copy' ? 'Копировать сюда' : 'Переместить сюда'}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
