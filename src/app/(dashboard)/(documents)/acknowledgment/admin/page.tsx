import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import AcknowledgmentAdmin from '@/features/Acknowledgment/AcknowledgmentAdmin';

export default function AcknowledgmentAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <AcknowledgmentAdmin />
    </Suspense>
  );
}
