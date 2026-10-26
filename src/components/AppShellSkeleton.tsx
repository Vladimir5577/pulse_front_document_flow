'use client';

import { Skeleton } from '@heroui/react';

const MENU_ITEMS = 9;

/**
 * Пока не пришёл `/me`: раскладка `AppLayout` (сайдбар 240px, скрыт до md; шапка 4rem),
 * чтобы оболочка не появлялась скачком после полноэкранного спиннера.
 */
export function AppShellSkeleton() {
  return (
    <div aria-busy="true" className="flex min-h-dvh bg-background">
      <div
        aria-hidden="true"
        className="sticky top-0 hidden h-svh w-[240px] shrink-0 flex-col md:flex"
      >
        <div className="px-4 pt-4 pb-2">
          <Skeleton animationType="pulse" className="h-8 w-36 rounded-lg" />
        </div>
        <div className="flex flex-col gap-1 px-3 pt-2">
          {Array.from({ length: MENU_ITEMS }, (_, index) => (
            <Skeleton
              key={index}
              animationType="pulse"
              className={index % 3 === 2 ? 'h-8 w-3/4 rounded-lg' : 'h-8 w-full rounded-lg'}
            />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div aria-hidden="true" className="flex h-16 shrink-0 items-center gap-4 px-6">
          <Skeleton animationType="pulse" className="h-6 w-48 rounded" />
        </div>
      </div>
    </div>
  );
}
