import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import { DocumentHistoryView } from '@/features/DocumentsFlow/DocumentHistory/DocumentHistoryView';

export default function OutgoingDocumentHistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-3.5rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <DocumentHistoryView direction="outgoing" />
    </Suspense>
  );
}
