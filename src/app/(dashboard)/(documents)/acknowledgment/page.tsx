import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import AcknowledgmentInbox from '@/features/Acknowledgment';

export default function AcknowledgmentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <AcknowledgmentInbox />
    </Suspense>
  );
}
