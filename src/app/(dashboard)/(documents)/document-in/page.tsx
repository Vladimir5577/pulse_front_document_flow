import { Suspense } from 'react';

import { DocumentsListSkeleton } from '@/features/DocumentsFlow/DocumentsListSkeleton';
import IncomingDocuments from '@/features/DocumentsFlow/IncomingDocuments';

export default function DocumentInPage() {
  return (
    <Suspense
      fallback={<DocumentsListSkeleton />}
    >
      <IncomingDocuments />
    </Suspense>
  );
}
