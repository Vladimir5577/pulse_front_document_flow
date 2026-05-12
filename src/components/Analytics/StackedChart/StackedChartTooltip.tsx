'use client';

import { formatValueMillions } from '@/lib/utils';

interface StackedChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      label?: string;
      value?: number;
    };
  }>;
}

export function StackedChartTooltip({ active, payload }: StackedChartTooltipProps) {
  if (!active || !payload?.length || !payload[0]?.payload) {
    return null;
  }

  const itemPayload = payload[0].payload;

  return (
    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs/relaxed shadow-xl">
      <div className="flex w-full items-center justify-between gap-1">
        <span className="text-muted-foreground">{`${itemPayload.label ?? ''}:`}</span>
        <span className="font-bold">
          {formatValueMillions(Number(itemPayload.value ?? 0))}
        </span>
      </div>
    </div>
  );
}
