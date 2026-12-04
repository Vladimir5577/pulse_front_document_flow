'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { flushSync } from 'react-dom';

import { parseAckDocumentId } from './acknowledgmentLayout';

export function useAcknowledgmentSelection({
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
      // pushState: без RSC-запроса, только query; «назад» закрывает документ.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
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
    setSelected(null);
    onClear?.();
    syncUrl(null);
  }, [onClear, setSelected, syncUrl]);

  // Источник правды — адрес. pushState обновляет searchParams, «назад» тоже.
  useEffect(() => {
    const docFromUrl = parseAckDocumentId(searchParams.get('doc'));
    setSelected(docFromUrl);
    if (docFromUrl == null) onClear?.();
  }, [onClear, searchParams, setSelected]);

  return { handleSelectDocument, handleBackToList };
}
