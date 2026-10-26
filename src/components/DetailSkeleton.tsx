'use client';

import type { ReactNode } from 'react';
import { Skeleton } from '@heroui/react';

import { cn } from '@/lib/utils';

type DetailSkeletonProps = {
  /** Кнопка «Назад» и т.п. — остаётся рабочей, пока грузится деталь. */
  leading?: ReactNode;
  /** Пар «подпись — значение». */
  fields?: number;
  className?: string;
};

function FieldRows({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      {Array.from({ length: Math.max(1, count) }, (_, index) => (
        <div key={index} className="flex flex-col gap-1.5">
          <Skeleton animationType="pulse" className="h-3 w-24 rounded" />
          <Skeleton
            animationType="pulse"
            className={cn('h-4 rounded', index % 3 === 1 ? 'w-1/2' : 'w-3/4')}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Первая загрузка правой панели детали: карточка заголовка, вкладки, поля.
 * Раскладка как у `documents-flow-detail-tabs` (px-4 pt-4, карточка rounded-xl p-3).
 */
export function DetailPanelSkeleton({ leading, fields = 6, className }: DetailSkeletonProps) {
  return (
    <div
      aria-busy="true"
      className={cn('flex min-h-0 w-full flex-1 flex-col gap-4 px-4 pt-4', className)}
    >
      {leading ? <div className="flex shrink-0">{leading}</div> : null}
      <div aria-hidden="true" className="border-border shrink-0 space-y-2 rounded-xl border p-3">
        <Skeleton animationType="pulse" className="h-6 w-2/3 rounded" />
        <Skeleton animationType="pulse" className="h-4 w-1/2 rounded" />
      </div>
      <div aria-hidden="true" className="flex shrink-0 gap-2">
        <Skeleton animationType="pulse" className="h-8 w-24 rounded-full" />
        <Skeleton animationType="pulse" className="h-8 w-24 rounded-full" />
        <Skeleton animationType="pulse" className="h-8 w-20 rounded-full" />
      </div>
      <FieldRows count={fields} />
    </div>
  );
}

/** Первая загрузка страницы карточки или формы: «Назад», заголовок, блок полей. */
export function DetailPageSkeleton({ leading, fields = 6, className }: DetailSkeletonProps) {
  return (
    <div aria-busy="true" className={cn('space-y-4 p-2 md:p-6', className)}>
      {leading ?? (
        <Skeleton animationType="pulse" aria-hidden="true" className="h-8 w-28 rounded-xl" />
      )}
      <Skeleton animationType="pulse" aria-hidden="true" className="h-7 w-1/2 rounded" />
      <div className="border-border rounded-xl border p-4">
        <FieldRows count={fields} />
      </div>
    </div>
  );
}
