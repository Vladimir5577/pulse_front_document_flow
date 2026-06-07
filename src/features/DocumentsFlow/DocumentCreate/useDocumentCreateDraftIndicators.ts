'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  DOCUMENT_CREATE_DRAFT_KEY_PREFIX,
  listDocumentCreateDraftTypeIds,
} from './documentCreateDraft';

export function useDocumentCreateDraftIndicators(userId: number | undefined) {
  const [draftTypeIds, setDraftTypeIds] = useState<number[]>([]);

  const refreshDraftIndicators = useCallback(() => {
    if (userId == null) {
      setDraftTypeIds([]);
      return;
    }

    setDraftTypeIds(listDocumentCreateDraftTypeIds(userId));
  }, [userId]);

  useEffect(() => {
    refreshDraftIndicators();
  }, [refreshDraftIndicators]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key?.startsWith(DOCUMENT_CREATE_DRAFT_KEY_PREFIX)) {
        refreshDraftIndicators();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [refreshDraftIndicators]);

  return { draftTypeIds, refreshDraftIndicators };
}
