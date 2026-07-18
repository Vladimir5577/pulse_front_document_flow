'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { IncomingDocumentsList } from './IncomingDocumentsList';

function parseDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function IncomingDocuments() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Старые ссылки вида /document-in?doc=123 ведут на страницу документа.
  useEffect(() => {
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (docFromUrl) {
      router.replace(`/document-in/${docFromUrl}`);
    }
  }, [router, searchParams]);

  const handleSelectDocument = useCallback(
    (documentId: number) => {
      router.push(`/document-in/${documentId}`);
    },
    [router],
  );

  return (
    <div className="flex min-h-0 flex-col lg:h-[calc(100dvh-3.5rem)] lg:overflow-hidden">
      <IncomingDocumentsList onSelectDocument={handleSelectDocument} />
    </div>
  );
}
