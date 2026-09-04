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
    setSelected(null);
    onClear?.();
    syncUrl(null);
  }, [onClear, setSelected, syncUrl]);

  // Только с searchParams: replaceState не обновляет Next, а selected в deps
  // после удаления восстанавливал id из протухшего ?doc= и ловил 404.
  useEffect(() => {
    const docFromUrl = parseAckDocumentId(searchParams.get('doc'));
    setSelected(docFromUrl);
    if (docFromUrl == null) onClear?.();
  }, [onClear, searchParams, setSelected]);

  return { handleSelectDocument, handleBackToList };
}
