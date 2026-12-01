import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import ArchiveAdmin from '@/features/Archive/ArchiveAdmin';

export default function ArchiveAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <ArchiveAdmin />
    </Suspense>
  );
}
