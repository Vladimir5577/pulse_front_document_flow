'use client';

import { formatValueMillions } from '@/lib/utils';

interface RadialChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    color?: string;
    payload?: { label?: string; value?: number | null; fill?: string };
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
    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs/relaxed shadow-xl">
      <div className="flex w-full items-center justify-between gap-1">
        <span className="flex items-center gap-1 text-muted-foreground">
          <span className="inline-block size-2 shrink-0 rounded-sm" style={{ backgroundColor: swatch }} />
          {`${row.label ?? ''}:`}
        </span>
        <span className="font-bold">{row.value == null ? '—' : formatValueWithUnit(row.value, unit)}</span>
      </div>
    </div>
  );
}
