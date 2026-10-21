'use client';

import { use } from 'react';

import { DocumentFileEditor } from '@/features/DocumentsFlow/DocumentFileEditor';

export default function DocumentFileEditPage({
  params,
}: {
  params: Promise<{ id: string; fileId: string }>;
}) {
  const { id, fileId } = use(params);
  const documentId = Number.parseInt(id, 10);
  const parsedFileId = Number.parseInt(fileId, 10);
  if (!Number.isFinite(documentId) || documentId <= 0 || !Number.isFinite(parsedFileId) || parsedFileId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор файла</p>;
  }

  return <DocumentFileEditor documentId={documentId} fileId={parsedFileId} />;
}
