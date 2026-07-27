'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { citizenAppealFiltersChanged } from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type { CitizenAppealFilters } from '@/types/features/citizenAppeals';

export function useCitizenAppealsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.citizenAppeals.filters);

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    void dispatch(fetchCitizenAppealList());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(citizenAppealFiltersChanged({ search: searchDraft }));
      void dispatch(fetchCitizenAppealList({ page: 1, filters: { search: searchDraft } }));
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<CitizenAppealFilters>) => {
      dispatch(citizenAppealFiltersChanged(patch));
      void dispatch(fetchCitizenAppealList({ page: 1, filters: patch }));
    },
    [dispatch],
  );

  return {
    searchDraft,
    setSearchDraft,
    filters,
    applyFilterPatch,
  };
}
