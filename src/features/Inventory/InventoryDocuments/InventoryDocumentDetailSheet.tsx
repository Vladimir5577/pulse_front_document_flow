'use client';

import { ArrowDownToLine, CircleInfo, Eye, Paperclip, TrashBin, Xmark } from '@gravity-ui/icons';
import { Button, Chip, Spinner } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { HistoryPanel } from '@/features/Inventory/InventoryHistory/HistoryPanel';
import {
  INVENTORY_HISTORY_ENTITY,
  inventoryAttachmentDownloadUrl,
  inventoryDocumentNumberLabel,
} from '@/features/Inventory/inventoryApi';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { formatDateHumanized, formatDateTime, formatFileSize } from '@/lib/utils';
import {
  clearInventoryDocumentCurrent,
  selectInventoryDocuments,
} from '@/redux/inventory/inventoryDocumentsSlice';
import { fetchInventoryDictionary } from '@/redux/inventory/inventoryDictionariesThunk';
import {
  deleteInventoryAttachment,
  deleteInventoryDocument,
  fetchInventoryDocument,
  postInventoryDocument,
  reverseInventoryDocument,
  uploadInventoryDocumentAttachment,
} from '@/redux/inventory/inventoryDocumentsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryDocumentDetail,
  InventoryDocumentLineSide,
  InventoryRoom,
  InventoryWarehouse,
} from '@/types/features/inventory';

import { DOCUMENT_STATUS_CHIP_COLORS } from './constants';
import { isAllowedScanFile, MAX_SCAN_FILE_SIZE_BYTES } from './DocumentScansPicker';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';
const DICTIONARIES_PAGE_SIZE = 100;

function formatSide(
  side: InventoryDocumentLineSide | null,
  rooms: InventoryRoom[],
  warehouses: InventoryWarehouse[],
): string {
  if (!side) {
    return '—';
  }

  const parts = [side.holder.type === 'warehouse' ? `${side.holder.name} (склад)` : side.holder.name];
  if (side.room_id != null) {
    const room = rooms.find((item) => item.id === side.room_id);
    parts.push(room ? `каб. ${room.name}` : `кабинет #${side.room_id}`);
  }
  if (side.managing_warehouse_id != null) {
    const warehouse = warehouses.find((item) => item.id === side.managing_warehouse_id);
    parts.push(warehouse ? `контур: ${warehouse.name}` : `контур #${side.managing_warehouse_id}`);
  }

  return parts.join(', ');
}

function Requisite({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-foreground text-sm">{value}</span>
    </div>
  );
}

