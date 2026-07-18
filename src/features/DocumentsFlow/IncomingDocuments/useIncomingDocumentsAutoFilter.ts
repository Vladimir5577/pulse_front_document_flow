'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingFilters, setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

export function useIncomingDocumentsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.documentsFlow.inDocuments.filters);
  const pagination = useAppSelector((state) => state.documentsFlow.inDocuments.pagination);

  const [nameDraft, setNameDraft] = useState(filters.name);
  const [creatorDraft, setCreatorDraft] = useState(filters.creator);

  const isInitialMount = useRef(true);
  const hasCachedListRef = useRef(pagination !== null);

  useEffect(() => {
    setNameDraft(filters.name);
  }, [filters.name]);

  useEffect(() => {
    setCreatorDraft(filters.creator);
  }, [filters.creator]);

  useEffect(() => {
    // Список уже загружен раньше (например, вернулись со страницы документа) — берём из стора.
    if (hasCachedListRef.current) return;
    void dispatch(fetchIncomingDocuments());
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
      dispatch(setIncomingFilters({ name: nameDraft }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.name, nameDraft]);

  useEffect(() => {
    if (isInitialMount.current) {
      return;
    }

    if (!shouldApplyTextFilter(creatorDraft)) {
      return;
    }

    if (creatorDraft === filters.creator) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      dispatch(setIncomingFilters({ creator: creatorDraft }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.creator, creatorDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const handleCreatedFromChange = useCallback(
    (value: string) => {
      dispatch(setIncomingFilters({ createdFrom: value }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    },
    [dispatch],
  );

  const handleCreatedToChange = useCallback(
    (value: string) => {
      dispatch(setIncomingFilters({ createdTo: value }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    },
    [dispatch],
  );

  return {
    nameDraft,
    setNameDraft,
    creatorDraft,
    setCreatorDraft,
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    handleCreatedFromChange,
    handleCreatedToChange,
  };
}
