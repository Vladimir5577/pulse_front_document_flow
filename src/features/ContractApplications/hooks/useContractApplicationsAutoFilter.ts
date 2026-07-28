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

import { useContractApplicationsPageUrl } from './useContractApplicationsPageUrl';

export function useContractApplicationsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.contractApplications.filters);
  const { pageFromUrl, setPageInUrl } = useContractApplicationsPageUrl();

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const isInitialMount = useRef(true);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  /** Фильтры уже в сторе; сбрасываем page в URL или сразу грузим 1-ю страницу. */
  const reloadFirstPage = useCallback(
    (filtersOverride?: Partial<ContractApplicationFilters>) => {
      if (pageFromUrl <= 1) {
        void dispatch(
          fetchContractApplicationList({ page: 1, filters: filtersOverride }),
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
      dispatch(contractApplicationFiltersChanged({ search: searchDraft }));
      reloadFirstPage({ search: searchDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, reloadFirstPage, searchDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const applyFilterPatch = useCallback(
    (patch: Partial<ContractApplicationFilters>) => {
      dispatch(contractApplicationFiltersChanged(patch));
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
