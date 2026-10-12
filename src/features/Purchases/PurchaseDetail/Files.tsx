'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { downloadAuthedFile } from '@/lib/download';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { uploadPurchaseFile } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail, PurchaseFile } from '@/types/features/purchases';

import { usePurchaseBindings } from '../modals/PurchaseDecisionModal/BindingDocuments';
import { PurchaseColorPicker } from '../components/PurchaseColorPicker';
import { isPurchaseContractFile, PURCHASE_CONTRACT_FILE_ACCEPT, PURCHASE_FILE_TYPE_CHOICES } from '../constants';
import { FilePreview, fileKind } from './FilePreview';

interface FilesProps {
  detail: PurchaseDetail;
  purchaseId: number;
}

export function Files({ detail, purchaseId }: FilesProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [uploadPending, setUploadPending] = useState(false);
  const [previewFile, setPreviewFile] = useState<PurchaseFile | null>(null);
  /* «Все файлы» — список целиком. Конкретный тип и фильтрует, и уходит в загрузку.
     Пока тип не выбран, подставляем тот, которого ждёт активная задача: «Договор
     и документы» не закроется без CONTRACT, а «Прочее» её не закроет. */
  const [typeFilter, setTypeFilter] = useState('ALL');
  const requiredFileType = detail.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.isActive && task.requiresFileType)?.requiresFileType ?? null;
  // Подставляем только недостающий документ: договоров и счетов может быть
  // несколько, и второй не должен появляться без явного выбора типа.
  const linkedFiles = (detail.contracts ?? []).flatMap((contract) => {
    const files = [...(contract.file != null ? [contract.file] : []), ...contract.signed];
    return files.filter((file) => !detail.files.some((own) => own.id === file.id));
  });
  const allFiles = [...detail.files, ...linkedFiles];
  const hasType = (type: string) => allFiles.some((file) => file.type.value === type);
  const requiredIsMissing = requiredFileType != null
    && !hasType(requiredFileType)
    && (requiredFileType !== 'INVOICE' || detail.actions.canBindDocuments);
  const effectiveUploadType = typeFilter === 'ALL'
    ? (requiredIsMissing ? requiredFileType : 'OTHER')
    : typeFilter;
  const visibleFiles = typeFilter === 'ALL'
    ? allFiles
    : allFiles.filter((file) => file.type.value === typeFilter);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bindings = usePurchaseBindings(purchaseId);
  const canPickColor = detail.actions.canBindDocuments && !bindings.isBusy;

  const handleUploadFile = useCallback(async (file: File | null) => {
    if (!file) {
      return;
    }
    if (effectiveUploadType === 'CONTRACT' && !isPurchaseContractFile(file.name)) {
      toast.error('Допустимые расширения: .doc, .docx');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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
          <Widget.Title>Файлы ({allFiles.length})</Widget.Title>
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
                  accept={effectiveUploadType === 'CONTRACT' ? PURCHASE_CONTRACT_FILE_ACCEPT : undefined}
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
          {allFiles.length === 0 ? (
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
                      {file.extension === 'docx' && (file.purchaseId ?? purchaseId) === purchaseId ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => router.push(`/purchases/${purchaseId}/files/${file.id}/edit`)}
                        >
                          {file.canEdit ? 'Редактировать' : 'Просмотр'}
                        </Button>
                      ) : null}
                      <button
                        type="button"
                        title="Скачать файл"
                        aria-label={`Сохранить ${file.originalName}`}
                        className="text-muted hover:text-foreground cursor-pointer"
                        onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
                      >
                        <ArrowDownToLine className="size-4" />
                      </button>
                      {file.type.value === 'INVOICE' ? (
                        <PurchaseColorPicker
                          file={file}
                          isDisabled={!canPickColor}
                          onPick={(color) => void bindings.save({ files: [{ id: file.id, color }] })}
                        />
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Widget.Content>
      </Widget>
      {previewFile ? (
        <FilePreview file={previewFile} purchaseId={purchaseId} onClose={() => setPreviewFile(null)} />
      ) : null}
    </>
  );
}
