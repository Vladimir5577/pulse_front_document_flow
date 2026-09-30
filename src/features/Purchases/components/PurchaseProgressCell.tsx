'use client';

import { cn } from '@/lib/utils';
import type { PurchaseListItem, PurchaseStageSummary } from '@/types/features/purchases';

import { displayPurchaseStatusLabel, visiblePurchaseStages } from '../utils/utils';

interface PurchaseProgressCellProps {
  status: PurchaseListItem['status'];
  currentStage?: PurchaseListItem['currentStage'];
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
  stages = [],
  withCounter = false,
}: PurchaseProgressCellProps) {
  const route = visiblePurchaseStages(stages);
  const reached = route.filter(
    (stage) => stage.status.value === 'COMPLETED' || stage.isActive,
  ).length;
  const isCancelled = status.value === 'CANCELLED';
  const isRejected = status.value === 'REJECTED';
  const label = currentStage?.title || displayPurchaseStatusLabel(status, currentStage);

  return (
    <div className={cn('flex w-full flex-col gap-1', isCancelled && 'opacity-50')}>
      <span className="text-foreground truncate text-xs leading-tight">{label}</span>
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
                stage.status.value === 'COMPLETED' && 'bg-success',
                stage.isActive && (isRejected ? 'bg-danger' : 'bg-warning'),
                stage.status.value !== 'COMPLETED' && !stage.isActive && 'bg-default',
              )}
              title={stage.title}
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
