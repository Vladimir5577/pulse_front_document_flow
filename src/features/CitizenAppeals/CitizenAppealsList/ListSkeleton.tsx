'use client';

import { Skeleton } from '@heroui/react';

type ListSkeletonProps = {
  rows?: number;
};

export function ListSkeleton({ rows = 8 }: ListSkeletonProps) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-12 rounded" />
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-36 max-w-full rounded" />
          </div>
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}
