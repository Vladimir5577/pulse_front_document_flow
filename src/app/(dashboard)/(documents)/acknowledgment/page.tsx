import { Suspense } from 'react';

import { DocumentsListSkeleton } from '@/features/DocumentsFlow/DocumentsListSkeleton';
import AcknowledgmentInbox from '@/features/Acknowledgment';

export default function AcknowledgmentPage() {
  return (
    <Suspense
      fallback={<DocumentsListSkeleton />}
    >
      <AcknowledgmentInbox />
    </Suspense>
  );
}
