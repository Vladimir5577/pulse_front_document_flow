'use client';

import { ArrowDownToLine, File, FileLetterP, FileLetterW, FileLetterX, TrashBin } from '@gravity-ui/icons';
import { Button, Skeleton, Spinner } from '@heroui/react';
import { useCallback, useEffect } from 'react';

import { AttachmentAddZone } from '@/components/Attachments';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetInventoryUpdDetail } from '@/redux/inventory/inventorySlice';
import {
  deleteInventoryUpdFile,
  downloadInventoryUpdFile,
  fetchInventoryUpd,
  uploadInventoryUpdFile,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryUpdFile } from '@/types/features/inventory';

import { InventoryOrgPathCell } from '../components/InventoryOrgPathCell';
import { InventorySheet } from '../components/InventorySheet';
import { formatFileSize } from '../utils';
import { InventoryUpdDetailRow } from './InventoryUpdDetailRow';

type InventoryUpdCardProps = {
  updId: number | null;
  canManage: boolean;
  onOpenChange: (open: boolean) => void;
  onShowItems: (updId: number) => void;
};

/** Иконка по типу: pdf, word и excel узнаваемы с одного взгляда, остальное общим листом. */
function FileGlyph({ file }: { file: InventoryUpdFile }) {
  const extension = file.filename.split('.').pop()?.toLowerCase() ?? '';

  if (file.contentType === 'application/pdf' || extension === 'pdf') {
    return <FileLetterP className="text-danger size-5 shrink-0" aria-hidden />;
  }
  if (extension === 'doc' || extension === 'docx') {
    return <FileLetterW className="text-accent size-5 shrink-0" aria-hidden />;
  }
  if (extension === 'xls' || extension === 'xlsx') {
    return <FileLetterX className="text-emerald-600 size-5 shrink-0" aria-hidden />;
  }

  return <File className="text-muted size-5 shrink-0" aria-hidden />;
}

export function InventoryUpdCard({
  updId,
  canManage,
  onOpenChange,
  onShowItems,
}: InventoryUpdCardProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const { updDetail, updFiles, updDetailLoading, updFileBusy } = useAppSelector(
    (state) => state.inventory,
  );

  useEffect(() => {
    if (updId === null) {
      dispatch(resetInventoryUpdDetail());
      return;
    }
    void dispatch(fetchInventoryUpd(updId));
  }, [dispatch, updId]);

  const handleUpload = useCallback(
    async (files: File[]) => {
      if (updId === null) return;

      // Файлы льём по одному: у бэкенда один эндпоинт на файл, а параллельный залп
      // из десяти вкладок скана ничего не ускорит — упрёмся в тот же канал.
      // Карточку перечитываем один раз в конце, а не после каждого файла.
      try {
        for (const file of files) {
          await dispatch(uploadInventoryUpdFile(updId, file));
        }
        toast.success(files.length > 1 ? 'Файлы загружены' : 'Файл загружен');
      } catch {
        // apiFetch уже показал тост с причиной отказа
      } finally {
        await dispatch(fetchInventoryUpd(updId));
      }
    },
    [dispatch, updId],
  );

  const handleDownload = useCallback(
    async (file: InventoryUpdFile) => {
      if (updId === null) return;
      try {
        await downloadInventoryUpdFile(updId, file);
      } catch {
        // apiFetch уже показал тост с причиной отказа
      }
    },
    [updId],
  );

  const handleDeleteFile = useCallback(
    async (file: InventoryUpdFile) => {
      if (updId === null) return;

      const ok = await confirmDialog({
        title: 'Удалить файл?',
        message: `«${file.filename}» будет удалён из документа и из хранилища. Восстановить его будет нельзя.`,
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteInventoryUpdFile(updId, file.id));
        toast.success('Файл удалён');
      } catch {
        // apiFetch уже показал тост с причиной отказа
      }
    },
    [confirmDialog, dispatch, updId],
  );

  const isReady = updDetail !== null && updDetail.id === updId;

  return (
    <InventorySheet
      isOpen={updId !== null}
      title={isReady ? updDetail.label : 'Документ поступления'}
      onOpenChange={onOpenChange}
    >
      <div className="flex flex-col gap-4">
        {!isReady && updDetailLoading ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-5 w-full rounded" />
            ))}
          </div>
        ) : null}

        {isReady ? (
          <>
            <div className="shrink-0">
              <InventoryUpdDetailRow label="Номер" value={updDetail.number} />
              <InventoryUpdDetailRow label="Дата" value={formatDate(updDetail.date)} />
              <InventoryUpdDetailRow label="Поставщик" value={updDetail.supplier ?? '—'} />
              <InventoryUpdDetailRow
                label="Организация"
                value={(
                  <InventoryOrgPathCell
                    path={updDetail.organization.path}
                    name={updDetail.organization.name}
                  />
                )}
              />
              <InventoryUpdDetailRow
                label="Позиций по документу"
                value={(
                  <span className="flex flex-wrap items-center gap-2">
                    {updDetail.itemsCount ?? 0}
                    {(updDetail.itemsCount ?? 0) > 0 ? (
                      <Button
                        variant="tertiary"
                        size="sm"
                        onPress={() => onShowItems(updDetail.id)}
                      >
                        Показать
                      </Button>
                    ) : null}
                  </span>
                )}
              />
              <InventoryUpdDetailRow
                label="Заведён"
                value={formatDateTimeHumanized(updDetail.createdAt)}
              />
            </div>

            <div className="flex shrink-0 flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  Файлы
                  {updFiles.length > 0 ? ` (${updFiles.length})` : ''}
                </p>
                {updFileBusy ? <Spinner size="sm" color="accent" /> : null}
              </div>

              {updFiles.length === 0 ? (
                <p className="text-muted text-sm">
                  Файлов нет. Прикрепите скан, pdf или фотографию документа.
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {updFiles.map((file) => (
                    <li
                      key={file.id}
                      className="border-border flex items-center gap-2 rounded-lg border p-2"
                    >
                      <FileGlyph file={file} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm" title={file.filename}>
                          {file.filename}
                        </span>
                        <span className="text-muted text-xs">
                          {formatFileSize(file.sizeBytes)}
                        </span>
                      </span>
                      <ButtonIcon
                        label={`Скачать ${file.filename}`}
                        size="sm"
                        variant="ghost"
                        isDisabled={updFileBusy}
                        onPress={() => void handleDownload(file)}
                      >
                        <ArrowDownToLine className="size-4" />
                      </ButtonIcon>
                      {canManage ? (
                        <ButtonIcon
                          label={`Удалить ${file.filename}`}
                          size="sm"
                          variant="ghost"
                          isDisabled={updFileBusy}
                          onPress={() => void handleDeleteFile(file)}
                        >
                          <TrashBin className="size-4" />
                        </ButtonIcon>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {canManage ? (
                <AttachmentAddZone
                  isUploading={updFileBusy}
                  onAttachmentAdd={handleUpload}
                />
              ) : null}

              <p className="text-muted text-xs">
                Принимаются pdf, docx, xlsx и изображения, не больше 25 МБ на файл.
              </p>
            </div>
          </>
        ) : null}
      </div>
    </InventorySheet>
  );
}
