import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import OutgoingDocuments from '@/features/DocumentsFlow/OutgoingDocuments';

export default function DocumentOutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <OutgoingDocuments />
    </Suspense>
  );
}
