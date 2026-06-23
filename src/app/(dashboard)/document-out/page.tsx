import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import OutgoingDocuments from '@/features/DocumentsFlow/OutgoingDocuments';

export default function DocumentOutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-3.5rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <OutgoingDocuments />
    </Suspense>
  );
}
