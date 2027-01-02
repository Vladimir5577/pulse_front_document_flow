'use client';

import { Check, Minus, Xmark } from '@gravity-ui/icons';

import type { PurchaseStage } from '@/types/features/purchases';

import { visiblePurchaseStages } from '../utils/utils';

interface PurchaseStepperProps {
  status: string;
  /** Этапы маршрута этой заявки; у каждой свои. */
  stages: PurchaseStage[];
}

interface Cell {
  key: string;
  label: string;
  hint?: string;
  state: 'done' | 'current' | 'rejected' | 'skipped' | 'future';
}

/**
 * Путь заявки одной лентой: по этапу на веху.
 *
 * Оплата, поставка и закрытие тоже приходят этапами, поэтому второй, зашитой в
 * код ленты статусов здесь больше нет: маршрут описывает весь путь до архива, и
 * добавленный админом этап появляется в ленте сам.
 *
 * Группировать ничего не нужно — параллельные подписи это задачи внутри этапа, и
 * иерархию отдаёт сервер. Раньше фронт собирал вехи по совпадающим номерам, то
 * есть повторял правило, живущее на бэкенде.
 */
export function PurchaseStepper({ status, stages }: PurchaseStepperProps) {
  const isCancelled = status === 'CANCELLED';

  const cells: Cell[] = visiblePurchaseStages(stages).map((stage) => {
    const decidedBy = stage.tasks
      .map((task) => task.decidedBy?.name)
      .filter((name): name is string => Boolean(name));

    let state: Cell['state'] = 'future';
    if (stage.tasks.some((task) => task.decision.value === 'REJECTED')) {
      state = 'rejected';
    } else if (stage.status.value === 'COMPLETED') {
      state = 'done';
    } else if (stage.status.value === 'SKIPPED') {
      state = 'skipped';
    } else if (stage.isActive) {
      state = 'current';
    }

    const names = [...new Set(stage.tasks.map((task) => task.title.trim()).filter(Boolean))];

    return {
      key: `stage-${stage.id}`,
      label: names.length > 1 ? `${stage.purpose.label}, ${names.join(', ')}` : stage.title,
      // Пока людей не выбрали, показываем это прямо: иначе этап без задач
      // читается как пустой провал в маршруте.
      hint: stage.awaitingAssignment
        ? 'ожидает назначения'
        : decidedBy.length > 0
          ? [...new Set(decidedBy)].join(', ')
          : undefined,
      state,
    };
  });

  if (cells.length === 0) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-start justify-start gap-x-3 gap-y-2 ${isCancelled ? 'opacity-40' : ''}`}>
      {cells.map((cell) => {
        let circleClass = 'border-border-secondary bg-transparent';
        if (cell.state === 'done') {
          circleClass = 'border-success bg-success-soft text-success-soft-foreground';
        } else if (cell.state === 'rejected') {
          circleClass = 'border-danger bg-danger-soft text-danger-soft-foreground';
        } else if (cell.state === 'skipped') {
          circleClass = 'border-border bg-transparent text-muted';
        } else if (cell.state === 'current' && !isCancelled) {
          circleClass = 'border-accent bg-accent text-accent-foreground';
        }

        return (
          <div key={cell.key} className="flex w-20 flex-col items-center text-center">
            <div
              className={`flex size-6 items-center justify-center rounded-full border-2 text-xs ${circleClass}`}
              aria-hidden
            >
              {cell.state === 'done' ? <Check className="size-3.5" /> : null}
              {cell.state === 'rejected' ? <Xmark className="size-3.5" /> : null}
              {cell.state === 'skipped' ? <Minus className="size-3.5" /> : null}
            </div>
            <div
              className={`mt-1.5 break-words text-2xs leading-tight ${
                cell.state === 'current' || cell.state === 'rejected'
                  ? 'font-medium text-foreground'
                  : 'text-muted'
              }`}
            >
              {cell.label}
            </div>
            {cell.hint ? (
              <div className="break-words text-3xs leading-tight text-muted">{cell.hint}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
