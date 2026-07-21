'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import { DocumentDetailSheet } from '@/features/DocumentsFlow/DocumentDetailSheet';

import { IncomingDocumentsList } from './IncomingDocumentsList';

export default function IncomingDocuments() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleSelectDocument = useCallback(
    (documentId: number) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('doc', String(documentId));
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return (
    <div className="flex min-h-0 flex-col lg:h-[calc(100dvh-3.5rem)] lg:overflow-hidden">
      <IncomingDocumentsList onSelectDocument={handleSelectDocument} />
      <DocumentDetailSheet direction="incoming" />
    </div>
  );
}
