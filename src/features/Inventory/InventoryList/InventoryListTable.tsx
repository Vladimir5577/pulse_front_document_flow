'use client';

import { Box, FunnelXmark } from '@gravity-ui/icons';
import type { SortDescriptor } from '@heroui/react';
import { Button, Chip, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useMemo } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { inventoryFiltersReset, inventorySortChanged } from '@/redux/inventory/inventorySlice';
import { fetchInventoryList } from '@/redux/inventory/inventoryThunk';
import type {
  InventoryFilters,
  InventoryItem,
  InventorySortColumn,
} from '@/types/features/inventory';

import { InventoryOrgPathCell } from '../components/InventoryOrgPathCell';
import { InventorySortHeader } from '../components/InventorySortHeader';
import { InventoryStatusChip } from '../components/InventoryStatusChip';
import { useInventoryPageUrl } from '../hooks/useInventoryPageUrl';
import { formatUserShort } from '../utils';

const EMPTY_FILTERS: InventoryFilters = {
  search: '',
  organizationId: '',
  categoryId: '',
  nomenclatureId: '',
  status: '',
  ownership: '',
  assignedToId: '',
  updId: '',
};

type ColumnId =
  | 'inventoryNumber'
  | 'name'
  | 'status'
  | 'category'
  | 'organization'
  | 'assignedTo';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
  /**
   * Сортировка серверная: страницу отдаёт бэкенд, отсортировать её на клиенте
   * значило бы упорядочить двадцать случайных строк из ста тридцати.
   * Кликабельны только колонки из белого списка ItemRepository::SORTABLE —
   * категория, организация и владелец лежат в присоединённых таблицах, их он не умеет.
   */
  sortable?: boolean;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'inventoryNumber', name: '№', className: 'w-[110px]', sortable: true },
  { id: 'name', name: 'Наименование', className: 'w-full', sortable: true },
  { id: 'status', name: 'Статус', className: 'w-[150px]', sortable: true },
  { id: 'assignedTo', name: 'Владелец', className: 'w-[150px]' },
  { id: 'category', name: 'Категория', className: 'w-[150px]' },
  { id: 'organization', name: 'Организация', className: 'w-[160px]' },
];

const SORTABLE_COLUMN_IDS = new Set<string>(
  TABLE_COLUMNS.filter((column) => column.sortable).map((column) => column.id),
);

type InventoryListTableProps = {
  selectedItemId: number | null;
  onSelectItem: (itemId: number) => void;
};

function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-4 w-48 max-w-full flex-1 rounded" />
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

function renderCell(columnId: ColumnId, item: InventoryItem) {
  switch (columnId) {
    case 'inventoryNumber':
      return <span className="text-muted font-mono text-xs">{item.inventoryNumber ?? 'б/н'}</span>;
    case 'name':
      return (
        <span className="font-medium whitespace-normal break-words">
          {item.nomenclature.name}
        </span>
      );
    case 'status':
      return <InventoryStatusChip status={item.status} statusLabel={item.statusLabel} />;
    case 'category':
      return item.category ? (
        <span className="text-muted text-sm whitespace-normal break-words">
          {item.category.name}
        </span>
      ) : (
        <Chip size="sm" color="warning" variant="soft">
          <Chip.Label>Без категории</Chip.Label>
        </Chip>
      );
    case 'organization':
      return item.organization ? (
        <InventoryOrgPathCell path={item.organization.path} name={item.organization.name} />
      ) : (
        <Chip size="sm" color="warning" variant="soft">
          <Chip.Label>Без организации</Chip.Label>
        </Chip>
      );
    case 'assignedTo':
      return (
        <span className="text-muted whitespace-nowrap text-sm">
          {formatUserShort(item.assignedTo)}
        </span>
      );
  }
}

export function InventoryListTable({ selectedItemId, onSelectItem }: InventoryListTableProps) {
  const dispatch = useAppDispatch();
  const { items, filters, sort, loading } = useAppSelector((state) => state.inventory);
  const { pageFromUrl, setPageInUrl } = useInventoryPageUrl();

  const hasAppliedFilters = Object.values(filters).some((value) => value.trim() !== '');

  // Со второй страницы возврат на первую делает URL, и загрузку запустит эффект списка;
  // на первой странице URL не меняется, поэтому грузим сами.
  const reloadFirstPage = useCallback(
    (filtersOverride?: InventoryFilters) => {
      if (pageFromUrl <= 1) {
        void dispatch(fetchInventoryList({ page: 1, filters: filtersOverride }));
        return;
      }
      setPageInUrl(1);
    },
    [dispatch, pageFromUrl, setPageInUrl],
  );

  const handleResetAll = useCallback(() => {
    dispatch(inventoryFiltersReset());
    reloadFirstPage(EMPTY_FILTERS);
  }, [dispatch, reloadFirstPage]);

  const sortDescriptor = useMemo<SortDescriptor>(
    () => ({
      // Умолчание — createdAt, такой колонки в таблице нет: стрелка просто нигде
      // не загорается, и это честно — «сначала новые» не привязано к колонке.
      column: sort.column,
      direction: sort.direction === 'ASC' ? 'ascending' : 'descending',
    }),
    [sort],
  );

  const handleSortChange = useCallback(
    (descriptor: SortDescriptor) => {
      const column = String(descriptor.column);
      if (!SORTABLE_COLUMN_IDS.has(column)) return;

      dispatch(inventorySortChanged({
        column: column as InventorySortColumn,
        direction: descriptor.direction === 'ascending' ? 'ASC' : 'DESC',
      }));
      reloadFirstPage();
    },
    [dispatch, reloadFirstPage],
  );

  if (loading && items.length === 0) {
    return <ListSkeleton />;
  }

  if (!loading && items.length === 0) {
    if (hasAppliedFilters) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FunnelXmark className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Ничего не найдено</EmptyState.Title>
            <EmptyState.Description>
              По текущим фильтрам имущество отсутствует. Попробуйте изменить условия поиска.
            </EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button variant="secondary" size="sm" onPress={handleResetAll}>
              Сбросить фильтры
            </Button>
          </EmptyState.Content>
        </EmptyState>
      );
    }

    return (
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <Box className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Имущества пока нет</EmptyState.Title>
          <EmptyState.Description>
            Добавьте первую позицию — или загрузите имеющийся перечень, когда появится импорт.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <Table
      variant="primary"
      className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]"
    >
      <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
        <Table.Content
          aria-label="Список имущества"
          className="w-full min-w-[930px] table-fixed"
          sortDescriptor={sortDescriptor}
          onSortChange={handleSortChange}
        >
          <Table.Header
            className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
            columns={TABLE_COLUMNS}
          >
            {(column) => (
              <Table.Column
                id={column.id}
                className={column.className}
                isRowHeader={column.id === 'name'}
                allowsSorting={column.sortable === true}
              >
                {column.sortable === true
                  ? ({ sortDirection }) => (
                    <InventorySortHeader label={column.name} sortDirection={sortDirection} />
                  )
                  : column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => {
              const isSelected = item.id === selectedItemId;
              return (
                <Table.Row
                  key={item.id}
                  id={String(item.id)}
                  className={[
                    'cursor-pointer',
                    isSelected ? '[&_td]:!bg-accent/7 hover:[&_td]:!bg-accent/7' : '',
                    index === items.length - 1 ? '[&_td]:border-b-0' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onAction={() => onSelectItem(item.id)}
                >
                  {TABLE_COLUMNS.map((column) => (
                    <Table.Cell key={column.id} className={column.className}>
                      {renderCell(column.id, item)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
