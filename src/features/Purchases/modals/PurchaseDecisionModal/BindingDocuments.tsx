'use client';

import { ArrowDownToLine, Xmark } from '@gravity-ui/icons';
import { Button, Checkbox } from '@heroui/react';
import { useCallback, useRef, useState, type ReactNode } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { useConfirm } from '@/components/Dialog';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { PurchaseColorPicker } from '@/features/Purchases/components/PurchaseColorPicker';
import { PURCHASE_CONTRACT_FILE_ACCEPT } from '@/features/Purchases/constants';
import { FilePreview, fileKind } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { downloadAuthedFile } from '@/lib/download';
import { useAppDispatch } from '@/redux/hooks';
import {
  deletePurchaseFile,
  savePurchaseBindings,
  syncPurchaseDetail,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseBindingsPayload,
  PurchaseDetail,
  PurchaseFile,
  PurchaseItem,
} from '@/types/features/purchases';

/**
 * Раскладка позиций заявки по счетам и договорам.
 *
 * Счёт и договор выбирают в строке явно, даже если документ один.
 * Каждая правка сохраняется сразу — закрытая модалка раскладку не теряет.
 */

const filesOfType = (purchase: PurchaseDetail, type: string): PurchaseFile[] =>
  purchase.files.filter((file) => file.type.value === type);

/** Свои договоры и те, что прикреплены ссылкой. Одна и та же строка не дублируется. */
const contractDocuments = (purchase: PurchaseDetail): PurchaseFile[] => {
  const local = filesOfType(purchase, 'CONTRACT');
  const ids = new Set(local.map((file) => file.id));
  const linked = (purchase.contracts ?? []).flatMap((contract) => (
    contract.file != null && !ids.has(contract.file.id) ? [contract.file] : []
  ));

  return [...local, ...linked];
};

/** Файл уже в справочнике. Неподтверждённый договор заявки сюда не входит. */
const confirmedContractFileIds = (purchase: PurchaseDetail): Set<number> => new Set(
  (purchase.contracts ?? []).flatMap((contract) => (
    contract.status.value !== 'DRAFT' && contract.file != null ? [contract.file.id] : []
  )),
);

/** Договор этой заявки, которого ещё нет в справочнике. Утверждённый скан не требует. */
const unapprovedContracts = (purchase: PurchaseDetail): PurchaseFile[] => {
  const approvedIds = confirmedContractFileIds(purchase);

  return filesOfType(purchase, 'CONTRACT').filter((file) => !approvedIds.has(file.id));
};

const signedCovers = (purchase: PurchaseDetail, file: PurchaseFile, onlyOne: boolean): boolean => {
  const signed = filesOfType(purchase, 'SIGNED_CONTRACT');
  if (signed.some((scan) => scan.contractFileId === file.id)) {
    return true;
  }

  return onlyOne && signed.some((scan) => scan.contractFileId == null);
};

/** Все позиции на складе или сняты: договор и счёт для закрытия шага не нужны. */
export function purchaseNothingToBuy(
  purchase: PurchaseDetail,
  draft?: Record<number, { included: boolean; inStock: boolean }>,
): boolean {
  if (purchase.items.length === 0) {
    return false;
  }

  return purchase.items.every((item) => {
    const row = item.id != null ? draft?.[item.id] : undefined;
    const excluded = row != null ? !row.included : item.excluded;
    const inStock = row != null ? row.inStock : item.inStock;

    return excluded || inStock;
  });
}

/** Чего не хватает, чтобы закрыть шаг «счета». Зеркалит PurchaseDocumentBinding::assertComplete на бэке. */
export function purchaseBindingGaps(
  purchase: PurchaseDetail,
  draft?: Record<number, { included: boolean; inStock: boolean }>,
): string | null {
  const toBuy = purchase.items.filter((item) => {
    const row = item.id != null ? draft?.[item.id] : undefined;
    const excluded = row != null ? !row.included : item.excluded;
    const inStock = row != null ? row.inStock : item.inStock;

    return !excluded && !inStock;
  });
  if (toBuy.length === 0) {
    return null;
  }
  if (filesOfType(purchase, 'INVOICE').length === 0) {
    return 'Прикрепите счёт или отметьте «На складе» или «Не закупать».';
  }
  const withoutInvoice = toBuy.filter((item) => item.invoiceFileId == null).length;
  if (withoutInvoice > 0) {
    return `Позиций без счёта: ${withoutInvoice}. Укажите счёт или отметьте «На складе» или «Не закупать».`;
  }
  // Быстрая заявка идёт без договора: шаг «Счёт» закрывает один счёт.
  if (purchase.createdAs.value === 'FAST') {
    return null;
  }
  const contractCount = purchase.contracts?.length ?? 0;
  if (contractCount > 0) {
    const withoutContract = toBuy.filter((item) => item.contractId == null).length;
    if (withoutContract > 0) {
      return `Позиций без договора: ${withoutContract}.`;
    }
  }

  const pending = unapprovedContracts(purchase);
  if (pending.length > 0) {
    const missing = pending.some((file) => !signedCovers(purchase, file, pending.length === 1));
    return missing ? 'Прикрепите подписанные договоры ко всем договорам.' : null;
  }

  if ((purchase.contracts ?? []).length > 0 || filesOfType(purchase, 'SIGNED_CONTRACT').length > 0) {
    return null;
  }

  return 'Прикрепите подписанные договоры ко всем договорам.';
}

