import { Checkbox, Input, TextField } from '@heroui/react';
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
type ItemDraft = Record<number, { included: boolean; quantity: string; price: string }>;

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
        quantity: trimZeros(item.approvedQuantity ?? item.quantity),
        // У позиции со склада сервер отдаёт ноль: в черновик его не берём, иначе
        // после снятия отметки в поле остался бы ноль вместо настоящей цены.
        price: item.inStock ? '' : trimZeros(item.estimatedPrice),
      };
    }
  }

  return draft;
};

/**
 * Черновик состава. Сбрасывается при смене заявки, а не при каждом ответе
 * сервера: загрузка счёта не должна стирать набранные количество и цену.
 */
export function useItemDraft(purchase: PurchaseDetail | undefined, isOpen: boolean, isTriage: boolean) {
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

  const hasIncluded = isTriage
    ? Object.values(items).some((item) => item.included)
    : (purchase?.items.some((item) => !item.excluded) ?? false);

  return { items, setItems, hasIncluded };
}

const draftAmount = (purchase: PurchaseDetail, items: ItemDraft, isTriage: boolean): number =>
  purchase.items.reduce((sum, item) => {
    const draft = item.id != null ? items[item.id] : undefined;
    if (isTriage && (!draft || !draft.included)) {
      return sum;
    }
    if (!isTriage && item.excluded) {
      return sum;
    }
    const quantity = Number((draft?.quantity ?? item.approvedQuantity ?? item.quantity).replace(',', '.'));
    // Позиция со склада не покупается: цена ноль.
    const price = item.inStock ? 0 : Number((draft?.price ?? item.estimatedPrice).replace(',', '.'));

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
    () => draftAmount(purchase, items, isTriage),
    [isTriage, items, purchase],
  );

  return (
    <>
      <ul className="divide-default-200 divide-y">
        {purchase.items.map((item) => {
          const draft = item.id != null ? items[item.id] : undefined;
          const included = isTriage ? (draft?.included ?? true) : !item.excluded;

          return (
            <li
              key={item.id ?? item.name}
              className="flex items-center gap-3 border-l-4 border-l-transparent py-2 pl-2"
              style={{ borderLeftColor: purchaseItemInvoiceColor(purchase, item) ?? undefined }}
            >
              {isTriage ? (
                <Checkbox
                  aria-label={`Закупать «${item.name}»`}
                  isSelected={included}
                  isDisabled={isSaving}
                  onChange={(selected) =>
                    item.id != null
                  && setItems((current) => ({
                    ...current,
                    [item.id as number]: {
                      included: selected,
                      quantity: current[item.id as number]?.quantity ?? item.quantity,
                      price: current[item.id as number]?.price ?? item.estimatedPrice,
                    },
                  }))}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                  </Checkbox.Content>
                </Checkbox>
              ) : null}

              <div className="flex min-w-0 flex-1 items-center gap-1">
                <span
                  className={`min-w-0 truncate text-sm ${included ? 'text-foreground' : 'text-muted line-through'}`}
                >
                  {item.name}
                </span>
                <InformationHint text={item.description?.trim() || 'Без описания'} />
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
                        included: current[item.id as number]?.included ?? true,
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
                  isDisabled={isSaving || item.inStock}
                  isInvalid={included && !item.inStock && !isValidItemNumber(draft?.price ?? item.estimatedPrice)}
                >
                  <Input
                    inputMode="decimal"
                    value={item.inStock ? '0' : (draft?.price ?? item.estimatedPrice)}
                    onChange={(event) =>
                      item.id != null
                    && setItems((current) => ({
                      ...current,
                      [item.id as number]: {
                        included: current[item.id as number]?.included ?? true,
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
              {showBindings ? (
                <PurchaseItemBinding
                  purchase={purchase}
                  item={item}
                  bindings={bindings}
                  isDisabled={isSaving}
                />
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
    </>
  );
}
