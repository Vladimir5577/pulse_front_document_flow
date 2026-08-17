'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { citizenAppealFiltersChanged } from '@/redux/citizenAppeals/citizenAppealsSlice';
import type { CitizenAppealFilters } from '@/types/features/citizenAppeals';

import { useCitizenAppealsPageUrl } from './useCitizenAppealsPageUrl';

export function useCitizenAppealsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.citizenAppeals.filters);
  const { setListUrl } = useCitizenAppealsPageUrl();

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  /** Фильтры уже в сторе; сбрасываем page в URL — загрузку запустит эффект списка. */
  const reloadFirstPage = useCallback(
    (filtersOverride?: Partial<CitizenAppealFilters>) => {
      setListUrl({ ...filters, ...filtersOverride }, 1);
    },
    [filters, setListUrl],
  );

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(citizenAppealFiltersChanged({ search: searchDraft }));
      reloadFirstPage({ search: searchDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, reloadFirstPage, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<CitizenAppealFilters>) => {
      dispatch(citizenAppealFiltersChanged(patch));
      reloadFirstPage(patch);
    },
    [dispatch, reloadFirstPage],
  );

  return {
    searchDraft,
    setSearchDraft,
    filters,
    applyFilterPatch,
  };
}
