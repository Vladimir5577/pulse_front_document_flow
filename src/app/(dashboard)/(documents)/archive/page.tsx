import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import ArchiveScreen from '@/features/Archive';

export default function ArchivePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <ArchiveScreen />
    </Suspense>
  );
}