export type InventoryDocumentDetailSheetProps = {
  documentId: number | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Карточка документа: реквизиты, строки, сканы, проведение/сторнирование. */
export function InventoryDocumentDetailSheet({
  documentId,
  isOpen,
  onOpenChange,
}: InventoryDocumentDetailSheetProps) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const { document, loading, error, posting } = useAppSelector(
    (state) => selectInventoryDocuments(state).current,
  );
  const rooms = useAppSelector((state) => state.inventoryDictionaries.rooms.items);
  const warehouses = useAppSelector((state) => state.inventoryDictionaries.warehouses.items);

  const [scanUploading, setScanUploading] = useState(false);
  const [fileActionId, setFileActionId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen && documentId != null) {
      void dispatch(fetchInventoryDocument(documentId)).catch(() => {
        // Ошибка уже показана toast-ом в apiFetch.
      });
    }
    if (!isOpen) {
      dispatch(clearInventoryDocumentCurrent());
    }
  }, [dispatch, documentId, isOpen]);

  // Кабинеты/склады для расшифровки сторон строк — из существующего слайса справочников.
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (rooms.length === 0) {
      void dispatch(fetchInventoryDictionary('rooms', { pageSize: DICTIONARIES_PAGE_SIZE }));
    }
    if (warehouses.length === 0) {
      void dispatch(fetchInventoryDictionary('warehouses', { pageSize: DICTIONARIES_PAGE_SIZE }));
    }
  }, [dispatch, isOpen, rooms.length, warehouses.length]);

  const refreshDocument = useCallback(() => {
    if (documentId != null) {
      void dispatch(fetchInventoryDocument(documentId)).catch(() => {});
    }
  }, [dispatch, documentId]);

  const handlePost = async () => {
    if (!document) {
      return;
    }
    const approved = await confirm({
      title: 'Провести документ?',
      message:
        'Остатки будут изменены, документ станет недоступен для редактирования. Исправление — только сторнированием.',
      confirmLabel: 'Провести',
    });
    if (!approved) {
      return;
    }
    await dispatch(postInventoryDocument(document.id)).catch(() => {});
  };

  const handleReverse = async () => {
    if (!document) {
      return;
    }
    const approved = await confirm({
      title: 'Сторнировать документ?',
      message:
        'Будет создан сторно-документ с зеркальными движениями. Действие нельзя отменить.',
      confirmLabel: 'Сторнировать',
      danger: true,
    });
    if (!approved) {
      return;
    }
    await dispatch(reverseInventoryDocument(document.id)).catch(() => {});
  };

  const handleDelete = async () => {
    if (!document) {
      return;
    }
    const approved = await confirm({
      title: 'Удалить черновик?',
      message: 'Черновик будет удалён без возможности восстановления.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!approved) {
      return;
    }
    try {
      await dispatch(deleteInventoryDocument(document.id));
      onOpenChange(false);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    }
  };

  const handleDownload = async (fileId: number, filename: string) => {
    setFileActionId(fileId);
    try {
      await downloadAuthedFile(inventoryAttachmentDownloadUrl(fileId), filename);
    } catch {
      // Ошибка уже показана toast-ом в apiFetch.
    } finally {
      setFileActionId(null);
    }
  };

  const handleOpenInline = async (fileId: number) => {
    setFileActionId(fileId);
    try {
      const blob = await fetchAuthedBlob(inventoryAttachmentDownloadUrl(fileId, true));
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank', 'noopener');
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch {
      // Ошибка уже показана toast-ом в apiFetch.
    } finally {
      setFileActionId(null);
    }
  };

  const handleScanAdd = async (files: File[]) => {
    if (!document) {
      return;
    }
    const invalid = files.filter(
      (file) => !isAllowedScanFile(file) || file.size > MAX_SCAN_FILE_SIZE_BYTES,
    );
    if (invalid.length > 0) {
      toast.error('Файл не подходит', {
        description: 'Сканы принимаются в форматах PDF, JPEG и PNG, до 20 МБ.',
      });
      return;
    }

    setScanUploading(true);
    try {
      for (const file of files) {
        try {
          await dispatch(uploadInventoryDocumentAttachment(document.id, file));
        } catch {
          // Ошибка уже показана toast-ом (inventoryErrorMessage) — продолжаем очередь.
        }
      }
      refreshDocument();
    } finally {
      setScanUploading(false);
    }
  };

  const handleScanDelete = async (fileId: number) => {
    if (!document) {
      return;
    }
    const approved = await confirm({
      title: 'Удалить скан?',
      message: 'Файл будет удалён из черновика.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!approved) {
      return;
    }
    try {
      await dispatch(deleteInventoryAttachment(document.id, fileId));
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    }
  };

  const renderContent = (doc: InventoryDocumentDetail) => {
    const isDraft = doc.status.value === 'draft';
    const isPosted = doc.status.value === 'posted';
    const busy = posting || scanUploading;

    return (
      <div className="flex w-full flex-col gap-5">
        {isPosted ? (
          <p className="border-warning text-warning flex items-start gap-2 rounded-xl border px-3 py-2 text-sm">
            <CircleInfo className="mt-0.5 size-4 shrink-0" />
            Документ проведён и заморожен; исправление — только сторнированием.
          </p>
        ) : null}
        {doc.status.value === 'reversed' ? (
          <p className="border-danger text-danger flex items-start gap-2 rounded-xl border px-3 py-2 text-sm">
            <CircleInfo className="mt-0.5 size-4 shrink-0" />
            Документ сторнирован. Движения отменены зеркальным сторно-документом.
          </p>
        ) : null}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Requisite label="Тип" value={doc.type.label} />
          <Requisite label="Номер" value={inventoryDocumentNumberLabel(doc.number)} />
          <Requisite label="Дата документа" value={formatDateHumanized(doc.doc_date)} />
          <Requisite label="Автор" value={doc.created_by?.fullName ?? '—'} />
          <Requisite label="Создан" value={formatDateTime(doc.created_at)} />
          <Requisite
            label="Проведён"
            value={
              doc.posted_at
                ? `${formatDateTime(doc.posted_at)}${doc.posted_by ? `, ${doc.posted_by.fullName}` : ''}`
                : '—'
            }
          />
          {doc.external_number ? (
            <Requisite label="Номер УПД" value={doc.external_number} />
          ) : null}
          {doc.external_date ? (
            <Requisite label="Дата УПД" value={formatDateHumanized(doc.external_date)} />
          ) : null}
          {doc.supplier_name ? <Requisite label="Поставщик" value={doc.supplier_name} /> : null}
          {doc.supplier_inn ? <Requisite label="ИНН поставщика" value={doc.supplier_inn} /> : null}
          {doc.basis_type ? <Requisite label="Основание" value={doc.basis_type.name} /> : null}
          {doc.reason ? <Requisite label="Причина" value={doc.reason} /> : null}
          {doc.reverses_document_id != null ? (
            <Requisite label="Сторнирует документ" value={`#${doc.reverses_document_id}`} />
          ) : null}
        </section>

        {doc.comment ? (
          <p className="text-muted text-sm">Комментарий: {doc.comment}</p>
        ) : null}

        <section className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">
            Строки ({doc.lines.length})
          </h3>
          {doc.lines.length === 0 ? (
            <p className="text-muted text-sm">Строк нет.</p>
          ) : (
            <ul className="border-border divide-border divide-y rounded-xl border">
              {doc.lines.map((line, index) => (
                <li key={line.id} className="flex flex-col gap-1 px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-foreground min-w-0 truncate text-sm font-medium">
                      {index + 1}. {line.nomenclature.name}
                    </span>
                    <span className="text-foreground shrink-0 text-sm tabular-nums">
                      {line.quantity} {line.nomenclature.unit.label}
                      {line.price ? ` × ${line.price}` : ''}
                    </span>
                  </div>
                  <div className="text-muted grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                    <span>Откуда: {formatSide(line.from, rooms, warehouses)}</span>
                    <span>Куда: {formatSide(line.to, rooms, warehouses)}</span>
                  </div>
                  {line.note ? (
                    <span className="text-muted text-xs">Примечание: {line.note}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">
            Сканы ({doc.files.length})
          </h3>
          {doc.files.length === 0 ? (
            <p className="text-muted text-sm">Сканов нет.</p>
          ) : (
            <ul className="border-border divide-border divide-y rounded-xl border">
              {doc.files.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-foreground flex min-w-0 items-center gap-2 text-sm">
                    <Paperclip className="text-muted size-4 shrink-0" />
                    <span className="truncate">{file.filename}</span>
                    <span className="text-muted shrink-0 text-xs">
                      ({formatFileSize(file.size_bytes)})
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Button
                      isIconOnly
                      aria-label={`Открыть ${file.filename}`}
                      isDisabled={fileActionId === file.id}
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleOpenInline(file.id)}
                    >
                      <Eye className="size-4" />
                    </Button>
                    <Button
                      isIconOnly
                      aria-label={`Скачать ${file.filename}`}
                      isDisabled={fileActionId === file.id}
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleDownload(file.id, file.filename)}
                    >
                      <ArrowDownToLine className="size-4" />
                    </Button>
                    {isDraft ? (
                      <Button
                        isIconOnly
                        aria-label={`Удалить ${file.filename}`}
                        isDisabled={busy}
                        size="sm"
                        variant="ghost"
                        onPress={() => void handleScanDelete(file.id)}
                      >
                        <TrashBin className="text-danger size-4" />
                      </Button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {isDraft ? (
            <AttachmentAddZone
              disabled={busy}
              isUploading={scanUploading}
              onAttachmentAdd={handleScanAdd}
            />
          ) : null}
          {isDraft && (doc.type.value === 'receipt_upd' || doc.type.value === 'writeoff') ? (
            <p className="text-warning text-xs">
              Без скана документ нельзя будет провести (PDF, JPEG или PNG, до 20 МБ).
            </p>
          ) : null}
        </section>

        {/* Журнал: кто и когда провёл или сторнировал. У проведённого документа это
            единственный способ понять историю — сам он уже неизменяем. */}
        <HistoryPanel entityId={doc.id} entityType={INVENTORY_HISTORY_ENTITY.DOCUMENT} />
      </div>
    );
  };

  const sheetTitle = document
    ? `${document.type.label} ${inventoryDocumentNumberLabel(document.number)}`
    : 'Документ';

  return (
    <Sheet isOpen={isOpen} placement="right" onOpenChange={onOpenChange}>
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  {sheetTitle}
                </Sheet.Heading>
                {document ? (
                  <Chip
                    color={DOCUMENT_STATUS_CHIP_COLORS[document.status.value]}
                    size="sm"
                    variant="soft"
                  >
                    {document.status.label}
                  </Chip>
                ) : null}
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {loading && !document ? (
                <div className="flex justify-center py-16">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : null}
              {!loading && error ? (
                <p className="text-danger text-sm">Не удалось загрузить документ: {error}</p>
              ) : null}
              {document ? renderContent(document) : null}
            </Sheet.Body>

            {document && (document.status.value !== 'reversed') ? (
              <Sheet.Footer className="flex shrink-0 flex-col gap-2 border-t border-separator px-4 py-4 sm:flex-row sm:justify-end sm:px-6">
                {document.status.value === 'draft' ? (
                  <>
                    <Button
                      className="w-full sm:w-auto"
                      isDisabled={posting}
                      type="button"
                      variant="tertiary"
                      onPress={() => void handleDelete()}
                    >
                      Удалить черновик
                    </Button>
                    <Button
                      className="w-full sm:w-auto"
                      isDisabled={posting}
                      type="button"
                      variant="primary"
                      onPress={() => void handlePost()}
                    >
                      {posting ? <Spinner size="sm" color="accent" /> : null}
                      Провести
                    </Button>
                  </>
                ) : null}
                {document.status.value === 'posted' ? (
                  <Button
                    className="w-full sm:w-auto"
                    isDisabled={posting}
                    type="button"
                    variant="secondary"
                    onPress={() => void handleReverse()}
                  >
                    {posting ? <Spinner size="sm" color="accent" /> : null}
                    Сторнировать
                  </Button>
                ) : null}
              </Sheet.Footer>
            ) : null}
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
