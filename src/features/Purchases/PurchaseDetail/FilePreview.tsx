'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Input, TextField } from '@heroui/react';
import { useRef, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogPptxPreview } from '@/components/DialogPptxPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { toast } from '@/components/Toast';
import {
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentPptxFile,
  isDocumentXlsxFile,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { useAppDispatch } from '@/redux/hooks';
import { deletePurchaseFile, renamePurchaseFile } from '@/redux/purchases/purchasesThunk';
import type { PurchaseFile } from '@/types/features/purchases';

export function fileKind(file: PurchaseFile) {
  return { filename: file.extension ? `file.${file.extension}` : file.originalName };
}

export function FilePreview({
  file,
  purchaseId,
  onClose,
}: {
  file: PurchaseFile;
  /** Пусто у файла справочника, который не лежит на заявке. Переименование и удаление тогда недоступны. */
  purchaseId: number | null;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const [name, setName] = useState(file.originalName);
  const [savedName, setSavedName] = useState(file.originalName);
  const [editingName, setEditingName] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const skipBlurSave = useRef(false);

  const saveName = async () => {
    const trimmed = name.trim();
    if (purchaseId == null || !trimmed || trimmed === savedName) {
      setName(savedName);
      setEditingName(false);
      return;
    }
    try {
      await dispatch(renamePurchaseFile(purchaseId, file.id, trimmed));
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
    if (!ok || purchaseId == null) {
      return;
    }
    setDeleting(true);
    try {
      await dispatch(deletePurchaseFile(purchaseId, file.id));
      toast.success('Файл удалён');
      onClose();
    } catch {
      setDeleting(false);
    }
  };

  const kind = fileKind(file);
  const props = {
    downloadUrl: file.downloadUrl,
    filename: savedName,
    isOpen: true,
    url: file.downloadUrl,
    onOpenChange: (open: boolean) => {
      if (!open) onClose();
    },
    heading: file.canRename ? (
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
    ) : undefined,
    actions: file.canDelete ? (
      <Button size="sm" variant="outline" isPending={deleting} onPress={() => void handleDelete()}>
        <TrashBin className="size-4" />
        Удалить файл
      </Button>
    ) : undefined,
  };
  if (isDocumentImageFile(kind)) return <DialogImagePreview {...props} />;
  if (isDocumentDocxFile(kind)) return <DialogDocxPreview {...props} />;
  if (isDocumentPdfFile(kind)) return <DialogPdfPreview {...props} />;
  if (isDocumentXlsxFile(kind)) return <DialogXlsxPreview {...props} />;
  if (isDocumentPptxFile(kind)) return <DialogPptxPreview {...props} />;
  return null;
}
