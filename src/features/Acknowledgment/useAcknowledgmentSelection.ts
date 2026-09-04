'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { flushSync } from 'react-dom';

import { parseAckDocumentId } from './acknowledgmentLayout';

export function useAcknowledgmentSelection({
  selectedDocumentId,
  setSelected,
  onClear,
}: {
  selectedDocumentId: number | null;
  setSelected: (id: number | null) => void;
  onClear?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const syncUrl = useCallback(
    (documentId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (documentId) {
        params.set('doc', String(documentId));
      } else {
        params.delete('doc');
      }
      const query = params.toString();
      if (query === searchParams.toString()) return;
      // Не router.replace: только query, без RSC-запроса и remount Suspense.
      window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectDocument = useCallback(
    (documentId: number) => {
      flushSync(() => {
        setSelected(documentId);
      });
      syncUrl(documentId);
    },
    [setSelected, syncUrl],
  );

  const handleBackToList = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  useEffect(() => {
    const docFromUrl = parseAckDocumentId(searchParams.get('doc'));
    if (docFromUrl === selectedDocumentId) return;

    if (docFromUrl) {
      setSelected(docFromUrl);
      return;
    }

    if (selectedDocumentId != null) {
      setSelected(null);
      onClear?.();
    }
  }, [onClear, searchParams, selectedDocumentId, setSelected]);

  return { handleSelectDocument, handleBackToList };
}
