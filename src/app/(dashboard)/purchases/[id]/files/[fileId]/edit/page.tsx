'use client';

import { use } from 'react';

import { PurchaseFileEditor } from '@/features/Purchases/PurchaseFileEditor';

export default function PurchaseFileEditPage({
  params,
}: {
  params: Promise<{ id: string; fileId: string }>;
}) {
  const { id, fileId } = use(params);
  const purchaseId = Number.parseInt(id, 10);
  const parsedFileId = Number.parseInt(fileId, 10);
  if (!Number.isFinite(purchaseId) || purchaseId <= 0 || !Number.isFinite(parsedFileId) || parsedFileId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор файла</p>;
  }
  return <PurchaseFileEditor purchaseId={purchaseId} fileId={parsedFileId} />;
}
