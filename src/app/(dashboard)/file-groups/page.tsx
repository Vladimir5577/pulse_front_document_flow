'use client';

import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import { FileGroupsWorkspace } from '@/features/FileGroups/FileGroupsWorkspace';

export default function FileGroupsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <FileGroupsWorkspace />
    </Suspense>
  );
}
