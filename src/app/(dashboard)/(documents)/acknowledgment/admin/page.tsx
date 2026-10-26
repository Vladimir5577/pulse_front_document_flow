import { Suspense } from 'react';

import { DocumentsListSkeleton } from '@/features/DocumentsFlow/DocumentsListSkeleton';
import AcknowledgmentAdmin from '@/features/Acknowledgment/AcknowledgmentAdmin';

export default function AcknowledgmentAdminPage() {
  return (
    <Suspense
      fallback={<DocumentsListSkeleton />}
    >
      <AcknowledgmentAdmin />
    </Suspense>
  );
}
