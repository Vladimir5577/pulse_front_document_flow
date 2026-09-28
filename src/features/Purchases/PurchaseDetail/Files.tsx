'use client';

import { ArrowDownToLine, Eye, Pencil, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { toast } from '@/components/Toast';
import {
  canPreviewDocumentFile,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentXlsxFile,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { downloadAuthedFile } from '@/lib/download';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { deletePurchaseFile, renamePurchaseFile, uploadPurchaseFile } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail, PurchaseFile } from '@/types/features/purchases';

import { PURCHASE_FILE_TYPE_CHOICES } from '../constants';

interface FilesProps {
  detail: PurchaseDetail;
  purchaseId: number;
}

function fileKind(file: PurchaseFile) {
  return { filename: file.extension ? `file.${file.extension}` : file.originalName };
}

function PurchaseFilePreview({ file, onClose }: { file: PurchaseFile; onClose: () => void }) {
  const kind = fileKind(file);
  const props = {
    downloadUrl: file.downloadUrl,
    filename: file.originalName,
    isOpen: true,
    url: file.downloadUrl,
    onOpenChange: (open: boolean) => {
      if (!open) onClose();
    },
  };
  if (isDocumentImageFile(kind)) return <DialogImagePreview {...props} />;
  if (isDocumentDocxFile(kind)) return <DialogDocxPreview {...props} />;
  if (isDocumentPdfFile(kind)) return <DialogPdfPreview {...props} />;
  if (isDocumentXlsxFile(kind)) return <DialogXlsxPreview {...props} />;
  return null;
}

export function Files({ detail, purchaseId }: FilesProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const [uploadPending, setUploadPending] = useState(false);
  const [previewFile, setPreviewFile] = useState<PurchaseFile | null>(null);
  /* «Все файлы» — список целиком. Конкретный тип и фильтрует, и уходит в загрузку.
     Пока тип не выбран, подставляем тот, которого ждёт активная задача: «Договор
     и документы» не закроется без CONTRACT, а «Прочее» её не закроет. */
  const [typeFilter, setTypeFilter] = useState('ALL');
  const requiredFileType = detail.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.isActive && task.requiresFileType)?.requiresFileType ?? null;
  const effectiveUploadType = typeFilter === 'ALL' ? (requiredFileType || 'OTHER') : typeFilter;
  const hasContract = detail.files.some((file) => file.type.value === 'CONTRACT');
  const visibleFiles = typeFilter === 'ALL'
    ? detail.files
    : detail.files.filter((file) => file.type.value === typeFilter);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadFile = useCallback(async (file: File | null) => {
    if (!file) {
      return;
    }
    setUploadPending(true);
    try {
      await dispatch(uploadPurchaseFile(purchaseId, file, effectiveUploadType));
      toast.success('Файл загружен');
    } catch {
      // apiFetch показывает toast
    } finally {
      setUploadPending(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [dispatch, purchaseId, effectiveUploadType]);

  const handleRenameFile = useCallback(async (file: PurchaseFile) => {
    const name = await promptDialog({
      title: 'Переименовать файл',
      label: 'Имя файла',
      defaultValue: file.originalName,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (name == null) {
      return;
    }
    const trimmed = name.trim();
    if (!trimmed || trimmed === file.originalName) {
      return;
    }
    try {
      await dispatch(renamePurchaseFile(purchaseId, file.id, trimmed));
      toast.success('Имя файла изменено');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, promptDialog, purchaseId]);

  const handleDeleteFile = useCallback(async (fileId: number) => {
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchaseFile(purchaseId, fileId));
      toast.success('Файл удалён');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, purchaseId]);

  const openFile = (file: PurchaseFile) => {
    if (canPreviewDocumentFile(fileKind(file))) {
      setPreviewFile(file);
      return;
    }
    void downloadAuthedFile(file.downloadUrl, file.originalName);
  };

  return (
    <>
      <Widget id="purchase-files" className="w-full scroll-mt-4">
        <Widget.Header className="flex h-auto w-full flex-row flex-wrap items-center gap-2 py-3">
          <Widget.Title>Файлы ({detail.files.length})</Widget.Title>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <Select
              className="w-56"
              value={typeFilter}
              onChange={(next: Key | null) => setTypeFilter(next ? String(next) : 'ALL')}
              aria-label="Тип файла"
            >
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox aria-label="Тип файла">
                  <ListBox.Item id="ALL" textValue="Все файлы">
                  Все файлы
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {PURCHASE_FILE_TYPE_CHOICES.map((choice) => (
                    <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                      {choice.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            {detail.actions.canComment ? (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(event) => void handleUploadFile(event.target.files?.[0] ?? null)}
                />
                <Button size="sm" variant="secondary" isPending={uploadPending}
                  onPress={() => {
                    if (effectiveUploadType === 'CONTRACT' && hasContract) {
                      toast.error('К заявке уже прикреплён договор');
                      return;
                    }
                    fileInputRef.current?.click();
                  }}>
              Загрузить файл
                </Button>
              </>
            ) : null}
          </div>
        </Widget.Header>
        <Widget.Content>
          {detail.files.length === 0 ? (
            <div className="text-muted text-sm">Файлов нет.</div>
          ) : visibleFiles.length === 0 ? (
            <div className="text-muted text-sm">Файлов этого типа нет.</div>
          ) : (
            <ul className="space-y-2">
              {visibleFiles.map((file) => {
                const canPreview = canPreviewDocumentFile(fileKind(file));
                return (
                  <li key={file.id} className="flex items-center gap-2 text-sm">
                    <button
                      type="button"
                      className={`min-w-0 cursor-pointer truncate text-left hover:underline ${canPreview ? 'text-foreground' : 'text-accent'}`}
                      onClick={() => openFile(file)}
                    >
                      {file.originalName}
                    </button>
                    {file.type.value !== 'OTHER' ? (
                      <Chip size="sm" color="accent" variant="primary" className="shrink-0 text-white">
                        {file.type.label}
                      </Chip>
                    ) : null}
                    <span className="text-muted min-w-0 truncate text-xs">
                      {file.uploadedBy?.name ?? '—'} · {formatDateTimeHumanized(file.createdAt ?? '')}
                    </span>
                    <span className="ml-auto flex shrink-0 items-center gap-3">
                      {file.extension === 'docx' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => router.push(`/purchases/${purchaseId}/files/${file.id}/edit`)}
                        >
                          {file.canEdit ? 'Редактировать' : 'Просмотр'}
                        </Button>
                      ) : null}
                      {canPreview ? (
                        <button
                          type="button"
                          aria-label={`Просмотр ${file.originalName}`}
                          className="text-muted hover:text-foreground cursor-pointer"
                          onClick={() => setPreviewFile(file)}
                        >
                          <Eye className="size-4" />
                        </button>
                      ) : null}
                      {file.canRename ? (
                        <button
                          type="button"
                          aria-label={`Переименовать ${file.originalName}`}
                          className="text-muted hover:text-foreground cursor-pointer"
                          onClick={() => void handleRenameFile(file)}
                        >
                          <Pencil className="size-4" />
                        </button>
                      ) : null}
                      {file.canDelete ? (
                        <button
                          type="button"
                          aria-label="Удалить файл"
                          className="text-muted hover:text-danger cursor-pointer"
                          onClick={() => void handleDeleteFile(file.id)}
                        >
                          <TrashBin className="size-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Сохранить ${file.originalName}`}
                        className="text-muted hover:text-foreground cursor-pointer"
                        onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
                      >
                        <ArrowDownToLine className="size-4" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Widget.Content>
      </Widget>
      {previewFile ? (
        <PurchaseFilePreview file={previewFile} onClose={() => setPreviewFile(null)} />
      ) : null}
    </>
  );
}
