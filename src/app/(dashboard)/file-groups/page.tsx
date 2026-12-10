'use client';

import { Spinner } from '@heroui/react';
import { Suspense } from 'react';

import { FileGroupsWorkspace } from '@/features/FileGroups/FileGroupsWorkspace';

export default function FileGroupsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Spinner color="accent" />
        </div>
      }
    >
      <FileGroupsWorkspace />
    </Suspense>
  );
}
