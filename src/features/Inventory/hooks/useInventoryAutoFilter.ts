'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { inventoryFiltersChanged } from '@/redux/inventory/inventorySlice';
import type { InventoryFilters } from '@/types/features/inventory';

import { useInventoryPageUrl } from './useInventoryPageUrl';

export function useInventoryAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.inventory.filters);
  const { setListUrl } = useInventoryPageUrl();

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  /** Фильтры уже в сторе; сбрасываем page в URL — загрузку запустит эффект списка. */
  const reloadFirstPage = useCallback(
    (filtersOverride?: Partial<InventoryFilters>) => {
      setListUrl({ ...filters, ...filtersOverride }, 1);
    },
    [filters, setListUrl],
  );

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(inventoryFiltersChanged({ search: searchDraft }));
      reloadFirstPage({ search: searchDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, reloadFirstPage, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<InventoryFilters>) => {
      dispatch(inventoryFiltersChanged(patch));
      reloadFirstPage(patch);
    },
    [dispatch, reloadFirstPage],
  );

  return {
    searchDraft,
    setSearchDraft,
    filters,
    applyFilterPatch,
    reloadFirstPage,
  };
}
