'use client';

import { Spinner } from '@heroui/react';
import { Suspense, use } from 'react';

import { FileGroupEditor } from '@/features/FileGroups/FileGroupEditor';

export default function FileGroupEditPage({
  params,
}: {
  params: Promise<{ id: string; fileId: string }>;
}) {
  const { id, fileId } = use(params);
  const groupId = Number.parseInt(id, 10);
  const parsedFileId = Number.parseInt(fileId, 10);
  if (!Number.isFinite(groupId) || groupId <= 0 || !Number.isFinite(parsedFileId) || parsedFileId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор файла</p>;
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      }
    >
      <FileGroupEditor groupId={groupId} fileId={parsedFileId} />
    </Suspense>
  );
}
