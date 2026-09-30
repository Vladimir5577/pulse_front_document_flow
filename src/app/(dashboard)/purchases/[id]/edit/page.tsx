'use client';

import { use } from 'react';

import { PurchaseCreateEditForm } from '@/features/Purchases/PurchaseCreateEditForm';

export default function PurchaseEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const purchaseId = Number.parseInt(id, 10);
  if (!Number.isFinite(purchaseId) || purchaseId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор заявки</p>;
  }
  return <PurchaseCreateEditForm purchaseId={purchaseId} />;
}
