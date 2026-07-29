'use client';

import { Boxes3 } from '@gravity-ui/icons';
import { Button, Chip, Input, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { WAREHOUSE_HOLDER_TYPE_LABELS, WAREHOUSE_PAGE_SIZE } from '@/features/Warehouse/constants';
import { decimalEquals, hasQtyDiff, normalizeDecimal } from '@/features/Warehouse/decimal';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { warehouseDetailOpened } from '@/redux/warehouse/warehouseSlice';
import {
  fetchWarehouseCredentials,
  fetchWarehouseHoldings,
  patchWarehouseHolding,
} from '@/redux/warehouse/warehouseThunk';
import type { WarehouseHolding } from '@/types/features/warehouse';

const TABLE_COLUMNS = [
  { id: 'item', name: 'Позиция', className: 'min-w-[220px] w-[26%]' },
  { id: 'holder', name: 'Держатель', className: 'min-w-[180px] w-[20%]' },
  { id: 'room', name: 'Кабинет', className: 'w-[10%]' },
  { id: 'invNumber', name: 'Инв. №', className: 'min-w-[140px] w-[14%]' },
  { id: 'qtyExpected', name: 'Ожидаем', className: 'w-[9%]' },
  { id: 'qtyActual', name: 'Факт', className: 'min-w-[120px] w-[11%]' },
  { id: 'state', name: 'Состояние', className: 'min-w-[130px] w-[10%]' },
] as const;

/** Имя держателя по типу: для каждого типа значимо своё поле, общего нет. */
function holderName(holding: WarehouseHolding): string {
  switch (holding.holderType) {
    case 'person':
      return holding.userFio ?? '—';
    case 'department':
      return holding.departmentName ?? '—';
    case 'warehouse':
      return holding.warehouseName ?? '—';
    default:
      return '—';
  }
}

type QtyActualInputProps = {
  holding: WarehouseHolding;
  /** Порядковый номер строки — по нему Enter перескакивает на следующую. */
  rowIndex: number;
  isSaving: boolean;
  /** Отправляет факт. Промис отклоняется, если PATCH не прошёл — тогда откатываем поле. */
  onCommit: (holding: WarehouseHolding, value: string | null) => Promise<unknown>;
  onAdvance: (rowIndex: number) => void;
};

/**
 * Поле факта. Работает без модалки и без мыши: ввёл — Enter — курсор уже в следующей
 * строке. Escape возвращает исходное значение.
 *
 * ⚠ Пустое поле — это осознанное «сбросить в „не считали“» (`null`), а НЕ ноль.
 * Ноль значит «искали и не нашли», и подменять одно другим нельзя.
 */
function QtyActualInput({ holding, rowIndex, isSaving, onCommit, onAdvance }: QtyActualInputProps) {
  const [draft, setDraft] = useState(holding.qtyActual ?? '');
  /**
   * Что уже ушло на сервер. Сравнивать с `holding.qtyActual` нельзя: по Enter сначала
   * срабатывает клавиша, потом фокус уходит и стреляет `onBlur` — а ответ PATCH ещё
   * не пришёл, поэтому вторая проверка не увидела бы изменения и отправила бы то же
   * значение повторно.
   */
  const committedRef = useRef<string | null>(holding.qtyActual);

  // Ответ PATCH может отличаться от введённого (сервер нормализует) — подтягиваем.
  useEffect(() => {
    setDraft(holding.qtyActual ?? '');
    committedRef.current = holding.qtyActual;
  }, [holding.qtyActual]);

  const send = (value: string | null) => {
    const previous = committedRef.current;
    committedRef.current = value;
    void onCommit(holding, value).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch; возвращаем поле к последнему факту,
      // иначе оператор решит, что цифра сохранилась.
      committedRef.current = previous;
      setDraft(previous ?? '');
    });
  };

  const commit = (): boolean => {
    const trimmed = draft.trim();
    // Пустое поле — осознанный сброс в «не считали» (`null`), а не ноль.
    if (trimmed === '') {
      if (committedRef.current !== null) {
        send(null);
      }
      return true;
    }

    const normalized = normalizeDecimal(trimmed);
    if (normalized === null) {
      // Мусор не отправляем и не молчим: возвращаем поле к последнему факту.
      setDraft(committedRef.current ?? '');
      return false;
    }

    setDraft(normalized);
    if (!decimalEquals(normalized, committedRef.current)) {
      send(normalized);
    }
    return true;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (commit()) {
        onAdvance(rowIndex);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setDraft(holding.qtyActual ?? '');
    }
  };

  return (
    <TextField className="w-full" name={`qty-actual-${holding.id}`}>
      <Input
        aria-label={`Факт по позиции ${holding.itemName}`}
        autoComplete="off"
        className="tabular-nums"
        data-qty-row={rowIndex}
        disabled={isSaving}
        inputMode="decimal"
        placeholder="не считали"
        value={draft}
        variant="secondary"
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </TextField>
  );
}

