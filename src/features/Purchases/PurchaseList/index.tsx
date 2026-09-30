'use client';

import { Spinner } from '@heroui/react';

import { usePurchaseAccess } from '../hooks/usePurchaseAccess';

import { PurchaseResponsibleList } from './PurchaseResponsibleList';
import { PurchaseSimpleList } from './PurchaseSimpleList';

/**
 * Список заявок. Кто видит все (VIEW_ALL) получает сплит с фильтрами,
 * остальные — свои заявки. Разбор в обоих случаях одна и та же модалка.
 */
export default function PurchaseList() {
  const { can, isLoaded } = usePurchaseAccess();

  if (!isLoaded) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (can('VIEW_ALL')) {
    return <PurchaseResponsibleList />;
  }

  return <PurchaseSimpleList />;
}
