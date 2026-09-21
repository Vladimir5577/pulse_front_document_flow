'use client';

import { cn } from '@/lib/utils';
import type { PurchaseListItem } from '@/types/features/purchases';

import type { PurchaseChipColor } from '../utils';
import { displayPurchaseStatusLabel, getPurchaseProgress, PURCHASE_PROGRESS_STAGES } from '../utils';

/** Заливка пройденных сегментов прогресса. Трек — bg-default. */
const PROGRESS_FILL: Record<PurchaseChipColor, string> = {
  accent: 'bg-accent',
  danger: 'bg-danger',
  default: 'bg-muted',
  success: 'bg-success',
  warning: 'bg-warning',
};

interface PurchaseProgressCellProps {
  status: PurchaseListItem['status'];
  currentStage?: PurchaseListItem['currentStage'];
  /** Счётчик «4 / 9» под полосой: в узкой панели директора сегменты мелкие и цифра помогает,
   *  в списке во всю ширину — шум. */
  withCounter?: boolean;
}

/** Позиция заявки на пути: сегмент на каждую веху статуса. Заменяет чип статуса в таблицах. */
export function PurchaseProgressCell({ status, currentStage, withCounter = false }: PurchaseProgressCellProps) {
  const { step, total, tone } = getPurchaseProgress(status.value);
  const done = step + 1; // CANCELLED → step -1 → ни одного залитого сегмента
  const isCancelled = status.value === 'CANCELLED';
  const label = displayPurchaseStatusLabel(status, currentStage);

  return (
    <div className={cn('flex w-full flex-col gap-1', isCancelled && 'opacity-50')}>
      <span className="text-foreground truncate text-xs leading-tight">{label}</span>
      <span
        aria-label={`Прогресс: ${label}, веха ${done} из ${total}`}
        aria-valuemax={total}
        aria-valuemin={0}
        aria-valuenow={done}
        className="flex gap-0.5"
        role="progressbar"
      >
        {PURCHASE_PROGRESS_STAGES.map((stage, index) => (
          <span
            key={stage.value}
            className={cn('h-2 flex-1 rounded-xs', index < done ? PROGRESS_FILL[tone] : 'bg-default')}
            title={stage.label}
          />
        ))}
      </span>
      {withCounter ? (
        <span className="text-muted text-[11px] leading-tight tabular-nums">{done} / {total}</span>
      ) : null}
    </div>
  );
}
