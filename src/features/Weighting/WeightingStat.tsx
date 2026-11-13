import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type StatTone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral';

const TONE_CLASS: Record<StatTone, string> = {
  accent: 'bg-accent/10 text-accent ring-accent/15',
  success: 'bg-success/10 text-success ring-success/15',
  warning: 'bg-warning/10 text-warning ring-warning/15',
  danger: 'bg-danger/10 text-danger ring-danger/15',
  neutral: 'bg-default/60 text-muted ring-separator/60',
};

export function WeightingStat({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: StatTone;
}) {
  return (
    <div className="border-separator/60 bg-surface relative overflow-hidden rounded-xl border p-3.5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-muted text-xs font-medium">{label}</span>
        {icon ? (
          <span
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-lg ring-1',
              TONE_CLASS[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl leading-none font-semibold tabular-nums">{value}</p>
      {hint ? <p className="text-muted mt-1.5 text-[11px] leading-snug">{hint}</p> : null}
    </div>
  );
}
