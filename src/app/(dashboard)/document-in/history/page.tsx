import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import { DocumentHistoryView } from '@/features/DocumentsFlow/DocumentHistory/DocumentHistoryView';

export default function IncomingDocumentHistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <DocumentHistoryView direction="incoming" />
    </Suspense>
  );
}
