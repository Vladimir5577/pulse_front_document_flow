'use client';

import { Folder, House } from '@gravity-ui/icons';
import { Button, Modal } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

import type { FileGroupFolderItem } from './api';
import { collectDescendantFolderIds } from './fileGroupUtils';

type FlatFolderOption = {
  id: number;
  name: string;
  depth: number;
  disabled: boolean;
};

type FileGroupMoveDialogProps = {
  isOpen: boolean;
  groupName: string;
  folders: readonly FileGroupFolderItem[];
  currentFolderId: number | null;
  movingFolderIds: readonly number[];
  subjectLabel: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (targetFolderId: number | null) => void;
};

export function FileGroupMoveDialog({
  isOpen,
  groupName,
  folders,
  currentFolderId,
  movingFolderIds,
  subjectLabel,
  onOpenChange,
  onConfirm,
}: FileGroupMoveDialogProps) {
  const [targetId, setTargetId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTargetId(currentFolderId === null ? null : null);
    }
  }, [currentFolderId, isOpen]);

  const forbiddenFolderIds = useMemo(() => {
    const blocked = new Set<number>();
    for (const folderId of movingFolderIds) {
      for (const descendant of collectDescendantFolderIds(folders, folderId)) {
        blocked.add(descendant);
      }
    }
    return blocked;
  }, [folders, movingFolderIds]);

  const flatFolders = useMemo<FlatFolderOption[]>(() => {
    const byParent = new Map<number | null, FileGroupFolderItem[]>();
    for (const folder of folders) {
      const list = byParent.get(folder.parentId);
      if (list) list.push(folder);
      else byParent.set(folder.parentId, [folder]);
    }
    const result: FlatFolderOption[] = [];
    const seen = new Set<number>();
    const walk = (parentId: number | null, depth: number) => {
      for (const folder of byParent.get(parentId) ?? []) {
        if (seen.has(folder.id)) continue;
        seen.add(folder.id);
        result.push({
          id: folder.id,
          name: folder.name,
          depth,
          disabled: forbiddenFolderIds.has(folder.id),
        });
        walk(folder.id, depth + 1);
      }
    };
    walk(null, 0);
    return result;
  }, [folders, forbiddenFolderIds]);

  const rootDisabled = currentFolderId === null && movingFolderIds.length === 0;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Переместить {subjectLabel}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            <p className="text-muted text-xs">Выберите папку назначения в каталоге «{groupName}».</p>
            <div className="border-border max-h-72 overflow-y-auto rounded-xl border p-1.5">
              <button
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                  targetId === null
                    ? 'bg-accent/12 text-accent font-medium'
                    : 'hover:bg-surface-secondary text-foreground',
                  rootDisabled && 'opacity-50',
                )}
                type="button"
                onClick={() => setTargetId(null)}
              >
                <House className="size-4 shrink-0" />
                <span className="truncate">{groupName} (корень)</span>
              </button>
              {flatFolders.map((folder) => {
                const isSelected = targetId === folder.id;
                const isSameCurrent = folder.id === currentFolderId && movingFolderIds.length === 0;
                const disabled = folder.disabled || isSameCurrent;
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
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              onPress={() => {
                onOpenChange(false);
                onConfirm(targetId);
              }}
            >
              Переместить сюда
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
