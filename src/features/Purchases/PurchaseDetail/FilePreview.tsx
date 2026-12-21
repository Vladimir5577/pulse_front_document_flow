'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Input, TextField } from '@heroui/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import {
  DialogFilesPreviewer,
  type FilePreviewKind,
  type PreviewFileItem,
} from '@/components/DialogFilesPreviewer';
import { toast } from '@/components/Toast';
import { getDocumentFilePreviewKind } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { useAppDispatch } from '@/redux/hooks';
import { deletePurchaseFile, renamePurchaseFile } from '@/redux/purchases/purchasesThunk';
import type { PurchaseFile } from '@/types/features/purchases';

export function fileKind(file: PurchaseFile) {
  return { filename: file.extension ? `file.${file.extension}` : file.originalName };
}

function purchaseFilePreviewKind(file: PurchaseFile): FilePreviewKind {
  const ext = (file.extension || file.originalName.split('.').pop() || '').toLowerCase();
  if (ext === 'mp3') return 'audio';
  return getDocumentFilePreviewKind(fileKind(file)) ?? 'unsupported';
}

export function FilePreview({
  file,
  files,
  purchaseId,
  onClose,
  onFileChange,
}: {
  file: PurchaseFile;
  /** Список файлов для перелистывания; если не передан, открывается один `file`. */
  files?: readonly PurchaseFile[];
  /** Пусто у файла справочника, который не лежит на заявке. Переименование и удаление тогда недоступны. */
  purchaseId: number | null;
  onClose: () => void;
  onFileChange?: (next: PurchaseFile) => void;
}) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const [internalFileId, setInternalFileId] = useState(file.id);

  useEffect(() => {
    setInternalFileId(file.id);
  }, [file.id]);

  const resolvedFiles = useMemo<readonly PurchaseFile[]>(() => {
    if (!files || files.length === 0) return [file];
    const targetId = onFileChange ? file.id : internalFileId;
    if (files.some((item) => item.id === targetId)) return files;
    return [file];
  }, [file, files, internalFileId, onFileChange]);

  const currentFileId = onFileChange ? file.id : internalFileId;
  const activeIndex = Math.max(
    0,
    resolvedFiles.findIndex((item) => item.id === currentFileId),
  );
  const activeFile = resolvedFiles[activeIndex] ?? file;
  const effectivePurchaseId = activeFile.purchaseId ?? purchaseId;

  const [name, setName] = useState(activeFile.originalName);
  const [savedName, setSavedName] = useState(activeFile.originalName);
  const [editingName, setEditingName] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const skipBlurSave = useRef(false);

  useEffect(() => {
    setName(activeFile.originalName);
    setSavedName(activeFile.originalName);
    setEditingName(false);
    setDeleting(false);
    skipBlurSave.current = false;
  }, [activeFile.id, activeFile.originalName]);

  const saveName = async () => {
    const trimmed = name.trim();
    if (effectivePurchaseId == null || !trimmed || trimmed === savedName) {
      setName(savedName);
      setEditingName(false);
      return;
    }
    try {
      await dispatch(renamePurchaseFile(effectivePurchaseId, activeFile.id, trimmed));
      setSavedName(trimmed);
      setName(trimmed);
      setEditingName(false);
      toast.success('Имя файла изменено');
    } catch {
      setName(savedName);
      setEditingName(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok || effectivePurchaseId == null) {
      return;
    }
    setDeleting(true);
    try {
      await dispatch(deletePurchaseFile(effectivePurchaseId, activeFile.id));
      toast.success('Файл удалён');
      onClose();
    } catch {
      setDeleting(false);
    }
  };

  const activeHeading = activeFile.canRename ? (
    <span className={`flex min-w-0 items-center gap-1.5 ${editingName ? 'w-full' : ''}`}>
      {editingName ? (
        <TextField aria-label="Имя файла" className="min-w-0 flex-1">
          <Input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              if (skipBlurSave.current) {
                skipBlurSave.current = false;
                setEditingName(false);
                return;
              }
              void saveName();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
              if (event.key === 'Escape') {
                event.stopPropagation();
                skipBlurSave.current = true;
                setName(savedName);
                event.currentTarget.blur();
              }
            }}
          />
        </TextField>
      ) : (
        <>
          <span className="min-w-0 truncate">{savedName}</span>
          <button
            type="button"
            aria-label="Переименовать"
            title="Переименовать файл"
            className="text-muted hover:text-foreground shrink-0 cursor-pointer"
            onClick={() => {
              setName(savedName);
              setEditingName(true);
            }}
          >
            <Pencil className="size-4" />
          </button>
        </>
      )}
    </span>
  ) : undefined;

  const activeActions = activeFile.canDelete ? (
    <Button size="sm" variant="outline" isPending={deleting} onPress={() => void handleDelete()}>
      <TrashBin className="size-4" />
      Удалить файл
    </Button>
  ) : undefined;

  const previewItems: PreviewFileItem[] = resolvedFiles.map((item) => {
    const isActive = item.id === activeFile.id;
    return {
      id: item.id,
      kind: purchaseFilePreviewKind(item),
      filename: isActive ? savedName : item.originalName,
      url: item.downloadUrl,
      downloadUrl: item.downloadUrl,
      heading: isActive ? activeHeading : undefined,
      actions: isActive ? activeActions : undefined,
    };
  });

  return (
    <DialogFilesPreviewer
      activeIndex={activeIndex}
      files={previewItems}
      isOpen
      onActiveIndexChange={(nextIndex) => {
        const nextFile = resolvedFiles[nextIndex];
        if (!nextFile) return;
        if (onFileChange) {
          onFileChange(nextFile);
        } else {
          setInternalFileId(nextFile.id);
        }
      }}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    />
  );
}
