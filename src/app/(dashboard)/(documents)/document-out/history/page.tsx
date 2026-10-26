import { Suspense } from 'react';

import { DetailPageSkeleton } from '@/components/DetailSkeleton';
import { DocumentHistoryView } from '@/features/DocumentsFlow/DocumentHistory/DocumentHistoryView';

export default function OutgoingDocumentHistoryPage() {
  return (
    <Suspense
      fallback={<DetailPageSkeleton className="mx-auto w-full max-w-5xl p-4 sm:p-6" />}
    >
      <DocumentHistoryView direction="outgoing" />
    </Suspense>
  );
}
