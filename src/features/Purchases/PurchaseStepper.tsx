'use client';

import { Check } from '@gravity-ui/icons';

import { PURCHASE_STEPPER_STEPS } from './constants';

interface PurchaseStepperProps {
  status: string;
}

/**
 * Горизонтальный степпер основного пути заявки.
 * REJECTED показывается как остановка на шаге «На согласовании»,
 * CANCELLED — отдельной плашкой (степпер приглушён).
 */
export function PurchaseStepper({ status }: PurchaseStepperProps) {
  const isCancelled = status === 'CANCELLED';
  /* REJECTED — остановка на шаге «Новая» (заявка вернулась к автору и пойдёт по кругу заново);
     APPROVERS_DONE — мгновенный проходной статус, в степпере равен шагу согласования. */
  const effectiveStatus = status === 'REJECTED'
    ? 'NEW'
    : status === 'APPROVERS_DONE'
      ? 'APPROVERS_PENDING'
      : status;
  const currentIndex = PURCHASE_STEPPER_STEPS.findIndex((step) => step.value === effectiveStatus);

  return (
    <div className={`flex items-start ${isCancelled ? 'opacity-40' : ''}`}>
      {PURCHASE_STEPPER_STEPS.map((step, index) => {
        const isDone = currentIndex > index || status === 'DONE';
        const isCurrent = !isCancelled && currentIndex === index && status !== 'DONE';
        const isRejectedHere = status === 'REJECTED' && step.value === 'NEW';

        let circleClass = 'border-default-300 bg-transparent';
        if (isDone) {
          circleClass = 'border-success bg-success-50 text-success';
        } else if (isRejectedHere) {
          circleClass = 'border-danger bg-danger-50 text-danger';
        } else if (isCurrent) {
          circleClass = 'border-accent bg-accent text-white';
        }

        return (
          <div key={step.value} className="flex flex-1 flex-col items-center text-center">
            <div
              className={`flex size-6 items-center justify-center rounded-full border-2 text-xs ${circleClass}`}
              aria-hidden
            >
              {isDone ? <Check className="size-3.5" /> : null}
            </div>
            <div
              className={`mt-1.5 text-[11px] leading-tight ${
                isCurrent || isRejectedHere ? 'font-medium text-foreground' : 'text-muted'
              }`}
            >
              {isRejectedHere ? 'Возвращено' : step.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
