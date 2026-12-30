'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import type { InventoryNomenclatureSort } from '@/types/features/inventory';

import { parseInventoryPage } from './useInventoryPageUrl';

const DEFAULT_SORT: InventoryNomenclatureSort = {
  column: 'createdAt',
  direction: 'DESC',
};

function parseSort(params: URLSearchParams): InventoryNomenclatureSort {
  const column = params.get('sort') === 'name' ? 'name' : DEFAULT_SORT.column;
  const direction = params.get('direction') === 'ASC' ? 'ASC' : 'DESC';
  return { column, direction };
}

function buildNomenclatureSearchParams(
  search: string,
  sort: InventoryNomenclatureSort,
  page: number,
): URLSearchParams {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (sort.column !== DEFAULT_SORT.column) params.set('sort', sort.column);
  if (sort.direction !== DEFAULT_SORT.direction) params.set('direction', sort.direction);
  if (page > 1) params.set('page', String(page));
  return params;
}

export function useNomenclaturePageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Строка, не объект: Next на каждый рендер отдаёт новый searchParams,
  // и от него срывался debounce — эффект перезапускался на каждую букву.
  const queryString = searchParams.toString();

  const pageFromUrl = useMemo(
    () => parseInventoryPage(new URLSearchParams(queryString).get('page')),
    [queryString],
  );

  const searchFromUrl = useMemo(
    () => new URLSearchParams(queryString).get('search') ?? '',
    [queryString],
  );

  const sortFromUrl = useMemo(
    () => parseSort(new URLSearchParams(queryString)),
    [queryString],
  );

  const setNomenclatureUrl = useCallback(
    (
      search: string,
      sort: InventoryNomenclatureSort,
      page: number,
      method: 'pushState' | 'replaceState' = 'pushState',
    ) => {
      const query = buildNomenclatureSearchParams(search, sort, page).toString();
      if (query === queryString) return;
      window.history[method](null, '', query ? pathname + '?' + query : pathname);
    },
    [pathname, queryString],
  );

  return { pageFromUrl, searchFromUrl, sortFromUrl, setNomenclatureUrl };
}
