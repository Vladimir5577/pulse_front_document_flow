'use client';

import type { ReactNode } from 'react';
import { Skeleton } from '@heroui/react';

import { cn } from '@/lib/utils';

type DetailSkeletonProps = {
  /** Кнопка «Назад» / закрытия панели — остаётся рабочей, пока грузится деталь. */
  leading?: ReactNode;
  /** Пар «подпись — значение». */
  fields?: number;
  className?: string;
};

type DetailPanelSkeletonProps = DetailSkeletonProps & {
  /**
   * `toolbar` — над карточкой заголовка ряд кнопок (назад/закрыть слева, действия справа);
   * `card` — «Назад» в одном ряду с заголовком, вкладки внутри карточки (документы, ознакомление).
   */
  variant?: 'toolbar' | 'card';
  tabs?: boolean;
};

/** Скринридер слышит загрузку, как раньше у Spinner (role="status"); видимой подписи нет. */
function LoadingStatus() {
  return (
    <span role="status" className="sr-only">
      Загрузка
    </span>
  );
}

function TabPills() {
  return (
    <div aria-hidden="true" className="flex shrink-0 gap-2">
      <Skeleton animationType="pulse" className="h-8 w-24 rounded-full" />
      <Skeleton animationType="pulse" className="h-8 w-24 rounded-full" />
      <Skeleton animationType="pulse" className="h-8 w-20 rounded-full" />
    </div>
  );
}

function TitleLines() {
  return (
    <div aria-hidden="true" className="min-w-0 flex-1 space-y-2">
      <Skeleton animationType="pulse" className="h-6 w-2/3 rounded" />
      <Skeleton animationType="pulse" className="h-4 w-1/2 rounded" />
    </div>
  );
}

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
 * Первая загрузка правой панели детали: раскладка `documents-flow-detail-tabs`
 * (px-4 pt-4, карточка заголовка rounded-xl p-3, вкладки, поля).
 */
export function DetailPanelSkeleton({
  leading,
  fields = 6,
  className,
  variant = 'toolbar',
  tabs = true,
}: DetailPanelSkeletonProps) {
  return (
    <div className={cn('flex min-h-0 w-full flex-1 flex-col gap-4 px-4 pt-4', className)}>
      <LoadingStatus />
      {variant === 'toolbar' ? (
        <>
          <div className="flex h-8 shrink-0 items-center gap-2">
            {leading}
            <Skeleton
              animationType="pulse"
              aria-hidden="true"
              className="ms-auto h-8 w-28 rounded-xl"
            />
          </div>
          <div aria-busy="true" className="flex flex-col gap-4">
            <div aria-hidden="true" className="border-border shrink-0 rounded-xl border p-3">
              <TitleLines />
            </div>
            {tabs ? <TabPills /> : null}
            <FieldRows count={fields} />
          </div>
        </>
      ) : (
        <>
          <div className="border-border shrink-0 space-y-3 rounded-xl border p-3">
            <div className="flex min-w-0 items-start gap-1">
              {leading}
              <TitleLines />
            </div>
            {tabs ? <TabPills /> : null}
          </div>
          <div aria-busy="true">
            <FieldRows count={fields} />
          </div>
        </>
      )}
    </div>
  );
}

/** Первая загрузка страницы карточки или формы: «Назад», заголовок, блок полей. */
export function DetailPageSkeleton({ leading, fields = 6, className }: DetailSkeletonProps) {
  return (
    <div className={cn('space-y-4 p-2 md:p-6', className)}>
      <LoadingStatus />
      {leading ?? (
        <Skeleton animationType="pulse" aria-hidden="true" className="h-8 w-28 rounded-xl" />
      )}
      <div aria-busy="true" className="space-y-4">
        <Skeleton animationType="pulse" aria-hidden="true" className="h-7 w-1/2 rounded" />
        <div className="border-border rounded-xl border p-4">
          <FieldRows count={fields} />
        </div>
      </div>
    </div>
  );
}
