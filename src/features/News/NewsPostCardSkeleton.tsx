'use client';

import { Card, Skeleton } from '@heroui/react';

/** Первая загрузка ленты: карточки в форме `NewsPostCard` (заголовок, мета, текст, обложка, низ). */
export function NewsPostCardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <Card
          key={index}
          aria-hidden="true"
          className="border border-default-200 bg-surface p-4 shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <Skeleton animationType="pulse" className="h-6 w-2/3 rounded" />
              <Skeleton animationType="pulse" className="h-6 w-24 shrink-0 rounded-full" />
            </div>
            <Skeleton animationType="pulse" className="mb-5 h-3 w-40 rounded" />
            <Skeleton animationType="pulse" className="h-4 w-full rounded" />
            <Skeleton animationType="pulse" className="h-4 w-full rounded" />
            <Skeleton animationType="pulse" className="h-4 w-3/5 rounded" />
          </div>
          <Skeleton
            animationType="pulse"
            className="mt-3 aspect-video max-h-[220px] w-full rounded-xl sm:max-h-[280px]"
          />
          <div className="mt-4 flex justify-end border-t border-default-100/60 pt-3">
            <Skeleton animationType="pulse" className="h-4 w-28 rounded" />
          </div>
        </Card>
      ))}
    </div>
  );
}
