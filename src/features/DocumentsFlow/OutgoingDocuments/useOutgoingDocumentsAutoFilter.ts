'use client';

import { useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setOutgoingFilters, setOutgoingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchOutgoingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

export function useOutgoingDocumentsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.documentsFlow.outDocuments.filters);
  const pagination = useAppSelector((state) => state.documentsFlow.outDocuments.pagination);

  const [nameDraft, setNameDraft] = useState(filters.name);
  const isInitialMount = useRef(true);
  const hasCachedListRef = useRef(pagination !== null);

  useEffect(() => {
    setNameDraft(filters.name);
  }, [filters.name]);

  useEffect(() => {
    // Список уже загружен раньше (например, вернулись со страницы документа) — берём из стора.
    if (hasCachedListRef.current) return;
    void dispatch(fetchOutgoingDocuments());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialMount.current) {
      return;
    }

    if (!shouldApplyTextFilter(nameDraft)) {
      return;
    }

    if (nameDraft === filters.name) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      dispatch(setOutgoingFilters({ name: nameDraft }));
      dispatch(setOutgoingPage(1));
      void dispatch(fetchOutgoingDocuments({ page: 1 }));
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.name, nameDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  return {
    nameDraft,
    setNameDraft,
  };
}
