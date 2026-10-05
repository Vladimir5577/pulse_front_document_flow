'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Checkbox, ListBox, Select } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { useConfirm } from '@/components/Dialog';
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
 * Пока документ своего типа один, выбирать нечего: сервер сам относит к нему все
 * позиции. Выбор в строке появляется со вторым счётом или договором.
 * Каждая правка сохраняется сразу — закрытая модалка раскладку не теряет.
 */

const filesOfType = (purchase: PurchaseDetail, type: string): PurchaseFile[] =>
  purchase.files.filter((file) => file.type.value === type);

/** Чего не хватает, чтобы закрыть шаг «счета». Зеркалит PurchaseDocumentBinding::assertComplete на бэке. */
export function purchaseBindingGaps(purchase: PurchaseDetail): string | null {
  const toBuy = purchase.items.filter((item) => !item.excluded && !item.inStock);
  if (toBuy.length === 0) {
    return null;
  }
  if (filesOfType(purchase, 'INVOICE').length === 0) {
    return 'Прикрепите счёт или отметьте, что позиции есть на складе.';
  }
  const withoutInvoice = toBuy.filter((item) => item.invoiceFileId == null).length;
  if (withoutInvoice > 0) {
    return `Позиций без счёта: ${withoutInvoice}. Укажите счёт или отметьте «на складе».`;
  }
  const withoutContract = filesOfType(purchase, 'CONTRACT').length > 0
    ? toBuy.filter((item) => item.contractFileId == null).length
    : 0;

  return withoutContract > 0 ? `Позиций без договора: ${withoutContract}.` : null;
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
    (files: File[], type: 'INVOICE' | 'CONTRACT') =>
      purchaseId == null
        ? Promise.resolve()
        : run(async () => {
          for (const file of files) {
            await dispatch(uploadPurchaseFile(purchaseId, file, type, syncPurchaseDetail));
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

/**
 * Цвет счёта. Палитра браузера шлёт событие на каждое движение мыши, поэтому
 * сохраняем, когда выбор остановился.
 */
function InvoiceColorInput({ file, isDisabled, onPick }: {
  file: PurchaseFile;
  isDisabled: boolean;
  onPick: (color: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
  }, []);
  // Свой выбор держим, пока сервер не вернул новый цвет: иначе образец мигнёт старым.
  useEffect(() => setDraft(null), [file.color]);

  return (
    <input
      type="color"
      aria-label={`Цвет счёта ${file.originalName}`}
      title="Цвет счёта"
      className="size-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
      value={draft ?? file.color ?? '#2563EB'}
      onChange={(event) => {
        if (isDisabled) {
          return;
        }
        const color = event.target.value.toUpperCase();
        setDraft(color);
        if (timer.current) {
          clearTimeout(timer.current);
        }
        timer.current = setTimeout(() => {
          if (color !== (file.color ?? '').toUpperCase()) {
            onPick(color);
          } else {
            setDraft(null);
          }
        }, 500);
      }}
    />
  );
}

interface DocumentsProps {
  purchase: PurchaseDetail;
  bindings: Bindings;
  isDisabled: boolean;
  /** Договор прикладывают до рецензий; на шаге счетов — только смотреть. */
  canAddContract: boolean;
}

/** Счета и договоры заявки: загрузка, цвет счёта, удаление. */
export function PurchaseBindingDocuments({ purchase, bindings, isDisabled, canAddContract }: DocumentsProps) {
  const confirmDialog = useConfirm();
  const disabled = isDisabled || bindings.isBusy;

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

  const renderList = (type: 'INVOICE' | 'CONTRACT') => {
    const files = filesOfType(purchase, type);

    return files.length === 0 ? null : (
      <ul className="flex flex-col gap-1">
        {files.map((file) => (
          <li key={file.id} className="flex items-center gap-2">
            {type === 'INVOICE' ? (
              <InvoiceColorInput
                file={file}
                isDisabled={disabled}
                onPick={(color) => void bindings.save({ files: [{ id: file.id, color }] })}
              />
            ) : null}
            <button
              type="button"
              className="text-foreground min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline"
              title={file.originalName}
              onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
            >
              {file.originalName}
            </button>
            {file.canDelete ? (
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
            ) : null}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {(['INVOICE', 'CONTRACT'] as const).map((type) => (
        <div key={type} className="flex flex-col gap-2">
          <span className="text-foreground text-sm font-semibold">
            {type === 'INVOICE' ? 'Счета' : 'Договоры'}
          </span>
          {renderList(type)}
          {type === 'INVOICE' || canAddContract ? (
            <AttachmentAddZone
              disabled={disabled}
              variant="trigger"
              onAttachmentAdd={(added) => void bindings.upload(added, type)}
            >
              <Button size="sm" variant="secondary" isDisabled={disabled}>
                {type === 'INVOICE' ? 'Прикрепить счёт' : 'Прикрепить договор'}
              </Button>
            </AttachmentAddZone>
          ) : null}
        </div>
      ))}
    </div>
  );
}

interface ItemProps {
  purchase: PurchaseDetail;
  item: PurchaseItem;
  bindings: Bindings;
  isDisabled: boolean;
}

/** Строка позиции: «на складе», а при нескольких документах — выбор договора и счёта. */
export function PurchaseItemBinding({ purchase, item, bindings, isDisabled }: ItemProps) {
  const itemId = item.id;
  if (itemId == null || item.excluded) {
    return null;
  }

  const disabled = isDisabled || bindings.isBusy;
  const invoices = filesOfType(purchase, 'INVOICE');
  const contracts = filesOfType(purchase, 'CONTRACT');

  const renderSelect = (
    label: string,
    files: PurchaseFile[],
    value: number | null,
    field: 'invoiceFileId' | 'contractFileId',
  ) => (
    <Select
      className="w-40"
      aria-label={`${label} для «${item.name}»`}
      placeholder={label}
      isDisabled={disabled}
      value={value != null ? String(value) : null}
      onChange={(next: Key | null) =>
        void bindings.save({ items: [{ id: itemId, [field]: next != null ? Number(next) : null }] })}
    >
      <Select.Trigger className="min-w-0">
        <Select.Value className="min-w-0 truncate" />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox aria-label={label}>
          {files.map((file) => (
            <ListBox.Item key={file.id} id={String(file.id)} textValue={file.originalName}>
              {file.color ? (
                <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: file.color }} />
              ) : null}
              <span className="min-w-0 truncate">{file.originalName}</span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );

  return (
    <div className="flex shrink-0 items-center gap-2">
      {/* У позиции со склада выбора нет, но место держим: иначе количество и цена съедут вправо. */}
      {contracts.length > 1
        ? (item.inStock ? <span className="w-40" /> : renderSelect('Договор', contracts, item.contractFileId, 'contractFileId'))
        : null}
      {invoices.length > 1
        ? (item.inStock ? <span className="w-40" /> : renderSelect('Счёт', invoices, item.invoiceFileId, 'invoiceFileId'))
        : null}
      <Checkbox
        isSelected={item.inStock}
        isDisabled={disabled}
        onChange={(selected) => void bindings.save({ items: [{ id: itemId, inStock: selected }] })}
      >
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <span className="text-muted text-xs whitespace-nowrap">На складе</span>
        </Checkbox.Content>
      </Checkbox>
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