/** Состояние строки словами: «не считали» и «0» — принципиально разные вещи. */
function StateChip({ holding }: { holding: WarehouseHolding }) {
  if (holding.qtyActual === null) {
    return (
      <Chip size="sm" variant="soft">
        Не считали
      </Chip>
    );
  }
  if (hasQtyDiff(holding.qtyExpected, holding.qtyActual)) {
    return (
      <Chip color="warning" size="sm" variant="soft">
        Расхождение
      </Chip>
    );
  }

  return (
    <Chip color="success" size="sm" variant="soft">
      Сходится
    </Chip>
  );
}

export function HoldingsTable() {
  const dispatch = useAppDispatch();
  const { holdings, pagination, offset, loading, savingHoldingIds, filters } = useAppSelector(
    (state) => state.warehouse,
  );
  const containerRef = useRef<HTMLDivElement>(null);

  /**
   * Переход к следующему полю факта. Ищем по data-атрибуту в DOM, а не через массив
   * ref-ов: строки перерисовываются после каждого PATCH, и накопленные ref-ы протухают.
   */
  const focusRow = (rowIndex: number) => {
    const next = containerRef.current?.querySelector<HTMLInputElement>(
      `input[data-qty-row="${rowIndex}"]`,
    );
    if (next) {
      next.focus();
      next.select();
    }
  };

  /** Ошибку не глотаем: поле факта само откатится по отклонённому промису. */
  const handleCommit = (holding: WarehouseHolding, value: string | null) =>
    dispatch(patchWarehouseHolding(holding.id, { qtyActual: value }));

  const handleOpenDetail = (holding: WarehouseHolding) => {
    dispatch(warehouseDetailOpened(holding.id));
    void dispatch(fetchWarehouseCredentials(holding.id)).catch(() => {
      // Ошибка уже показана toast-ом; техкарта откроется без списка доступов.
    });
  };

  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? WAREHOUSE_PAGE_SIZE;
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);
  const hasFilters =
    filters.search.trim() !== '' ||
    filters.room !== '' ||
    filters.onlyUncounted ||
    filters.onlyDiff;

  if (loading && holdings.length === 0) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (!loading && holdings.length === 0) {
    return (
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <Boxes3 className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>
            {hasFilters ? 'По фильтрам ничего нет' : 'Позиций нет'}
          </EmptyState.Title>
          <EmptyState.Description>
            {hasFilters
              ? 'Снимите «что ещё не считали» или очистите поиск.'
              : 'Загрузите файл на вкладке «Импорт», чтобы завести позиции.'}
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <div ref={containerRef} className="flex w-full flex-col gap-3">
      <TableCommon ariaLabel="Пересчёт позиций" contentClassName="min-w-[1040px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'item'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {holdings.map((holding, index) => (
            <Table.Row
              key={holding.id}
              id={String(holding.id)}
              className={[
                hasQtyDiff(holding.qtyExpected, holding.qtyActual) ? 'bg-warning/10' : '',
                index === holdings.length - 1 ? '[&_td]:border-b-0' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{holding.itemName}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{holderName(holding)}</span>
                <span className="text-muted block text-xs">
                  {WAREHOUSE_HOLDER_TYPE_LABELS[holding.holderType]}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{holding.room ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {holding.invNumber ? (
                  <Button
                    className="h-auto px-0 py-0 text-sm"
                    size="sm"
                    variant="ghost"
                    onPress={() => handleOpenDetail(holding)}
                  >
                    <span className="font-mono">{holding.invNumber}</span>
                  </Button>
                ) : (
                  <span className="text-muted text-sm">—</span>
                )}
                {holding.credentialCount > 0 ? (
                  <span className="text-muted block text-xs">
                    доступов: {holding.credentialCount}
                  </span>
                ) : null}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm tabular-nums">{holding.qtyExpected}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <QtyActualInput
                  holding={holding}
                  isSaving={savingHoldingIds.includes(holding.id)}
                  rowIndex={index}
                  onAdvance={(rowIndex) => focusRow(rowIndex + 1)}
                  onCommit={handleCommit}
                />
              </Table.Cell>
              <Table.Cell className="align-top">
                <StateChip holding={holding} />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          isLoading={loading}
          itemsPerPage={limit}
          totalItems={total}
          totalPages={totalPages}
          onPageChange={(page) => {
            void dispatch(fetchWarehouseHoldings({ offset: (page - 1) * limit })).catch(() => {
              // Ошибка уже показана toast-ом в apiFetch.
            });
          }}
        />
      ) : null}
    </div>
  );
}
