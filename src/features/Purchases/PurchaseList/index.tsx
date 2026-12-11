'use client';

import { Spinner } from '@heroui/react';

import { usePurchaseAccess } from '../hooks/usePurchaseAccess';

import { PurchaseResponsibleList } from './PurchaseResponsibleList';

/**
 * Один список на всех. Кому какие заявки видны, решает бэк:
 * с VIEW_ALL — все, остальным — свои и те, где они в маршруте.
 */
export default function PurchaseList() {
  const { isLoaded } = usePurchaseAccess();

  if (!isLoaded) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  return <PurchaseResponsibleList />;
}
