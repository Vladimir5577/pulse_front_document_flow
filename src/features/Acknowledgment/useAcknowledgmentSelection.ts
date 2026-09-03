'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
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
  const router = useRouter();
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
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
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
