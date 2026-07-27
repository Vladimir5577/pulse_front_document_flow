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

import { useVacanciesPageUrl } from './useVacanciesPageUrl';

export function useVacanciesAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.vacancies.filters);
  const { pageFromUrl, setPageInUrl } = useVacanciesPageUrl();

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  const reloadFirstPage = useCallback(
    (filtersOverride?: Partial<VacancyFilters>) => {
      if (pageFromUrl <= 1) {
        void dispatch(fetchVacancyList({ page: 1, filters: filtersOverride }));
        return;
      }
      setPageInUrl(1);
    },
    [dispatch, pageFromUrl, setPageInUrl],
  );

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(vacancyFiltersChanged({ search: searchDraft }));
      reloadFirstPage({ search: searchDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, reloadFirstPage, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<VacancyFilters>) => {
      dispatch(vacancyFiltersChanged(patch));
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
    pageFromUrl,
    setPageInUrl,
  };
}
