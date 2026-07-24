'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { vacancyFiltersChanged } from '@/redux/vacancies/vacancySlice';
import { fetchVacancyList } from '@/redux/vacancies/vacancyThunk';
import type { VacancyFilters } from '@/types/features/vacancies';

export function useVacanciesAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.vacancies.filters);

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    void dispatch(fetchVacancyList());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(vacancyFiltersChanged({ search: searchDraft }));
      void dispatch(fetchVacancyList({ page: 1, filters: { search: searchDraft } }));
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<VacancyFilters>) => {
      dispatch(vacancyFiltersChanged(patch));
      void dispatch(fetchVacancyList({ page: 1, filters: patch }));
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
