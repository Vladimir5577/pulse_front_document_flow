'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { Table } from '@heroui/react';
import { Fragment, useCallback, useMemo, useState } from 'react';

import { WikiText } from '@/components/WikiText';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { PurchaseDetail, PurchaseItem } from '@/types/features/purchases';

import { OTHER_CATEGORY_ID, numberedPurchaseMemoGroups } from '../utils/printPurchaseMemo';
import { formatPurchaseNumber } from '../utils/utils';

interface PositionsProps {
  detail: PurchaseDetail;
}

/** По какому счёту и договору идёт позиция. Договор называем, только когда их несколько. */
function PositionDocuments({ detail, item }: { detail: PurchaseDetail; item: PurchaseItem }) {
  if (item.inStock || item.excluded) {
    return null;
  }
  const invoice = detail.files.find((file) => file.id === item.invoiceFileId);
  const contract = detail.contracts.find((entry) => entry.id === item.contractId);
  if (!invoice && !contract) {
    return null;
  }

  return (
    <div className="text-muted flex flex-wrap items-center gap-x-3 text-xs font-normal">
      {invoice ? (
        <span className="min-w-0 truncate">{invoice.originalName}</span>
      ) : null}
      {contract ? <span className="min-w-0 truncate">Договор: {contract.name}</span> : null}
    </div>
  );
}

export function Positions({ detail }: PositionsProps) {
  const categories = useAppSelector((state) => state.purchases.categories);
  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<number[]>([]);

  const groupedItems = useMemo(
    () => numberedPurchaseMemoGroups(detail.items, categories),
    [categories, detail.items],
  );
  const showItemGroups = groupedItems.some((group) => group.categoryId !== OTHER_CATEGORY_ID);

  const toggleItemCategory = useCallback((id: number) => {
    setCollapsedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id],
    );
  }, []);

  return detail.items.length === 0 ? (
    <div className="text-muted text-sm">Позиции не добавлены.</div>
  ) : (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label="Позиции заявки">
          <Table.Header>
            <Table.Column id="index" className="w-12">
                    №
            </Table.Column>
            <Table.Column isRowHeader id="name">
                    Наименование
            </Table.Column>
            <Table.Column id="qty" className="w-20 text-right">
                    Кол-во
            </Table.Column>
            <Table.Column id="price" className="w-28 text-right">
                    Цена, ₽
            </Table.Column>
            <Table.Column id="sum" className="w-28 text-right">
                    Итого, ₽
            </Table.Column>
          </Table.Header>
          <Table.Body>
            {groupedItems.map(({ categoryId, categoryName, rows }) => {
              const isOpen = !collapsedCategoryIds.includes(categoryId);
              return (
                <Fragment key={categoryId}>
                  {showItemGroups ? (
                    <Table.Row id={`category-${categoryId}`}>
                      <Table.Cell colSpan={5} className="bg-default/40 py-1">
                        <button
                          type="button"
                          className="text-foreground flex w-full items-center gap-1.5 text-left text-sm font-semibold"
                          aria-expanded={isOpen}
                          onClick={() => toggleItemCategory(categoryId)}
                        >
                          <ChevronDown
                            className={cn(
                              'size-4 shrink-0 transition-transform',
                              !isOpen && '-rotate-90',
                            )}
                            aria-hidden
                          />
                          {categoryName}
                        </button>
                      </Table.Cell>
                    </Table.Row>
                  ) : null}
                  {isOpen || !showItemGroups
                    ? rows.map(({ item, index }) => {
                      /* Что решил директор: снятую позицию показываем зачёркнутой, а
                                 урезанное количество — рядом с заявленным. Прятать нельзя:
                                 автор должен видеть, что из его заявки согласовали не всё. */
                      const approved = item.approvedQuantity !== null
                        ? Number(item.approvedQuantity)
                        : Number(item.quantity);
                      const cut =
                                item.approvedQuantity !== null
                                && approved !== Number(item.quantity);

                      const invoiceColor = item.excluded || item.inStock
                        ? null
                        : detail.files.find((file) => file.id === item.invoiceFileId)?.color ?? null;

                      return (
                        <Table.Row
                          key={item.id ?? item.position}
                          id={String(item.id ?? `pos-${item.position}`)}
                          className={item.excluded ? 'text-muted' : undefined}
                        >
                          <Table.Cell
                            className="text-muted tabular-nums"
                            /* Полоска слева — цвет счёта позиции, как в модалке решения. */
                            style={{ boxShadow: invoiceColor ? `inset 4px 0 0 ${invoiceColor}` : undefined }}
                          >
                            {index}
                          </Table.Cell>
                          <Table.Cell className="min-w-0 font-medium">
                            <span className={item.excluded ? 'line-through' : 'text-pretty break-words'}>
                              {item.name}
                            </span>
                            {item.excluded ? (
                              <span className="text-danger ml-2 text-xs font-normal">Не закупать</span>
                            ) : null}
                            {item.inStock ? (
                              <span className="text-warning ml-2 text-xs font-normal">На складе</span>
                            ) : null}
                            <PositionDocuments detail={detail} item={item} />
                            {item.description ? (
                              <div className="text-muted text-xs font-normal whitespace-pre-wrap">
                                <WikiText text={item.description} />
                              </div>
                            ) : null}
                          </Table.Cell>
                          <Table.Cell className="text-right tabular-nums">
                            {item.excluded ? Number(item.quantity) : approved}
                            {cut && !item.excluded ? (
                              <span className="text-muted ml-1 text-xs line-through">
                                {Number(item.quantity)}
                              </span>
                            ) : null}
                          </Table.Cell>
                          <Table.Cell className="text-right tabular-nums">
                            {formatPurchaseNumber(Number(item.estimatedPrice))}
                          </Table.Cell>
                          <Table.Cell className="text-right tabular-nums">
                            {item.excluded || item.inStock
                              ? '—'
                              : formatPurchaseNumber(approved * Number(item.estimatedPrice))}
                          </Table.Cell>
                        </Table.Row>
                      );
                    })
                    : null}
                </Fragment>
              );
            })}
            <Table.Row id="items-total">
              <Table.Cell colSpan={4} className="font-medium">
                      Итого
              </Table.Cell>
              <Table.Cell className="text-right font-medium tabular-nums">
                {formatPurchaseNumber(detail.totalAmount)}
              </Table.Cell>
            </Table.Row>
            {detail.items.some((item) => item.excluded || item.inStock) ? (
              <Table.Row id="items-total-note">
                <Table.Cell colSpan={5} className="text-muted text-xs font-normal">
                  «На складе» и «Не закупать» в итог не входят
                </Table.Cell>
              </Table.Row>
            ) : null}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