/** Действия раскладки: одна правка за раз, пока идёт запрос — элементы заблокированы. */
export function usePurchaseBindings(purchaseId: number | undefined) {
  const dispatch = useAppDispatch();
  const [pending, setPending] = useState(0);
  // Правки идут строго по очереди: две одновременные записи одной заявки
  // сервер отклоняет, а поздний ответ затёр бы более свежий.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback((action: () => Promise<unknown>) => {
    setPending((count) => count + 1);
    const next = queue.current
      .then(action)
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setPending((count) => count - 1));
    queue.current = next;

    return next;
  }, []);
  const isBusy = pending > 0;

  const save = useCallback(
    (payload: PurchaseBindingsPayload) =>
      purchaseId == null ? Promise.resolve() : run(() => dispatch(savePurchaseBindings(purchaseId, payload))),
    [dispatch, purchaseId, run],
  );

  const upload = useCallback(
    (files: File[], type: 'INVOICE' | 'CONTRACT' | 'SIGNED_CONTRACT', contractFileId?: number) =>
      purchaseId == null
        ? Promise.resolve()
        : run(async () => {
          for (const file of files) {
            await dispatch(uploadPurchaseFile(purchaseId, file, type, syncPurchaseDetail, contractFileId));
          }
        }),
    [dispatch, purchaseId, run],
  );

  const remove = useCallback(
    (fileId: number) =>
      purchaseId == null ? Promise.resolve() : run(() => dispatch(deletePurchaseFile(purchaseId, fileId, syncPurchaseDetail))),
    [dispatch, purchaseId, run],
  );

  return { isBusy, save, upload, remove };
}

type Bindings = ReturnType<typeof usePurchaseBindings>;

interface DocumentsProps {
  purchase: PurchaseDetail;
  bindings: Bindings;
  isDisabled: boolean;
  /** Договор прикладывают до рецензий; на шаге счетов — только смотреть. */
  canAddContract: boolean;
}

