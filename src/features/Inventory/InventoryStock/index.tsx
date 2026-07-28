'use client';

import { Boxes3 } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Label, ListBox, SearchField, Select, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { DEFAULT_PAGE } from '@/config';
import { INVENTORY_GROUP_BY_CHOICES } from '@/features/Inventory/constants';
import { inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { setInventoryStockQuery } from '@/redux/inventory/inventoryStockSlice';
import { fetchInventoryStock } from '@/redux/inventory/inventoryStockThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryCategory,
  InventoryGroupBy,
  InventoryWarehouse,
} from '@/types/features/inventory';

const SEARCH_DEBOUNCE_MS = 400;

const TABLE_COLUMNS = [
  { id: 'nomenclature', name: 'Номенклатура', className: 'min-w-[200px] w-[24%]' },
  { id: 'category', name: 'Категория', className: 'w-[14%]' },
  { id: 'holder', name: 'Держатель', className: 'w-[20%]' },
  { id: 'managingWarehouse', name: 'Контур (МОЛ-склад)', className: 'w-[16%]' },
  { id: 'room', name: 'Кабинет', className: 'w-[12%]' },
  { id: 'quantity', name: 'Кол-во', className: 'w-[8%]' },
  { id: 'unit', name: 'Ед.', className: 'w-[6%]' },
] as const;

/** Опции справочников для фильтров (одноразовая подгрузка, вне редакса). */
function useStockFilterOptions() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [warehouses, setWarehouses] = useState<InventoryWarehouse[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = <T,>(path: string, key: string): Promise<T[]> =>
      apiFetch<Record<string, unknown>>(
        inventoryUrl(path, new URLSearchParams({ page: '1', page_size: '100' })),
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      ).then((response) => {
        const items = response[key];
        return Array.isArray(items) ? (items as T[]) : [];
      });

    load<InventoryCategory>('/categories', 'categories')
      .then((items) => {
        if (!cancelled) setCategories(items);
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; фильтр просто останется пустым.
      });
    load<InventoryWarehouse>('/warehouses', 'warehouses')
      .then((items) => {
        if (!cancelled) setWarehouses(items);
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; фильтр просто останется пустым.
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return { categories, warehouses };
}

export default function InventoryStock() {
  const dispatch = useAppDispatch();
  const { rows, pagination, search, categoryId, warehouseId, groupBy, page, loading } =
    useAppSelector((state) => state.inventoryStock);
  const { categories, warehouses } = useStockFilterOptions();

  const [searchDraft, setSearchDraft] = useState(search);

  useEffect(() => {
    void dispatch(fetchInventoryStock());
  }, [dispatch]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === search) {
        return;
      }

      dispatch(setInventoryStockQuery({ search: searchDraft, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryStock({ search: searchDraft, page: DEFAULT_PAGE }));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, search, searchDraft]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;
  const hasFilters =
    search.trim().length > 0 || categoryId !== '' || warehouseId !== '';

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setInventoryStockQuery({ page: nextPage }));
      void dispatch(fetchInventoryStock({ page: nextPage }));
    },
    [dispatch],
  );

  const handleCategoryChange = useCallback(
    (next: Key | null) => {
      const value = next ? String(next) : '';
      dispatch(setInventoryStockQuery({ categoryId: value, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryStock({ categoryId: value, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const handleWarehouseChange = useCallback(
    (next: Key | null) => {
      const value = next ? String(next) : '';
      dispatch(setInventoryStockQuery({ warehouseId: value, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryStock({ warehouseId: value, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const handleGroupByChange = useCallback(
    (next: Key | null) => {
      const value = (next ? String(next) : '') as InventoryGroupBy;
      dispatch(setInventoryStockQuery({ groupBy: value, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryStock({ groupBy: value, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const renderTableBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Boxes3 className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasFilters ? 'Ничего не найдено' : 'Остатков пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasFilters
                ? 'Попробуйте изменить запрос или сбросить фильтры.'
                : 'Остатки появятся здесь после ввода начальных остатков или приходных документов.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Остатки ТМЦ" contentClassName="min-w-[860px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column
              isRowHeader={column.id === 'nomenclature'}
              className={column.className}
            >
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={`${row.nomenclature.id}-${row.holder?.type ?? 'all'}-${row.holder?.id ?? 0}-${row.room?.id ?? 0}-${index}`}
              id={String(index)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.nomenclature.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.nomenclature.category?.name ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {/* В свёртке по номенклатуре держателей несколько — бэкенд отдаёт null,
                    а не выдуманного «первого». Показываем это прямым текстом. */}
                {row.holder === null ? (
                  <span className="text-muted text-sm">Все держатели</span>
                ) : (
                  <>
                    <span className="text-sm">{row.holder.name}</span>
                    {row.holder.type === 'warehouse' ? (
                      <span className="text-muted text-xs"> (склад)</span>
                    ) : null}
                  </>
                )}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.managingWarehouse?.name ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.room?.name ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.quantity}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.nomenclature.unit.label}</span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3">
          <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchField
              aria-label="Поиск по номенклатуре"
              variant="primary"
              className="w-full lg:max-w-md"
              value={searchDraft}
              onChange={setSearchDraft}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input className="w-full" placeholder="Поиск по номенклатуре…" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 lg:w-auto lg:min-w-[560px]">
              <Select
                className="w-full"
                placeholder="Все склады"
                value={warehouseId || null}
                onChange={handleWarehouseChange}
                aria-label="Склад"
              >
                <Label>Склад</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="" textValue="— Все —">
                      — Все —
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {warehouses.map((warehouse) => (
                      <ListBox.Item
                        key={warehouse.id}
                        id={String(warehouse.id)}
                        textValue={warehouse.name}
                      >
                        {warehouse.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <Select
                className="w-full"
                placeholder="Все категории"
                value={categoryId || null}
                onChange={handleCategoryChange}
                aria-label="Категория"
              >
                <Label>Категория</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="" textValue="— Все —">
                      — Все —
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {categories.map((category) => (
                      <ListBox.Item
                        key={category.id}
                        id={String(category.id)}
                        textValue={category.name}
                      >
                        {category.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <Select
                className="w-full"
                placeholder="Детально (все разрезы)"
                value={groupBy || null}
                onChange={handleGroupByChange}
                aria-label="Группировка"
              >
                <Label>Группировка</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {INVENTORY_GROUP_BY_CHOICES.map((choice) => (
                      <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                        {choice.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>
          </div>
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderTableBody()}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>
    </div>
  );
}
