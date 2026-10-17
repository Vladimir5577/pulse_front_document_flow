import type { Key } from '@heroui/react';
import { Checkbox, Input, ListBox, Select, TextField } from '@heroui/react';
import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';

import type { PurchaseDetail } from '@/types/features/purchases';

import { InformationHint } from '../../components/InformationHint';
import {
  PurchaseItemBinding,
  purchaseItemInvoiceColor,
  usePurchaseBindings,
} from './BindingDocuments';
import { formatPurchaseAmount } from '../../utils/utils';

/** Правки состава: галочка, количество и цена. Цену меняет только отдел закупок. */
type ItemDraft = Record<number, {
  included: boolean;
  quantity: string;
  price: string;
  inStock: boolean;
  /** Счёт и договор позиции, которую решение вернёт со склада: уходят вместе с решением. */
  invoiceFileId?: number | null;
  contractId?: number | null;
}>;

/** Позицию сняли со склада в окне, а сервер ещё считает её складской: вернёт её только решение. */
export const awaitsStockRelease = (
  item: PurchaseDetail['items'][number],
  draft: ItemDraft[number] | undefined,
): boolean => (draft?.included ?? !item.excluded) && !(draft?.inStock ?? item.inStock) && item.inStock;

const trimZeros = (value: string): string =>
  value.includes('.') ? value.replace(/\.?0+$/, '') : value;

export const normalizeItemNumber = (value: string): string => value.trim().replace(',', '.');

export const isValidItemNumber = (value: string): boolean => {
  const normalized = normalizeItemNumber(value);
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)
    && Number.isFinite(Number(normalized));
};

const buildDraft = (purchase: PurchaseDetail | undefined): ItemDraft => {
  const draft: ItemDraft = {};
  for (const item of purchase?.items ?? []) {
    if (item.id != null) {
      draft[item.id] = {
        included: !item.excluded,
        inStock: item.inStock,
        quantity: trimZeros(item.approvedQuantity ?? item.quantity),
        // У позиции со склада сервер отдаёт ноль: в черновик его не берём, иначе
        // после снятия отметки в поле остался бы ноль вместо настоящей цены.
        price: item.inStock ? '' : trimZeros(item.estimatedPrice),
      };
    }
  }

  return draft;
};

/** Полные классы сетки: Tailwind не видит собранную из кусков строку. */
function itemsGrid(showInvoice: boolean, showContract: boolean, hasActions: boolean): string {
  if (showInvoice && showContract && hasActions) {
    return 'grid-cols-[minmax(8rem,1fr)_6rem_7rem_10rem_10rem_auto]';
  }
  if (showInvoice && showContract) {
    return 'grid-cols-[minmax(8rem,1fr)_6rem_7rem_10rem_10rem]';
  }
  if ((showInvoice || showContract) && hasActions) {
    return 'grid-cols-[minmax(8rem,1fr)_6rem_7rem_10rem_auto]';
  }
  if (showInvoice || showContract) {
    return 'grid-cols-[minmax(8rem,1fr)_6rem_7rem_10rem]';
  }
  if (hasActions) {
    return 'grid-cols-[minmax(8rem,1fr)_6rem_7rem_auto]';
  }

  return 'grid-cols-[minmax(8rem,1fr)_6rem_7rem]';
}

/**
 * Черновик состава. Сбрасывается при смене заявки, а не при каждом ответе
 * сервера: загрузка счёта не должна стирать набранные количество и цену.
 */
