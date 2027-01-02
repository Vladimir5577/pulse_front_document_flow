'use client';

import { Card, Skeleton } from '@heroui/react';

interface AnalyticsChartSkeletonProps {
  showSlider?: boolean;
}

export function AnalyticsChartSkeleton({ showSlider = true }: AnalyticsChartSkeletonProps) {
  return (
    <div aria-busy aria-label="Загрузка графика">
      <div className="max-w-[1500px]">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5">
          <div className="col-span-1 flex flex-col gap-2 md:col-span-2">
            <Card className="min-h-full">
              <Card.Header>
                <Skeleton className="h-7 w-72 max-w-full rounded-md" />
                <Skeleton className="mb-2 mt-2 h-4 w-56 max-w-full rounded-md" />
              </Card.Header>
              <Card.Content className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-12 rounded-full" />
                  <Skeleton className="h-4 w-40 rounded-md" />
                </div>
                <Skeleton className="aspect-video min-h-[220px] w-full rounded-xl" />
                {showSlider ? (
                  <div className="grid gap-2 pr-[15px] pt-1.5">
                    <Skeleton className="h-5 w-full rounded-xl" />
                    <div className="flex justify-between">
                      <Skeleton className="h-3 w-14 rounded-sm" />
                      <Skeleton className="h-3 w-14 rounded-sm" />
                    </div>
                  </div>
                ) : null}
              </Card.Content>
            </Card>
          </div>

          <Card className="flex flex-col">
            <Card.Header className="items-center pb-0">
              <Skeleton className="h-6 w-48 max-w-full rounded-md" />
              <Skeleton className="mt-2 h-6 w-28 rounded-md" />
            </Card.Header>
            <Card.Content className="flex flex-1 flex-col items-center gap-4 pb-6 pt-4">
              <div className="flex w-full flex-wrap justify-center gap-2">
                <Skeleton className="h-4 w-24 rounded-sm" />
                <Skeleton className="h-4 w-28 rounded-sm" />
                <Skeleton className="h-4 w-20 rounded-sm" />
              </div>
              <Skeleton className="my-auto size-56 rounded-full" />
            </Card.Content>
          </Card>
        </div>
      </div>

      <Skeleton className="mt-4 h-3.5 w-44 rounded-sm" />
    </div>
  );
}
