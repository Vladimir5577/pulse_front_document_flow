import { Suspense } from 'react';

import { DocumentsListSkeleton } from '@/features/DocumentsFlow/DocumentsListSkeleton';
import OutgoingDocuments from '@/features/DocumentsFlow/OutgoingDocuments';

export default function DocumentOutPage() {
  return (
    <Suspense
      fallback={<DocumentsListSkeleton />}
    >
      <OutgoingDocuments />
    </Suspense>
  );
}
