import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import IncomingDocuments from '@/features/DocumentsFlow/IncomingDocuments';

export default function DocumentInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-3.5rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <IncomingDocuments />
    </Suspense>
  );
}
