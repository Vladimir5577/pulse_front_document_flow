'use client';

import { Card, Skeleton } from '@heroui/react';

/** Первая загрузка дашборда: раскладка как у графика (подсказка, карточка тренда, карточка структуры). */
export function AnalyticsUniversalChartSkeleton() {
  return (
    <div className="max-w-[1500px]" aria-busy="true">
      <Skeleton animationType="pulse" aria-hidden="true" className="mb-4 h-16 w-full rounded-2xl" />
      <div
        aria-hidden="true"
        className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5"
      >
        <Card className="col-span-1 min-h-full md:col-span-2">
          <Card.Header className="gap-3">
            <Skeleton animationType="pulse" className="h-7 w-56 max-w-full rounded" />
            <Skeleton animationType="pulse" className="mb-2 h-4 w-72 max-w-full rounded" />
          </Card.Header>
          <Card.Content className="flex flex-col gap-3">
            <Skeleton animationType="pulse" className="h-7 w-52 rounded-full" />
            <Skeleton
              animationType="pulse"
              className="aspect-video min-h-[220px] w-full rounded-xl"
            />
          </Card.Content>
        </Card>

        <Card className="flex flex-col">
          <Card.Header className="items-center gap-3 pb-0">
            <Skeleton animationType="pulse" className="h-5 w-3/4 rounded" />
            <Skeleton animationType="pulse" className="h-7 w-24 rounded" />
          </Card.Header>
          <Card.Content className="flex flex-1 flex-col gap-2 pb-0">
            <Skeleton animationType="pulse" className="h-4 w-2/3 rounded" />
            <Skeleton animationType="pulse" className="h-4 w-1/2 rounded" />
            <Skeleton
              animationType="pulse"
              className="mx-auto aspect-square w-full min-h-[260px] max-h-[360px] max-w-[360px] rounded-full"
            />
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
