'use client';

import { ArrowDownToLine, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useRef, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { deletePurchaseFile, uploadPurchaseFile } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail } from '@/types/features/purchases';

import { PURCHASE_FILE_TYPE_CHOICES } from '../constants';

interface FilesProps {
  detail: PurchaseDetail;
  purchaseId: number;
}

export function Files({ detail, purchaseId }: FilesProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const [uploadPending, setUploadPending] = useState(false);
  /* «Все файлы» — список целиком. Конкретный тип и фильтрует, и уходит в загрузку.
     Пока тип не выбран, подставляем тот, которого ждёт активная задача: «Договор
     и документы» не закроется без CONTRACT, а «Прочее» её не закроет. */
  const [typeFilter, setTypeFilter] = useState('ALL');
  const requiredFileType = detail.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.isActive && task.requiresFileType)?.requiresFileType ?? null;
  const effectiveUploadType = typeFilter === 'ALL' ? (requiredFileType || 'OTHER') : typeFilter;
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

  return (
    <Widget className="w-full">
      <Widget.Header className="flex h-auto flex-row flex-wrap items-center justify-between gap-2 py-3">
        <Widget.Title>Файлы ({detail.files.length})</Widget.Title>
        <div className="flex flex-wrap items-center gap-2">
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
              onPress={() => fileInputRef.current?.click()}>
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
            {visibleFiles.map((file) => (
              <li key={file.id} className="flex items-center gap-2 text-sm">
                <button
                  type="button"
                  className="flex items-center gap-1.5 text-accent hover:underline"
                  onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
                >
                  <ArrowDownToLine className="size-4" />
                  {file.originalName}
                </button>
                {file.type.value !== 'OTHER' ? (
                  <Chip size="sm" color="accent" variant="primary" className="text-white">
                    {file.type.label}
                  </Chip>
                ) : null}
                <span className="text-muted text-xs">
                  {file.uploadedBy?.name ?? '—'} · {formatDateTimeHumanized(file.createdAt ?? '')}
                </span>
                {file.canDelete ? (
                  <button
                    type="button"
                    aria-label="Удалить файл"
                    className="text-muted hover:text-danger"
                    onClick={() => void handleDeleteFile(file.id)}
                  >
                    <TrashBin className="size-4" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Widget.Content>
    </Widget>
  );
}
