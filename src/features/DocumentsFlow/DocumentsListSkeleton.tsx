'use client';

import { Skeleton } from '@heroui/react';

import { TableSkeleton } from '@/components/TableSkeleton';

/** Suspense-fallback страниц документов: раскладка списка (поиск, фильтр, таблица). */
export function DocumentsListSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-col p-4" aria-busy="true">
      <div className="bg-surface flex w-full min-w-0 flex-col gap-4 rounded-3xl p-4">
        <div aria-hidden="true" className="flex shrink-0 items-center justify-end gap-2">
          <Skeleton animationType="pulse" className="h-9 w-full rounded-xl sm:w-64" />
          <Skeleton animationType="pulse" className="size-9 shrink-0 rounded-xl" />
        </div>
        <TableSkeleton columns={5} />
      </div>
    </div>
  );
}
