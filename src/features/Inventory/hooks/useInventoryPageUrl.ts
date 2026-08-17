'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import type { InventoryFilters } from '@/types/features/inventory';

import { INVENTORY_NO_CATEGORY, INVENTORY_STATUS_CHOICES } from '../constants';

const STATUS_VALUES = new Set<string>(INVENTORY_STATUS_CHOICES.map((choice) => choice.value));

const FILTER_KEYS: (keyof InventoryFilters)[] = [
  'search',
  'organizationId',
  'categoryId',
  'nomenclatureId',
  'status',
  'ownership',
  'assignedToId',
  'updId',
];

export const EMPTY_INVENTORY_FILTERS: InventoryFilters = {
  search: '',
  organizationId: '',
  categoryId: '',
  nomenclatureId: '',
  status: '',
  ownership: '',
  assignedToId: '',
  updId: '',
};

export function parseInventoryPage(value: string | null): number {
  if (!value) return 1;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

function parseId(value: string | null): string {
  if (!value || !/^\d+$/.test(value)) return '';
  return value;
}

export function parseInventoryFiltersFromUrl(params: URLSearchParams): InventoryFilters {
  const status = params.get('status') ?? '';
  let ownership = '';
  let assignedToId = '';
  if (params.get('unassigned') === '1') {
    ownership = 'unassigned';
  } else if (params.get('assignee_fired') === '1') {
    ownership = 'fired';
  } else {
    assignedToId = parseId(params.get('assigned_to_id'));
  }

  return {
    search: params.get('search') ?? '',
    organizationId: parseId(params.get('organization_id')),
    categoryId: params.get('no_category') === '1'
      ? INVENTORY_NO_CATEGORY
      : parseId(params.get('category_id')),
    nomenclatureId: parseId(params.get('nomenclature_id')),
    status: STATUS_VALUES.has(status) ? status : '',
    ownership,
    assignedToId,
    updId: parseId(params.get('upd_id')),
  };
}

function filtersEqual(a: InventoryFilters, b: InventoryFilters): boolean {
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

function buildInventoryListSearchParams(
  filters: InventoryFilters,
  page: number,
  itemId: string | null,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.organizationId) params.set('organization_id', filters.organizationId);
  if (filters.categoryId === INVENTORY_NO_CATEGORY) {
    params.set('no_category', '1');
  } else if (filters.categoryId) {
    params.set('category_id', filters.categoryId);
  }
  if (filters.nomenclatureId) params.set('nomenclature_id', filters.nomenclatureId);
  if (filters.updId) params.set('upd_id', filters.updId);
  if (filters.status) params.set('status', filters.status);
  if (filters.ownership === 'unassigned') params.set('unassigned', '1');
  else if (filters.ownership === 'fired') params.set('assignee_fired', '1');
  else if (filters.assignedToId) params.set('assigned_to_id', filters.assignedToId);
  if (page > 1) params.set('page', String(page));
  if (itemId) params.set('item', itemId);

  return params;
}

export function useInventoryPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(
    () => parseInventoryPage(searchParams.get('page')),
    [searchParams],
  );

  const filtersFromUrl = useMemo(
    () => parseInventoryFiltersFromUrl(searchParams),
    [searchParams],
  );

  const writeUrl = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      if (query === searchParams.toString()) return;
      // Не router.push: только query, без RSC-запроса маршрута.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const setPageInUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (page > 1) {
        params.set('page', String(page));
      } else {
        params.delete('page');
      }
      writeUrl(params);
    },
    [searchParams, writeUrl],
  );

  const setListUrl = useCallback(
    (filters: InventoryFilters, page: number) => {
      const itemId = searchParams.get('item');
      if (
        filtersEqual(parseInventoryFiltersFromUrl(searchParams), filters)
        && parseInventoryPage(searchParams.get('page')) === page
        && searchParams.get('item') === itemId
      ) {
        return;
      }
      writeUrl(buildInventoryListSearchParams(filters, page, itemId));
    },
    [searchParams, writeUrl],
  );

  return { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl };
}
