'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useRouter } from 'next/navigation';

/** Как «Назад» на /vacancies/new. */
export const INVENTORY_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

export function InventoryBackLink() {
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="ghost"
      className={`mb-3 shrink-0 ${INVENTORY_NAV_LINK_CLASS}`}
      onPress={() => router.push('/inventory')}
    >
      <ArrowLeft className="size-4" />
      <span>Имущество</span>
    </Button>
  );
}
