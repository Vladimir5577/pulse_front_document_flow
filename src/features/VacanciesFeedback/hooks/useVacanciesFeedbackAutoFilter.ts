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

export function useVacanciesFeedbackAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.vacanciesFeedback.filters);

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [vacancyIdDraft, setVacancyIdDraft] = useState(filters.vacancyId);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    setVacancyIdDraft(filters.vacancyId);
  }, [filters.vacancyId]);

  useEffect(() => {
    void dispatch(fetchVacancyFeedbackList());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(vacancyFeedbackFiltersChanged({ search: searchDraft }));
      void dispatch(
        fetchVacancyFeedbackList({ page: 1, filters: { search: searchDraft } }),
      );
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  useEffect(() => {
    if (isInitialMount.current) return;
    if (vacancyIdDraft === filters.vacancyId) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(vacancyFeedbackFiltersChanged({ vacancyId: vacancyIdDraft }));
      void dispatch(
        fetchVacancyFeedbackList({
          page: 1,
          filters: { vacancyId: vacancyIdDraft },
        }),
      );
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.vacancyId, vacancyIdDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<VacancyFeedbackFilters>) => {
      if (patch.vacancyId !== undefined) {
        setVacancyIdDraft(patch.vacancyId);
      }
      dispatch(vacancyFeedbackFiltersChanged(patch));
      void dispatch(fetchVacancyFeedbackList({ page: 1, filters: patch }));
    },
    [dispatch],
  );

  return {
    searchDraft,
    setSearchDraft,
    vacancyIdDraft,
    setVacancyIdDraft,
    filters,
    applyFilterPatch,
  };
}
