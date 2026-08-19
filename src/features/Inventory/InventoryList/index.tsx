'use client';

import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { inventoryFiltersChanged, inventorySortChanged } from '@/redux/inventory/inventorySlice';
import { fetchInventoryList } from '@/redux/inventory/inventoryThunk';

import { InventoryNav } from '../components/InventoryNav';
import { useInventoryPageUrl } from '../hooks/useInventoryPageUrl';
import { InventoryListFilters } from './InventoryListFilters';
import { InventoryListTable } from './InventoryListTable';

type InventoryListProps = {
  selectedItemId: number | null;
  onSelectItem: (itemId: number) => void;
  onCreate: () => void;
};

export function InventoryList({ selectedItemId, onSelectItem, onCreate }: InventoryListProps) {
  const dispatch = useAppDispatch();
  const { pageSize, total, loading, error } = useAppSelector((state) => state.inventory);
  const { pageFromUrl, filtersFromUrl, sortFromUrl, setPageInUrl } = useInventoryPageUrl();

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const detailOpen = selectedItemId != null;

  const filtersKey = JSON.stringify(filtersFromUrl);
  const sortColumn = sortFromUrl.column;
  const sortDirection = sortFromUrl.direction;

  useEffect(() => {
    const filters = JSON.parse(filtersKey) as typeof filtersFromUrl;
    dispatch(inventoryFiltersChanged(filters));
    dispatch(inventorySortChanged({ column: sortColumn, direction: sortDirection }));
    void dispatch(fetchInventoryList({ page: pageFromUrl, filters }));
  }, [dispatch, filtersKey, pageFromUrl, sortColumn, sortDirection]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPageInUrl(nextPage);
    },
    [setPageInUrl],
  );

  return (
    <div
      className={cn(
        'flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
        detailOpen ? 'pr-0' : 'md:pr-6',
      )}
    >
      <InventoryNav />
      <Widget
        className={cn(
          'flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
          detailOpen && 'rounded-e-none',
        )}
      >
        <InventoryListFilters onCreate={onCreate} />

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <InventoryListTable selectedItemId={selectedItemId} onSelectItem={onSelectItem} />
        </div>

        {totalPages > 1 ? (
          <Pagination
            currentPage={pageFromUrl}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={pageSize}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>
    </div>
  );
}
