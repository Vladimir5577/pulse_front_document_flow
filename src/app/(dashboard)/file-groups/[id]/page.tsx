'use client';

import { Spinner } from '@heroui/react';
import { Suspense, use } from 'react';

import { FileGroupsWorkspace } from '@/features/FileGroups/FileGroupsWorkspace';

export default function FileGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const groupId = Number.parseInt(id, 10);
  if (!Number.isFinite(groupId) || groupId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор каталога</p>;
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <FileGroupsWorkspace initialGroupId={groupId} />
    </Suspense>
  );
}
