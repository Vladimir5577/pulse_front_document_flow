'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { contractApplicationFiltersChanged } from '@/redux/contractApplications/contractApplicationsSlice';
import { fetchContractApplicationList } from '@/redux/contractApplications/contractApplicationsThunk';
import type { ContractApplicationFilters } from '@/types/features/contractApplications';

export function useContractApplicationsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.contractApplications.filters);

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    void dispatch(fetchContractApplicationList());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialMount.current) return;
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(contractApplicationFiltersChanged({ search: searchDraft }));
      void dispatch(
        fetchContractApplicationList({ page: 1, filters: { search: searchDraft } }),
      );
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<ContractApplicationFilters>) => {
      dispatch(contractApplicationFiltersChanged(patch));
      void dispatch(fetchContractApplicationList({ page: 1, filters: patch }));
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
