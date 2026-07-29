'use client';

import { Boxes3 } from '@gravity-ui/icons';
import { Chip, SearchField, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { WAREHOUSE_PAGE_SIZE, WAREHOUSE_SEARCH_DEBOUNCE_MS } from '@/features/Warehouse/constants';
import { formatQtyActual } from '@/features/Warehouse/decimal';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setWarehouseSummaryFilters } from '@/redux/warehouse/warehouseSlice';
import { fetchWarehouseSummary } from '@/redux/warehouse/warehouseThunk';

const TABLE_COLUMNS = [
  { id: 'name', name: 'Наименование', className: 'min-w-[220px] w-[22%]' },
  { id: 'area', name: 'Область', className: 'min-w-[130px] w-[12%]' },
  { id: 'unit', name: 'Ед.', className: 'w-[7%]' },
  { id: 'personExpected', name: 'За людьми', className: 'w-[10%]' },
  { id: 'departmentExpected', name: 'За отделами', className: 'w-[10%]' },
  { id: 'unallocatedExpected', name: 'Не распределено', className: 'min-w-[120px] w-[11%]' },
  { id: 'totalExpected', name: 'Всего числится', className: 'min-w-[110px] w-[10%]' },
  { id: 'totalActual', name: 'Всего найдено', className: 'min-w-[120px] w-[10%]' },
  { id: 'notCounted', name: 'Не считано', className: 'min-w-[110px] w-[8%]' },
] as const;

/**
 * Количество в разрезе «ожидаем». `null` приходит, когда за этим держателем
 * позиции нет вовсе (SUM по пустому набору), то есть числится ничего — это
 * честный прочерк, а не ноль, добытый пересчётом.
 */
function formatExpected(value: string | null): string {
  return value ?? '—';
}

/**
 * Сводка по позициям (`GET /reports/summary`) — общая картина разового пересчёта:
 * сколько числится за людьми, за отделами и нераспределённым, и сколько уже нашли.
 *
 * Данные тянет сама: панель вкладки монтируется только при открытии, и это же
 * единственная точка перезапроса — фильтры кладут значения в стор, а перезапрос
 * висит на них, иначе на один чих оператора уходило бы два запроса.
 */
export function SummaryTable() {
  const dispatch = useAppDispatch();
  const { rows, pagination, offset, filters, loading, error } = useAppSelector(
    (state) => state.warehouse.summary,
  );

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [areaDraft, setAreaDraft] = useState(filters.area);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    setAreaDraft(filters.area);
  }, [filters.area]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === filters.search) {
        return;
      }
      dispatch(setWarehouseSummaryFilters({ search: searchDraft }));
    }, WAREHOUSE_SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (areaDraft === filters.area) {
        return;
      }
      dispatch(setWarehouseSummaryFilters({ area: areaDraft }));
    }, WAREHOUSE_SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [areaDraft, dispatch, filters.area]);

  useEffect(() => {
    void dispatch(fetchWarehouseSummary({ offset: 0 })).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch; текст осядет в summary.error.
    });
  }, [dispatch, filters]);

  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? WAREHOUSE_PAGE_SIZE;
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);
  const hasFilters = filters.search.trim() !== '' || filters.area !== '';

  const renderBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && error) {
      return <p className="text-danger text-sm">Не удалось загрузить сводку: {error}</p>;
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Boxes3 className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasFilters ? 'По фильтрам ничего нет' : 'Сводка пуста'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasFilters
                ? 'Очистите поиск или область — область ищется точным совпадением, опечатка даёт пустой список.'
                : 'Позиции появятся после импорта остатков — загрузите файл на вкладке «Импорт».'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Сводка по позициям" contentClassName="min-w-[1180px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'name'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={row.itemId}
              id={String(row.itemId)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.area ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.unit ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm tabular-nums">{formatExpected(row.personExpected)}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm tabular-nums">
                  {formatExpected(row.departmentExpected)}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm tabular-nums">
                  {formatExpected(row.unallocatedExpected)}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm font-medium tabular-nums">
                  {formatExpected(row.totalExpected)}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {/*
                  «не считали» и «0» — разные исходы: ноль значит «искали и не нашли»,
                  то есть недостача, а `null` — что до позиции ещё не дошли. Свести их
                  к одному виду значит объявить недостачу там, где её нет.
                */}
                <span className="text-sm tabular-nums">{formatQtyActual(row.totalActual)}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {/* Ненулевой остаток — это и есть рабочий список: ради него экран и нужен. */}
                {row.notCountedRows > 0 ? (
                  <Chip color="warning" size="sm" variant="soft">
                    <span className="tabular-nums">{row.notCountedRows}</span>
                  </Chip>
                ) : (
                  <span className="text-muted text-sm tabular-nums">0</span>
                )}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end">
        <SearchField
          aria-label="Поиск по наименованию"
          className="w-full sm:max-w-md"
          value={searchDraft}
          variant="primary"
          onChange={setSearchDraft}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder="Поиск по наименованию…" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        {/*
          Область — свободный ввод, а не выпадающий список: ручки со справочником
          областей на бэкенде нет (`/rooms` отдаёт кабинеты — это другой разрез,
          он живёт на закреплении, а не на позиции). Отбор идёт точным совпадением
          (`sq.Eq` в report_repository), поэтому подсказка про это есть и в пустом
          состоянии — иначе опечатка читается как «позиций нет».
        */}
        <SearchField
          aria-label="Область (точное совпадение)"
          className="w-full sm:w-[240px]"
          value={areaDraft}
          variant="primary"
          onChange={setAreaDraft}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder="Область целиком…" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </div>

      {renderBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          isLoading={loading}
          itemsPerPage={limit}
          totalItems={total}
          totalPages={totalPages}
          onPageChange={(page) => {
            void dispatch(fetchWarehouseSummary({ offset: (page - 1) * limit })).catch(() => {
              // Ошибка уже показана toast-ом в apiFetch.
            });
          }}
        />
      ) : null}
    </div>
  );
}
