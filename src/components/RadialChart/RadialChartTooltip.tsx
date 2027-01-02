'use client';

import { formatValueMillions } from '@/lib/utils';

interface RadialChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    color?: string;
    payload?: { label?: string; value?: number; fill?: string };
  }>;
  unit?: string;
}

function formatValueWithUnit(value: number, unit?: string): string {
  const formatted = formatValueMillions(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function RadialChartTooltip({ active, payload, unit }: RadialChartTooltipProps) {
  if (!active || !payload?.length) {
    return null;
  }
  const row = payload[0].payload;
  if (!row) {
    return null;
  }
  const swatch = String(row.fill ?? payload[0].color ?? 'currentColor');
  return (
    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-overlay text-overlay-foreground px-2.5 py-1.5 text-xs/relaxed shadow-overlay">
      <div className="flex w-full items-center justify-between gap-1">
        <span className="flex items-center gap-1 text-muted">
          <span className="inline-block size-2 shrink-0 rounded-sm" style={{ backgroundColor: swatch }} />
          {`${row.label ?? ''}:`}
        </span>
        <span className="font-bold">{formatValueWithUnit(Number(row.value ?? 0), unit)}</span>
      </div>
    </div>
  );
}
