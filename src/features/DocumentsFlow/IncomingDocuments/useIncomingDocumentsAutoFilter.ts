'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  incomingListActiveChanged,
  markIncomingDocumentMissing,
  setIncomingFilters,
  setIncomingPage,
} from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchIncomingDocument,
  fetchIncomingDocuments,
} from '@/redux/documentsFlow/documentsFlowThunk';

const ADVANCED_EMPTY = {
  creator: '',
  createdFrom: '',
  createdTo: '',
} as const;

export type IncomingAdvancedFilterKey = keyof typeof ADVANCED_EMPTY;

export function useIncomingDocumentsAutoFilter() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.documentsFlow.inDocuments.filters);
  const selectedDocumentId = useAppSelector(
    (state) => state.documentsFlow.inDocuments.selectedDocumentId,
  );

  const [nameDraft, setNameDraft] = useState(filters.name);
  const [creatorDraft, setCreatorDraft] = useState(filters.creator);

  const isInitialMount = useRef(true);

  useEffect(() => {
    setNameDraft(filters.name);
  }, [filters.name]);

  useEffect(() => {
    setCreatorDraft(filters.creator);
  }, [filters.creator]);

  useEffect(() => {
    dispatch(incomingListActiveChanged(true));
    void dispatch(fetchIncomingDocuments());
    return () => {
      dispatch(incomingListActiveChanged(false));
    };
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

  const handleRefresh = useCallback(() => {
    void (async () => {
      const data = await dispatch(fetchIncomingDocuments());
      if (selectedDocumentId == null || !data) return;
      const stillThere = data.items.some((row) => row.document?.id === selectedDocumentId);
      if (!stillThere) {
        dispatch(markIncomingDocumentMissing(selectedDocumentId));
        return;
      }
      void dispatch(fetchIncomingDocument(selectedDocumentId));
    })();
  }, [dispatch, selectedDocumentId]);

  const handleResetAdvanced = useCallback(() => {
    setCreatorDraft('');
    dispatch(setIncomingFilters({ ...ADVANCED_EMPTY }));
    dispatch(setIncomingPage(1));
    void dispatch(fetchIncomingDocuments({ page: 1 }));
  }, [dispatch]);

  const clearAdvancedField = useCallback(
    (key: IncomingAdvancedFilterKey) => {
      if (key === 'creator') setCreatorDraft('');
      dispatch(setIncomingFilters({ [key]: '' }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    },
    [dispatch],
  );

  return {
    filters,
    nameDraft,
    setNameDraft,
    creatorDraft,
    setCreatorDraft,
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    handleCreatedFromChange,
    handleCreatedToChange,
    handleRefresh,
    handleResetAdvanced,
    clearAdvancedField,
  };
}