/** Счета и договоры. Подписанный скан крепится к конкретному договору. */
export function PurchaseBindingDocuments({ purchase, bindings, isDisabled, canAddContract }: DocumentsProps) {
  const confirmDialog = useConfirm();
  const disabled = isDisabled || bindings.isBusy;
  const [previewFile, setPreviewFile] = useState<PurchaseFile | null>(null);

  const openFile = (file: PurchaseFile) => {
    if (canPreviewDocumentFile(fileKind(file))) {
      setPreviewFile(file);
      return;
    }
    void downloadAuthedFile(file.downloadUrl, file.originalName);
  };

  const handleRemove = async (file: PurchaseFile) => {
    const ok = await confirmDialog({
      title: `Удалить «${file.originalName}»?`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (ok) {
      await bindings.remove(file.id);
    }
  };

  const fileName = (file: PurchaseFile) => (
    <button
      type="button"
      className="text-foreground min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline"
      title={file.originalName}
      onClick={() => openFile(file)}
    >
      {file.originalName}
    </button>
  );

  const downloadButton = (file: PurchaseFile) => (
    <button
      type="button"
      title="Скачать файл"
      aria-label={`Сохранить ${file.originalName}`}
      className="text-muted hover:text-foreground shrink-0 cursor-pointer"
      onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
    >
      <ArrowDownToLine className="size-4" />
    </button>
  );

  const removeButton = (file: PurchaseFile, allowed = file.canDelete) => allowed ? (
    <Button
      isIconOnly
      size="sm"
      variant="ghost"
      aria-label={`Удалить ${file.originalName}`}
      isDisabled={disabled}
      onPress={() => void handleRemove(file)}
    >
      <Xmark className="size-3" />
    </Button>
  ) : null;

  const attachSigned = (contractId?: number) => (
    <AttachmentAddZone
      disabled={disabled}
      variant="trigger"
      onAttachmentAdd={(added) => void bindings.upload(added, 'SIGNED_CONTRACT', contractId)}
    >
      <Button size="sm" variant="secondary" isDisabled={disabled}>
        Прикрепить подписанные
      </Button>
    </AttachmentAddZone>
  );

  const contracts = filesOfType(purchase, 'CONTRACT');
  /** Файл утверждённого договора: он уже в справочнике, к нему ничего не добавить и не удалить. */
  const approvedFileIds = confirmedContractFileIds(purchase);
  const linkedOnly = (purchase.contracts ?? []).filter(
    (contract) => contract.file == null || !contracts.some((file) => file.id === contract.file?.id),
  );
  const signed = filesOfType(purchase, 'SIGNED_CONTRACT');
  const looseSigned = signed.filter((file) => file.contractFileId == null);
  const invoices = filesOfType(purchase, 'INVOICE');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <span className="text-foreground text-sm font-semibold">Счета</span>
        {invoices.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {invoices.map((file) => (
              <li key={file.id} className="flex items-center gap-2">
                <PurchaseColorPicker
                  file={file}
                  isDisabled={disabled}
                  onPick={(color) => void bindings.save({ files: [{ id: file.id, color }] })}
                />
                {fileName(file)}
                {removeButton(file)}
              </li>
            ))}
          </ul>
        ) : null}
        <AttachmentAddZone
          disabled={disabled}
          variant="trigger"
          onAttachmentAdd={(added) => void bindings.upload(added, 'INVOICE')}
        >
          <Button size="sm" variant="secondary" isDisabled={disabled}>
            Прикрепить счёт
          </Button>
        </AttachmentAddZone>
      </div>

      {purchase.createdAs.value === 'FAST' ? null : (
        <div className="flex flex-col gap-2">
          <span className="text-foreground text-sm font-semibold">Договоры</span>
          {contracts.length > 0 || linkedOnly.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {contracts.map((contract) => {
                const isNew = !approvedFileIds.has(contract.id);

                return (
                  <li key={contract.id} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {fileName(contract)}
                      {downloadButton(contract)}
                      {isNew ? removeButton(contract, true) : null}
                      {isNew ? attachSigned(contract.id) : null}
                    </div>
                    {signed
                      .filter((file) => file.contractFileId === contract.id)
                      .map((file) => (
                        <div key={file.id} className="flex items-center gap-2 pl-4">
                          {fileName(file)}
                          {downloadButton(file)}
                          {isNew ? removeButton(file, true) : null}
                        </div>
                      ))}
                  </li>
                );
              })}
              {linkedOnly.map((contract) => (
                <li key={`linked-${contract.id}`} className="flex flex-col gap-1">
                  {contract.file != null ? (
                    <div className="flex items-center gap-2">
                      {fileName(contract.file)}
                      {downloadButton(contract.file)}
                    </div>
                  ) : (
                    <span className="min-w-0 truncate text-sm" title={contract.name}>{contract.name}</span>
                  )}
                  {contract.signed.map((file) => (
                    <div key={file.id} className="flex items-center gap-2 pl-4">
                      {fileName(file)}
                      {downloadButton(file)}
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          ) : attachSigned()}
          {looseSigned.map((file) => (
            <div key={file.id} className="flex items-center gap-2">
              {fileName(file)}
              {downloadButton(file)}
              {removeButton(file)}
            </div>
          ))}
          {canAddContract ? (
            <AttachmentAddZone
              accept={PURCHASE_CONTRACT_FILE_ACCEPT}
              disabled={disabled}
              variant="trigger"
              onAttachmentAdd={(added) => void bindings.upload(added, 'CONTRACT')}
            >
              <Button size="sm" variant="secondary" isDisabled={disabled}>
              Прикрепить договор
              </Button>
            </AttachmentAddZone>
          ) : null}
        </div>
      )}
      {previewFile != null && purchase.id != null ? (
        <FilePreview file={previewFile} purchaseId={purchase.id} onClose={() => setPreviewFile(null)} />
      ) : null}
    </div>
  );
}

interface ItemProps {
  item: PurchaseItem;
  bindings: Bindings;
  isDisabled: boolean;
  belowStock?: ReactNode;
  inStock: boolean;
  onInStockChange: (selected: boolean) => void;
}

/** Строка позиции: «на складе» и «не закупать». Счёт и договор — отдельные колонки. */
export function PurchaseItemBinding({
  item, bindings, isDisabled, belowStock, inStock, onInStockChange,
}: ItemProps) {
  if (item.id == null) {
    return null;
  }

  const disabled = isDisabled || bindings.isBusy;

  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="flex flex-col items-start gap-1">
        <Checkbox
          isSelected={inStock}
          isDisabled={disabled}
          onChange={onInStockChange}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <span className="text-muted text-xs whitespace-nowrap">На складе</span>
          </Checkbox.Content>
        </Checkbox>
        {belowStock}
      </div>
    </div>
  );
}

/** Цвет счёта позиции — полоска слева в строке; у позиции со склада и без счёта её нет. */
export function purchaseItemInvoiceColor(purchase: PurchaseDetail, item: PurchaseItem): string | null {
  if (item.inStock || item.invoiceFileId == null) {
    return null;
  }

  return purchase.files.find((file) => file.id === item.invoiceFileId)?.color ?? null;
}
