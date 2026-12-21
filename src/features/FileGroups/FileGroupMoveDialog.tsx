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
  hasSiblingFolderDuplicate,
} from './fileGroupUtils';

const EMPTY_FOLDERS: FileGroupFolderItem[] = [];
const EMPTY_GROUPS: FileGroupSummary[] = [];
const EMPTY_IDS: number[] = [];

type FileGroupMoveDialogProps = {
  isOpen: boolean;
  mode: FileGroupTransferMode | 'choose';
  sourceGroupId?: number;
  currentFolderId?: number | null;
  groups?: readonly FileGroupSummary[];
  activeDetail?: FileGroupDetail | null;
  movingFolderIds?: readonly number[];
  /** Фиксированный целевой каталог (для перетаскивания на другой каталог в сайдбаре). */
  lockedTargetGroup?: FileGroupSummary | null;
  initialFolderId?: number | null;
  canMove?: boolean;
  subjectLabel: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    targetGroupId: number,
    targetFolderId: number | null,
    targetGroupName: string,
    chosenMode: FileGroupTransferMode,
  ) => void | Promise<void>;
};

export function FileGroupMoveDialog({
  isOpen,
  mode,
  sourceGroupId,
  currentFolderId,
  groups = EMPTY_GROUPS,
  activeDetail = null,
  movingFolderIds = EMPTY_IDS,
  lockedTargetGroup = null,
  initialFolderId = null,
  canMove = false,
  subjectLabel,
  onOpenChange,
  onConfirm,
}: FileGroupMoveDialogProps) {
  const dispatch = useAppDispatch();
  const promptDialog = usePrompt();
  const isChooseMode = mode === 'choose';

  const { foldersByGroup, detailsById, foldersLoadingByGroup, foldersErrorByGroup } =
    useAppSelector((state) => state.fileGroups);

  const targets = useMemo(
    () => (lockedTargetGroup ? [lockedTargetGroup] : eligibleTransferGroups(groups)),
    [groups, lockedTargetGroup],
  );

  const defaultGroupId = useMemo(() => {
    if (lockedTargetGroup) return lockedTargetGroup.id;
    if (targets.length === 0) return null;
    const sourceInTargets = sourceGroupId != null && targets.some((g) => g.id === sourceGroupId);
    if (mode === 'copy' && !activeDetail?.group.personal) {
      const personalTarget = targets.find((group) => group.personal);
      if (personalTarget) return personalTarget.id;
    }
    return sourceInTargets ? sourceGroupId! : targets[0].id;
  }, [activeDetail?.group.personal, lockedTargetGroup, mode, sourceGroupId, targets]);

  const [pickedGroupId, setPickedGroupId] = useState<number | null>(null);
  const [pickedFolderId, setPickedFolderId] = useState<number | null | undefined>(undefined);
  const [creatingFolder, setCreatingFolder] = useState(false);

  const selectedGroupId = lockedTargetGroup ? lockedTargetGroup.id : (pickedGroupId ?? defaultGroupId);
  const targetId = pickedFolderId === undefined ? initialFolderId : pickedFolderId;

  useEffect(() => {
    if (!isOpen) {
      setPickedGroupId(null);
      setPickedFolderId(undefined);
      setCreatingFolder(false);
    }
  }, [isOpen]);

  useEffect(() => {
    setPickedFolderId(undefined);
  }, [initialFolderId, lockedTargetGroup?.id]);

  const storedTargetFolders = useMemo(() => {
    if (selectedGroupId == null) return undefined;
    if (selectedGroupId === sourceGroupId && activeDetail) return activeDetail.folders;
    return foldersByGroup[selectedGroupId] ?? detailsById[selectedGroupId]?.folders;
  }, [activeDetail, detailsById, foldersByGroup, selectedGroupId, sourceGroupId]);

  const isExternalGroup = selectedGroupId != null && selectedGroupId !== sourceGroupId;
  const foldersLoading =
    isExternalGroup &&
    storedTargetFolders === undefined &&
    Boolean(foldersLoadingByGroup[selectedGroupId]);
  const foldersError =
    isExternalGroup &&
    storedTargetFolders === undefined &&
    Boolean(foldersErrorByGroup[selectedGroupId]);

  useEffect(() => {
    if (!isOpen || !isExternalGroup || selectedGroupId == null) return;
    const fg = store.getState().fileGroups;
    const cached = fg.foldersByGroup[selectedGroupId] ?? fg.detailsById[selectedGroupId]?.folders;
    if (cached !== undefined || fg.foldersLoadingByGroup[selectedGroupId]) return;

    void dispatch(fetchFileGroupFoldersThunk(selectedGroupId, { force: true })).catch(
      () => undefined,
    );
  }, [dispatch, isExternalGroup, isOpen, selectedGroupId]);

  const selectedGroup = useMemo(
    () => lockedTargetGroup ?? targets.find((group) => group.id === selectedGroupId) ?? null,
    [lockedTargetGroup, selectedGroupId, targets],
  );

  const folders = storedTargetFolders ?? EMPTY_FOLDERS;

  const forbiddenFolderIds = useMemo(() => {
    if (isChooseMode || selectedGroupId !== sourceGroupId || movingFolderIds.length === 0) {
      return new Set<number>();
    }
    const blocked = new Set<number>();
    for (const folderId of movingFolderIds) {
      for (const descendant of collectDescendantFolderIds(folders, folderId)) {
        blocked.add(descendant);
      }
    }
    return blocked;
  }, [folders, isChooseMode, movingFolderIds, selectedGroupId, sourceGroupId]);

  const flatFolders = useMemo(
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

    if (hasSiblingFolderDuplicate(folders, targetId, name)) {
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
      if (created) setPickedFolderId(created.id);
      toast.success('Папка создана');
    } catch {
      // apiFetch показывает причину
    } finally {
      setCreatingFolder(false);
    }
  }, [creatingFolder, dispatch, folders, promptDialog, selectedGroup, targetId]);

  const isSameSourceNoOpCheck =
    mode === 'move' && selectedGroupId === sourceGroupId && currentFolderId !== undefined;
  const rootDisabled = isSameSourceNoOpCheck && currentFolderId === null;
  const actionsDisabled =
    foldersLoading || foldersError || creatingFolder || selectedGroup == null;
  const isConfirmDisabled =
    actionsDisabled ||
    targets.length === 0 ||
    (isSameSourceNoOpCheck && targetId === currentFolderId);

  const submit = (chosenMode: FileGroupTransferMode) => {
    if (!selectedGroup) return;
    onOpenChange(false);
    void onConfirm(selectedGroup.id, targetId, selectedGroup.name, chosenMode);
  };

  return (
    <Modal.Backdrop
      isOpen={isOpen && (!isChooseMode || lockedTargetGroup !== null)}
      onOpenChange={onOpenChange}
    >
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {isChooseMode
                ? canMove
                  ? `Перенос в «${selectedGroup?.name ?? ''}»`
                  : `Копирование в «${selectedGroup?.name ?? ''}»`
                : mode === 'copy'
                  ? `Копировать ${subjectLabel}`
                  : `Переместить ${subjectLabel}`}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            {isChooseMode ? (
              <p className="text-muted text-sm">
                {canMove ? `Что сделать с ${subjectLabel}?` : `Куда скопировать ${subjectLabel}?`}
              </p>
            ) : null}

            {!isChooseMode && targets.length === 0 ? (
              <p className="text-muted text-sm">Нет доступных каталогов для переноса.</p>
            ) : (
              <>
                {!isChooseMode ? (
                  <Select
                    aria-label="Каталог"
                    className="w-full"
                    value={selectedGroupId != null ? String(selectedGroupId) : null}
                    onChange={(next: Key | null) => {
                      if (next == null) return;
                      const nextId = Number(next);
                      if (!Number.isFinite(nextId) || nextId === selectedGroupId) return;
                      setPickedGroupId(nextId);
                      setPickedFolderId(null);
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
                ) : null}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted text-xs">
                    {isChooseMode
                      ? 'Папка назначения'
                      : `Папка в каталоге «${selectedGroup?.name ?? ''}»`}
                  </span>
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

                <div
                  className={cn(
                    'border-border overflow-y-auto rounded-xl border p-1.5',
                    isChooseMode ? 'max-h-64' : 'max-h-72',
                  )}
                >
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
                        onClick={() => setPickedFolderId(null)}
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
                            onClick={() => setPickedFolderId(folder.id)}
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
            <Button
              variant={isChooseMode ? 'tertiary' : 'secondary'}
              onPress={() => onOpenChange(false)}
            >
              Отмена
            </Button>
            {isChooseMode ? (
              <>
                <Button
                  isDisabled={actionsDisabled}
                  variant={canMove ? 'secondary' : 'primary'}
                  onPress={() => !actionsDisabled && submit('copy')}
                >
                  Скопировать
                </Button>
                {canMove ? (
                  <Button
                    isDisabled={actionsDisabled}
                    variant="primary"
                    onPress={() => !actionsDisabled && submit('move')}
                  >
                    Переместить
                  </Button>
                ) : null}
              </>
            ) : (
              <Button
                isDisabled={isConfirmDisabled}
                variant="primary"
                onPress={() => !isConfirmDisabled && submit(mode)}
              >
                {mode === 'copy' ? 'Копировать сюда' : 'Переместить сюда'}
              </Button>
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
