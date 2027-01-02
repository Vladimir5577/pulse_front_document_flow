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
          <Skeleton className="h-4 w-24 rounded-sm" />
          <Skeleton className="h-4 min-w-0 flex-1 max-w-52 rounded-sm" />
          <Skeleton className="hidden h-4 w-32 rounded-sm sm:block" />
          <Skeleton className="hidden h-4 w-20 rounded-sm md:block" />
        </div>
      ))}
    </div>
  );
}
