'use client';

import { Check, Xmark } from '@gravity-ui/icons';

import type { PurchaseStep } from '@/types/features/purchases';

import { PURCHASE_EXECUTION_STEPS } from '../constants';

interface PurchaseStepperProps {
  status: string;
  /** Шаги маршрута этой заявки; у каждой свои. */
  steps: PurchaseStep[];
}

interface Cell {
  key: string;
  label: string;
  hint?: string;
  state: 'done' | 'current' | 'rejected' | 'future';
}

/**
 * Путь заявки одной лентой: сначала шаги маршрута согласования, затем конвейер
 * исполнения статусами.
 *
 * Две части, потому что это две разные оси. Маршрут у каждой заявки свой —
 * быстрая проходит один шаг, обычная до шести. Конвейер одинаков для всех и
 * остаётся статусами: отчётность должна уметь спросить «покажи все оплаченные»
 * независимо от того, кто их согласовывал.
 *
 * Рисовать только маршрут нельзя — после APPROVED карточка обрывалась бы, и
 * никто не видел бы, где заявка.
 *
 * Вехи считаем по фактическим позициям шагов, а не по их количеству: позиция
 * профильных замов в маршруте зарезервирована и остаётся пустой, если директор
 * никого не отметил, а бухгалтерия с юристами стоят на одной позиции вдвоём.
 */
export function PurchaseStepper({ status, steps }: PurchaseStepperProps) {
  const isCancelled = status === 'CANCELLED';
  const routeDone = !['DRAFT', 'ON_APPROVAL', 'REJECTED'].includes(status);

  // Параллельные шаги (одинаковый position) — одна веха: ждём всех
  const positions = [...new Set(steps.map((step) => step.position))].sort((a, b) => a - b);

  const routeCells: Cell[] = positions.map((position) => {
    const atPosition = steps.filter((step) => step.position === position);
    const labels = atPosition.map(
      (step) => step.title ?? step.approverRole?.label ?? step.approverUser?.name ?? 'Согласование',
    );
    const decidedBy = atPosition
      .map((step) => step.decidedBy?.name)
      .filter((name): name is string => Boolean(name));

    let state: Cell['state'] = 'future';
    if (atPosition.some((step) => step.decision.value === 'REJECTED')) {
      state = 'rejected';
    } else if (routeDone || atPosition.every((step) => step.decision.value === 'APPROVED')) {
      state = 'done';
    } else if (atPosition.some((step) => step.isActive)) {
      state = 'current';
    }

    return {
      key: `route-${position}`,
      label: [...new Set(labels)].join(' + '),
      hint: decidedBy.length > 0 ? decidedBy.join(', ') : undefined,
      state,
    };
  });

  const tailOrder = PURCHASE_EXECUTION_STEPS.map((step) => step.value);
  const currentTailIndex = tailOrder.indexOf(status);

  const tailCells: Cell[] = PURCHASE_EXECUTION_STEPS.map((step, index) => ({
    key: `exec-${step.value}`,
    label: step.label,
    state:
      currentTailIndex === -1
        ? 'future'
        : currentTailIndex > index || status === 'DONE'
          ? 'done'
          : currentTailIndex === index
            ? 'current'
            : 'future',
  }));

  const cells = [...routeCells, ...tailCells];
  if (cells.length === 0) {
    return null;
  }

  return (
    <div className={`flex items-start ${isCancelled ? 'opacity-40' : ''}`}>
      {cells.map((cell) => {
        let circleClass = 'border-default-300 bg-transparent';
        if (cell.state === 'done') {
          circleClass = 'border-success bg-success-50 text-success';
        } else if (cell.state === 'rejected') {
          circleClass = 'border-danger bg-danger-50 text-danger';
        } else if (cell.state === 'current' && !isCancelled) {
          circleClass = 'border-accent bg-accent text-white';
        }

        return (
          <div key={cell.key} className="flex flex-1 flex-col items-center text-center">
            <div
              className={`flex size-6 items-center justify-center rounded-full border-2 text-xs ${circleClass}`}
              aria-hidden
            >
              {cell.state === 'done' ? <Check className="size-3.5" /> : null}
              {cell.state === 'rejected' ? <Xmark className="size-3.5" /> : null}
            </div>
            <div
              className={`mt-1.5 text-[11px] leading-tight ${
                cell.state === 'current' || cell.state === 'rejected'
                  ? 'font-medium text-foreground'
                  : 'text-muted'
              }`}
            >
              {cell.label}
            </div>
            {cell.hint ? <div className="text-[10px] leading-tight text-muted">{cell.hint}</div> : null}
          </div>
        );
      })}
    </div>
  );
}
