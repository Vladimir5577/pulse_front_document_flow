'use client';

import { Check, CircleDashed, CircleCheck, Clock } from '@gravity-ui/icons';

import { cn } from '@/lib/utils';

import { CITIZEN_APPEAL_STATUS_CHOICES } from './constants';

const STEP_ICON: Record<string, typeof CircleDashed> = {
  new: CircleDashed,
  in_progress: Clock,
  done: CircleCheck,
};

type StepState = 'completed' | 'current' | 'upcoming';

interface CitizenAppealStatusTrackerProps {
  status: string;
  className?: string;
}

/** Визуальный трекер прохождения обращения: Новое → В работе → Обработано. */
export function CitizenAppealStatusTracker({ status, className }: CitizenAppealStatusTrackerProps) {
  const currentIndex = Math.max(
    0,
    CITIZEN_APPEAL_STATUS_CHOICES.findIndex((choice) => choice.value === status),
  );
  const isFinished = status === 'done';

  const getStepState = (index: number): StepState => {
    if (isFinished || index < currentIndex) {
      return 'completed';
    }

    return index === currentIndex ? 'current' : 'upcoming';
  };

  return (
    <ol className={cn('flex w-full items-start', className)} aria-label="Прогресс обработки обращения">
      {CITIZEN_APPEAL_STATUS_CHOICES.map((choice, index) => {
        const state = getStepState(index);
        const StepIcon = state === 'completed' ? Check : (STEP_ICON[choice.value] ?? CircleDashed);
        const isLast = index === CITIZEN_APPEAL_STATUS_CHOICES.length - 1;

        return (
          <li key={choice.value} className={cn('flex items-start', isLast ? 'shrink-0' : 'flex-1')}>
            <div className="flex min-w-[72px] flex-col items-center gap-1.5 text-center">
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full border-2 transition-colors',
                  state === 'completed' && 'border-accent bg-accent text-accent-foreground',
                  state === 'current' && 'border-accent bg-accent/10 text-accent',
                  state === 'upcoming' && 'border-border bg-transparent text-muted',
                )}
                aria-current={state === 'current' ? 'step' : undefined}
              >
                <StepIcon className="size-4.5" />
              </span>
              <span
                className={cn(
                  'text-xs leading-tight font-medium',
                  state === 'upcoming' ? 'text-muted' : 'text-foreground',
                )}
              >
                {choice.label}
              </span>
            </div>

            {!isLast ? (
              <span
                className={cn(
                  'mx-2 mt-4 h-0.5 min-w-4 flex-1 rounded-full transition-colors',
                  index < currentIndex || isFinished ? 'bg-accent' : 'bg-border',
                )}
                aria-hidden
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
