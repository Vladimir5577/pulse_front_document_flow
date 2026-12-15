'use client';

import { Folder, FolderPlus, House } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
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
  FileGroupFolderItem,
  FileGroupSummary,
  FileGroupTransferMode,
} from '@/types/features/fileGroups';

import { buildNewFolderPromptOptions, flattenFolderList } from './fileGroupUtils';

const EMPTY_FOLDERS: FileGroupFolderItem[] = [];

type FileGroupDropDialogProps = {
  isOpen: boolean;
  targetGroup: FileGroupSummary | null;
  initialFolderId: number | null;
  subjectLabel: string;
  canMove: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (mode: FileGroupTransferMode, targetFolderId: number | null) => void;
};

export function FileGroupDropDialog({
  isOpen,
  targetGroup,
  initialFolderId,
  subjectLabel,
  canMove,
  onOpenChange,
  onConfirm,
}: FileGroupDropDialogProps) {
  const dispatch = useAppDispatch();
  const promptDialog = usePrompt();

  const { foldersByGroup, detailsById, foldersLoadingByGroup, foldersErrorByGroup } =
    useAppSelector((state) => state.fileGroups);

  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(initialFolderId);
  const [creatingFolder, setCreatingFolder] = useState(false);

  const targetGroupId = targetGroup?.id ?? null;

  const storedFolders =
    targetGroupId != null
      ? (foldersByGroup[targetGroupId] ?? detailsById[targetGroupId]?.folders)
      : undefined;

  const loading =
    targetGroupId != null &&
    storedFolders === undefined &&
    Boolean(foldersLoadingByGroup[targetGroupId]);

  const loadError =
    targetGroupId != null &&
    storedFolders === undefined &&
    Boolean(foldersErrorByGroup[targetGroupId]);

  useEffect(() => {
    if (!isOpen || targetGroupId == null) {
      setCreatingFolder(false);
      return;
    }
    setSelectedFolderId(initialFolderId);
  }, [initialFolderId, isOpen, targetGroupId]);

  useEffect(() => {
    if (!isOpen || targetGroupId == null) return;
    const fg = store.getState().fileGroups;
    const cached = fg.foldersByGroup[targetGroupId] ?? fg.detailsById[targetGroupId]?.folders;
    if (cached !== undefined || fg.foldersLoadingByGroup[targetGroupId]) return;

    void dispatch(fetchFileGroupFoldersThunk(targetGroupId, { force: true })).catch(
      () => undefined,
    );
  }, [dispatch, isOpen, targetGroupId]);

  const folders = storedFolders ?? EMPTY_FOLDERS;
  const flatFolders = useMemo(() => flattenFolderList(folders), [folders]);

  const handleCreateFolder = useCallback(async () => {
    if (!targetGroup || !targetGroup.isOwner || creatingFolder) return;
    const value = await promptDialog(buildNewFolderPromptOptions(folders, selectedFolderId));
    const name = value?.trim();
    if (!name) return;

    const duplicate = folders.some(
      (folder) =>
        (folder.parentId ?? null) === selectedFolderId &&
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
        createFileGroupFolderThunk(targetGroup.id, name, selectedFolderId ?? undefined),
      );
      const created = detail.folders.find(
        (folder) =>
          !prevIds.has(folder.id) &&
          (folder.parentId ?? null) === selectedFolderId &&
          folder.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (created) {
        setSelectedFolderId(created.id);
      }
      toast.success('Папка создана');
    } catch {
      // apiFetch показывает причину
    } finally {
      setCreatingFolder(false);
    }
  }, [creatingFolder, dispatch, folders, promptDialog, selectedFolderId, targetGroup]);

  const actionsDisabled = loading || loadError || creatingFolder || !targetGroup;

  return (
    <Modal.Backdrop isOpen={isOpen && targetGroup !== null} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {canMove
                ? `Перенос в «${targetGroup?.name ?? ''}»`
                : `Копирование в «${targetGroup?.name ?? ''}»`}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            <p className="text-muted text-sm">
              {canMove
                ? `Что сделать с ${subjectLabel}?`
                : `Куда скопировать ${subjectLabel}?`}
            </p>

            <div className="flex items-center justify-between gap-2">
              <span className="text-muted text-xs">Папка назначения</span>
              {targetGroup?.isOwner ? (
                <Button
                  className="h-7 px-2 text-xs"
                  isDisabled={loading || loadError || creatingFolder}
                  isPending={creatingFolder}
                  size="sm"
                  variant="ghost"
                  onPress={() => void handleCreateFolder()}
                >
                  <FolderPlus className="size-3.5" />
                  Новая папка
                </Button>
              ) : null}
            </div>

            <div className="border-border max-h-64 overflow-y-auto rounded-xl border p-1.5">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner color="accent" size="sm" />
                </div>
              ) : loadError ? (
                <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
                  <p className="text-danger text-xs">Не удалось загрузить папки каталога</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => {
                      if (targetGroupId != null) {
                        void dispatch(
                          fetchFileGroupFoldersThunk(targetGroupId, { force: true }),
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
                      selectedFolderId === null
                        ? 'bg-accent/12 text-accent font-medium'
                        : 'hover:bg-surface-secondary text-foreground',
                    )}
                    type="button"
                    onClick={() => setSelectedFolderId(null)}
                  >
                    <House className="size-4 shrink-0" />
                    <span className="truncate">{targetGroup?.name ?? ''} (корень)</span>
                  </button>
                  {flatFolders.map((folder) => {
                    const isSelected = selectedFolderId === folder.id;
                    return (
                      <button
                        key={folder.id}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg py-2 pr-2.5 text-left text-sm transition-colors',
                          isSelected
                            ? 'bg-accent/12 text-accent font-medium'
                            : 'hover:bg-surface-secondary text-foreground',
                        )}
                        style={{ paddingLeft: `${0.625 + (folder.depth + 1) * 1}rem` }}
                        type="button"
                        onClick={() => setSelectedFolderId(folder.id)}
                      >
                        <Folder className="text-accent size-4 shrink-0" />
                        <span className="min-w-0 truncate">{folder.name}</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button
              isDisabled={actionsDisabled}
              variant={canMove ? 'secondary' : 'primary'}
              onPress={() => {
                if (actionsDisabled) return;
                onOpenChange(false);
                onConfirm('copy', selectedFolderId);
              }}
            >
              Скопировать
            </Button>
            {canMove ? (
              <Button
                isDisabled={actionsDisabled}
                variant="primary"
                onPress={() => {
                  if (actionsDisabled) return;
                  onOpenChange(false);
                  onConfirm('move', selectedFolderId);
                }}
              >
                Переместить
              </Button>
            ) : null}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
