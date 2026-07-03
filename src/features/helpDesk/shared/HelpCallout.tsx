import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type HelpCalloutVariant = 'tip' | 'warning';

type HelpCalloutProps = {
  children: ReactNode;
  title: string;
  variant?: HelpCalloutVariant;
};

const variantClassName: Record<HelpCalloutVariant, string> = {
  tip: 'border-accent/30 bg-accent/10',
  warning: 'border-warning/30 bg-warning/10',
};

export function HelpCallout({ children, title, variant = 'tip' }: HelpCalloutProps) {
  return (
    <aside
      className={cn(
        'rounded-xl border px-4 py-3 text-sm leading-relaxed',
        variantClassName[variant],
      )}
    >
      <p className="text-foreground mb-1 font-medium">{title}</p>
      <div className="text-muted">{children}</div>
    </aside>
  );
}
