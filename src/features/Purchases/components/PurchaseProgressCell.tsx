'use client';

import { cn } from '@/lib/utils';
import type { PurchaseListItem, PurchaseStageSummary } from '@/types/features/purchases';

import { displayPurchaseStatusLabel, visiblePurchaseStages } from '../utils/utils';

interface PurchaseProgressCellProps {
  status: PurchaseListItem['status'];
  currentStage?: PurchaseListItem['currentStage'];
  /** Все позиции сняты: вместо названия этапа пишем «Не закупать». */
  allExcluded?: boolean;
  /** Этапы этой заявки. Пусто у черновика: маршрут собирается при подаче. */
  stages?: PurchaseStageSummary[];
  /** Счётчик «4 / 9» под полосой: в узкой панели директора сегменты мелкие и цифра помогает,
   *  в списке во всю ширину — шум. */
  withCounter?: boolean;
}

/** Позиция заявки на её маршруте: сегмент на каждый этап. Заменяет чип статуса в таблицах. */
export function PurchaseProgressCell({
  status,
  currentStage,
  allExcluded = false,
  stages = [],
  withCounter = false,
}: PurchaseProgressCellProps) {
  const route = visiblePurchaseStages(stages);
  const reached = route.filter(
    (stage) => stage.status.value === 'COMPLETED' || stage.isActive,
  ).length;
  const isCancelled = status.value === 'CANCELLED';
  const isRejected = status.value === 'REJECTED';
  const overdue = route.some((stage) => stage.overdue);
  const label = allExcluded
    ? 'Не закупать'
    : (currentStage?.title || displayPurchaseStatusLabel(status, currentStage));

  return (
    <div className={cn('flex w-full flex-col gap-1', isCancelled && 'opacity-50')}>
      <span className={cn('truncate text-xs leading-tight', overdue || allExcluded ? 'text-danger font-medium' : 'text-foreground')}>
        {label}
      </span>
      {route.length > 0 ? (
        <span
          aria-label={`Прогресс: ${label}, этап ${reached} из ${route.length}`}
          aria-valuemax={route.length}
          aria-valuemin={0}
          aria-valuenow={reached}
          className="flex gap-0.5"
          role="progressbar"
        >
          {route.map((stage) => (
            <span
              key={stage.id}
              className={cn(
                'h-2 flex-1 rounded-xs',
                stage.overdue && 'bg-danger',
                !stage.overdue && stage.status.value === 'COMPLETED' && 'bg-success',
                !stage.overdue && stage.isActive && (isRejected ? 'bg-danger' : 'bg-warning'),
                !stage.overdue && stage.status.value !== 'COMPLETED' && !stage.isActive && 'bg-default',
              )}
              title={stage.overdue ? `${stage.title}: просрочено` : stage.title}
            />
          ))}
        </span>
      ) : null}
      {withCounter && route.length > 0 ? (
        <span className="text-muted text-[11px] leading-tight tabular-nums">
          {reached} / {route.length}
        </span>
      ) : null}
    </div>
  );
}
