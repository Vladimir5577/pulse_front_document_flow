'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { vacancyFeedbackFiltersChanged } from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';
import { fetchVacancyFeedbackList } from '@/redux/vacanciesFeedback/vacanciesFeedbackThunk';
import type { VacancyFeedbackFilters } from '@/types/features/vacanciesFeedback';

import { useVacanciesFeedbackPageUrl } from './useVacanciesFeedbackPageUrl';

export function useVacanciesFeedbackAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.vacanciesFeedback.filters);
  const { pageFromUrl, setPageInUrl } = useVacanciesFeedbackPageUrl();

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [vacancyIdDraft, setVacancyIdDraft] = useState(filters.vacancyId);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    setVacancyIdDraft(filters.vacancyId);
  }, [filters.vacancyId]);

  const reloadFirstPage = useCallback(
    (filtersOverride?: Partial<VacancyFeedbackFilters>) => {
      if (pageFromUrl <= 1) {
        void dispatch(
          fetchVacancyFeedbackList({ page: 1, filters: filtersOverride }),
        );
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
      dispatch(vacancyFeedbackFiltersChanged({ search: searchDraft }));
      reloadFirstPage({ search: searchDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, reloadFirstPage, searchDraft]);

  useEffect(() => {
    if (isInitialMount.current) return;
    if (vacancyIdDraft === filters.vacancyId) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(vacancyFeedbackFiltersChanged({ vacancyId: vacancyIdDraft }));
      reloadFirstPage({ vacancyId: vacancyIdDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.vacancyId, reloadFirstPage, vacancyIdDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<VacancyFeedbackFilters>) => {
      if (patch.vacancyId !== undefined) {
        setVacancyIdDraft(patch.vacancyId);
      }
      dispatch(vacancyFeedbackFiltersChanged(patch));
      reloadFirstPage(patch);
    },
    [dispatch, reloadFirstPage],
  );

  return {
    searchDraft,
    setSearchDraft,
    vacancyIdDraft,
    setVacancyIdDraft,
    filters,
    applyFilterPatch,
    reloadFirstPage,
    pageFromUrl,
    setPageInUrl,
  };
}