export function useItemDraft(purchase: PurchaseDetail | undefined, isOpen: boolean, editsLines: boolean) {
  const [items, setItems] = useState<ItemDraft>({});
  const purchaseId = purchase?.id;

  useEffect(() => {
    setItems(buildDraft(purchase));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchaseId, isOpen]);

  // Отметку «на складе» сняли: сервер вернул настоящую цену — кладём её в пустой черновик.
  const stockKey = purchase?.items.map((item) => `${item.id}:${item.inStock}`).join(',');
  useEffect(() => {
    setItems((current) => {
      const next = { ...current };
      for (const item of purchase?.items ?? []) {
        if (item.id != null && !item.inStock && next[item.id]?.price === '') {
          next[item.id] = { ...next[item.id], price: trimZeros(item.estimatedPrice) };
        }
      }

      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockKey]);

  const hasIncluded = editsLines
    ? Object.values(items).some((item) => item.included)
    : (purchase?.items.some((item) => !item.excluded) ?? false);

  return { items, setItems, hasIncluded };
}

const draftAmount = (purchase: PurchaseDetail, items: ItemDraft, editsLines: boolean): number =>
  purchase.items.reduce((sum, item) => {
    const draft = item.id != null ? items[item.id] : undefined;
    if (editsLines && (!draft || !draft.included)) {
      return sum;
    }
    if (!editsLines && item.excluded) {
      return sum;
    }
    const quantity = Number((draft?.quantity ?? item.approvedQuantity ?? item.quantity).replace(',', '.'));
    // Позиция со склада не покупается: цена ноль.
    const price = (draft?.inStock ?? item.inStock) ? 0 : Number((draft?.price ?? item.estimatedPrice).replace(',', '.'));

    const lineAmount = quantity * price;
    return Number.isFinite(lineAmount)
      ? sum + Math.round((lineAmount + Number.EPSILON * lineAmount) * 100)
      : sum;
  }, 0) / 100;

export function Items({
  purchase,
  items,
  setItems,
  isTriage,
  isSaving,
  editsLines,
  showBindings,
  bindings,
}: {
  purchase: PurchaseDetail;
  items: ItemDraft;
  setItems: Dispatch<SetStateAction<ItemDraft>>;
  isTriage: boolean;
  isSaving: boolean;
  editsLines: boolean;
  showBindings: boolean;
  bindings: ReturnType<typeof usePurchaseBindings>;
}) {
  const amount = useMemo(
    () => draftAmount(purchase, items, editsLines),
    [editsLines, items, purchase],
  );

  const hasActions = !isTriage && (editsLines || showBindings);
  const invoices = purchase.files.filter((file) => file.type.value === 'INVOICE');
  const showInvoice = showBindings && invoices.length > 0;
  const showContract = showBindings
    && purchase.createdAs.value !== 'FAST'
    && (purchase.contracts?.length ?? 0) > 0;
  const columns = itemsGrid(showInvoice, showContract, hasActions);

  return (
    <>
      <ul className={`divide-default-200 grid divide-y gap-x-3 overflow-x-auto ${columns}`}>
        {purchase.items.length > 0 ? (
          <li className="text-muted col-span-full grid grid-cols-subgrid items-center border-l-4 border-l-transparent pb-1 pl-2 text-xs">
            <span>Наименование</span>
            <span className="text-left">Кол-во</span>
            <span className="text-left">Цена</span>
            {showInvoice ? <span>Счёт</span> : null}
            {showContract ? <span>Договор</span> : null}
            {hasActions ? <span>Действия</span> : null}
          </li>
        ) : null}
        {purchase.items.map((item) => {
          const draft = item.id != null ? items[item.id] : undefined;
          const included = editsLines ? (draft?.included ?? !item.excluded) : !item.excluded;
          const inStock = draft?.inStock ?? item.inStock;
          // Со склада в закупку позицию возвращает только решение: сервер пересогласует
          // выросшую сумму. Её счёт, договор и цена копятся в черновике и уходят с решением.
          const awaitsRelease = awaitsStockRelease(item, draft);
          const price = draft?.price ?? item.estimatedPrice;
          // Пустая цена у такой позиции — «оставить цену автора»: карточка отдаёт ей ноль.
          const keepsAuthorPrice = awaitsRelease && price === '';
          const invoiceFileId = awaitsRelease ? draft?.invoiceFileId : item.invoiceFileId;
          const contractId = awaitsRelease ? draft?.contractId : item.contractId;
          const skipPurchase = editsLines ? (
            <Checkbox
              aria-label={`Не закупать «${item.name}»`}
              isSelected={!included}
              isDisabled={isSaving}
              onChange={(selected) => {
                if (item.id == null) {
                  return;
                }
                setItems((current) => ({
                  ...current,
                  [item.id as number]: {
                    ...current[item.id as number],
                    included: !selected,
                    // Передумали снимать — склад как на сервере: иначе решение вернуло бы позицию в закупку.
                    inStock: selected ? false : item.inStock,
                    quantity: current[item.id as number]?.quantity ?? item.quantity,
                    price: current[item.id as number]?.price ?? item.estimatedPrice,
                  },
                }));
                if (selected) {
                  void bindings.save({ items: [{ id: item.id, contractId: null, invoiceFileId: null }] });
                }
              }}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <span className="text-muted text-xs whitespace-nowrap">Не закупать</span>
              </Checkbox.Content>
            </Checkbox>
          ) : null;
          const showStock = showBindings && item.id != null && !item.excluded;

          return (
            <li
              key={item.id ?? item.name}
              className="col-span-full grid grid-cols-subgrid items-center border-l-4 border-l-transparent py-2 pl-2"
              style={{ borderLeftColor: purchaseItemInvoiceColor(purchase, item) ?? undefined }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <span
                  className={`min-w-0 truncate text-sm ${included ? 'text-foreground' : 'text-muted line-through'}`}
                >
                  {item.name}
                </span>
                {purchase.createdAs.value === 'FAST' ? null : (
                  <InformationHint text={item.description?.trim() || 'Без описания'} />
                )}
                {awaitsRelease ? (
                  <span className="text-warning text-xs whitespace-nowrap">в закупку после решения</span>
                ) : null}
              </div>

              {editsLines ? (
                <TextField
                  aria-label={`Количество «${item.name}»`}
                  className="w-24"
                  isDisabled={!included || isSaving}
                  isInvalid={included && !isValidItemNumber(draft?.quantity ?? item.approvedQuantity ?? item.quantity)}
                >
                  <Input
                    inputMode="decimal"
                    value={draft?.quantity ?? item.approvedQuantity ?? item.quantity}
                    onChange={(event) =>
                      item.id != null
                    && setItems((current) => ({
                      ...current,
                      [item.id as number]: {
                        ...current[item.id as number],
                        included: current[item.id as number]?.included ?? true,
                        inStock: current[item.id as number]?.inStock ?? item.inStock,
                        quantity: event.target.value,
                        price: current[item.id as number]?.price ?? item.estimatedPrice,
                      },
                    }))}
                  />
                </TextField>
              ) : (
                <span className="text-muted w-24 text-right text-sm">
                  {trimZeros(item.approvedQuantity ?? item.quantity)}
                </span>
              )}
              {editsLines && !isTriage ? (
                <TextField
                  aria-label={`Цена «${item.name}»`}
                  className="w-28"
                  isDisabled={!included || isSaving || inStock}
                  isInvalid={included && !inStock && !keepsAuthorPrice && !isValidItemNumber(price)}
                >
                  <Input
                    inputMode="decimal"
                    placeholder={keepsAuthorPrice ? 'цена автора' : undefined}
                    value={inStock ? '0' : price}
                    onChange={(event) =>
                      item.id != null
                    && setItems((current) => ({
                      ...current,
                      [item.id as number]: {
                        ...current[item.id as number],
                        included: current[item.id as number]?.included ?? true,
                        inStock: current[item.id as number]?.inStock ?? item.inStock,
                        quantity: current[item.id as number]?.quantity ?? item.quantity,
                        price: event.target.value,
                      },
                    }))}
                  />
                </TextField>
              ) : (
                <span className="w-28 text-right text-sm">
                  {formatPurchaseAmount(Number(item.estimatedPrice))}
                </span>
              )}
              {showInvoice ? (
                <Select
                  className="w-40"
                  aria-label={`Счёт для «${item.name}»`}
                  placeholder="Счёт"
                  isDisabled={isSaving || inStock || !included || item.id == null}
                  value={invoiceFileId != null ? String(invoiceFileId) : null}
                  onChange={(next: Key | null) => {
                    if (item.id == null) {
                      return;
                    }
                    const picked = next != null ? Number(next) : null;
                    if (awaitsRelease) {
                      setItems((current) => ({ ...current, [item.id as number]: { ...current[item.id as number], invoiceFileId: picked } }));
                      return;
                    }
                    void bindings.save({ items: [{ id: item.id, invoiceFileId: picked }] });
                    if (next != null) {
                      setItems((current) => ({
                        ...current,
                        [item.id as number]: {
                          ...current[item.id as number],
                          included: current[item.id as number]?.included ?? true,
                          inStock: false,
                          quantity: current[item.id as number]?.quantity ?? item.quantity,
                          price: current[item.id as number]?.price || (item.inStock ? '' : trimZeros(item.estimatedPrice)),
                        },
                      }));
                    }
                  }}
                >
                  <Select.Trigger className="min-w-0">
                    <Select.Value className="min-w-0 truncate" />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox aria-label="Счёт">
                      {invoices.map((file) => (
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
              ) : null}
              {showContract ? (
                <Select
                  className="w-40"
                  aria-label={`Договор для «${item.name}»`}
                  placeholder="Договор"
                  isDisabled={isSaving || inStock || !included || item.id == null}
                  value={contractId != null ? String(contractId) : null}
                  onChange={(next: Key | null) => {
                    if (item.id == null) {
                      return;
                    }
                    const picked = next != null ? Number(next) : null;
                    if (awaitsRelease) {
                      setItems((current) => ({ ...current, [item.id as number]: { ...current[item.id as number], contractId: picked } }));
                      return;
                    }
                    void bindings.save({ items: [{ id: item.id, contractId: picked }] });
                    if (next != null) {
                      setItems((current) => ({
                        ...current,
                        [item.id as number]: {
                          ...current[item.id as number],
                          included: current[item.id as number]?.included ?? true,
                          inStock: false,
                          quantity: current[item.id as number]?.quantity ?? item.quantity,
                          price: current[item.id as number]?.price || (item.inStock ? '' : trimZeros(item.estimatedPrice)),
                        },
                      }));
                    }
                  }}
                >
                  <Select.Trigger className="min-w-0">
                    <Select.Value className="min-w-0 truncate" />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox aria-label="Договор">
                      {(purchase.contracts ?? []).map((contract) => (
                        <ListBox.Item key={contract.id} id={String(contract.id)} textValue={contract.name}>
                          <span className="min-w-0 truncate">{contract.name}</span>
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              ) : null}
              {hasActions ? (
                <div className="flex shrink-0 items-center gap-2">
                  {showStock ? (
                    <PurchaseItemBinding
                      item={item}
                      bindings={bindings}
                      isDisabled={isSaving}
                      inStock={inStock}
                      onInStockChange={(selected) => {
                        if (item.id == null) {
                          return;
                        }
                        const id = item.id;
                        setItems((current) => ({
                          ...current,
                          [id]: {
                            ...current[id],
                            included: selected ? true : (current[id]?.included ?? !item.excluded),
                            inStock: selected,
                            quantity: current[id]?.quantity ?? item.quantity,
                            // Пока сервер считает позицию складской, его цена — ноль, а не настоящая:
                            // оставляем пусто — сервер сохранит цену автора, stockKey подставит её после решения.
                            price: current[id]?.price || (item.inStock ? '' : trimZeros(item.estimatedPrice)),
                          },
                        }));
                        if (selected) {
                          void bindings.save({ items: [{ id, contractId: null, invoiceFileId: null }] });
                        }
                      }}
                      belowStock={skipPurchase}
                    />
                  ) : skipPurchase}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="flex items-baseline justify-between border-t pt-2">
        <span className="text-muted text-sm">Итого к согласованию</span>
        <span className="text-lg font-semibold">
          {formatPurchaseAmount(amount)}
          {amount !== purchase.totalAmount ? (
            <span className="text-muted ml-2 text-xs line-through">
              {formatPurchaseAmount(purchase.totalAmount)}
            </span>
          ) : null}
        </span>
      </div>
      {editsLines && purchase.items.some((item) => awaitsStockRelease(item, item.id != null ? items[item.id] : undefined)) ? (
        <p className="text-warning text-xs">
          Позиции со склада вернутся в закупку по цене автора, если вы её не измените. Итог выше её не
          учитывает: сумма вырастет, и подписи после ресёрча, если они уже есть, придётся собрать заново.
        </p>
      ) : null}
    </>
  );
}
