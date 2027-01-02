'use client';

import { formatValueMillions } from '@/lib/utils';
import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

interface StackedChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string | number;
    payload?: StackedChartDatum;
  }>;
  stackSeries?: StackedChartStackSeries[];
  unit?: string;
}

function formatValueWithUnit(value: number, unit?: string): string {
  const formatted = formatValueMillions(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function StackedChartTooltip({ active, payload, stackSeries, unit }: StackedChartTooltipProps) {
  if (!active || !payload?.length || !payload[0]?.payload) {
    return null;
  }

  const itemPayload = payload[0].payload;
  const title = itemPayload.tooltipLabel ?? itemPayload.label ?? '';

  if (stackSeries?.length) {
    return (
      <div className="grid min-w-36 items-start gap-1.5 rounded-lg border border-border/50 bg-overlay text-overlay-foreground px-2.5 py-1.5 text-xs/relaxed shadow-overlay">
        <div className="font-medium text-foreground">{title}</div>
        {stackSeries.map((series) => {
          const raw = itemPayload[series.dataKey];
          const num = typeof raw === 'number' ? raw : Number(raw ?? 0);
          return (
            <div key={series.dataKey} className="flex w-full items-center justify-between gap-3">
              <span className="flex max-w-[200px] items-center gap-1.5 text-muted">
                <span className="inline-block size-2 shrink-0 rounded-sm" style={{ backgroundColor: series.color }} />
                <span className="truncate">{series.name}</span>
              </span>
              <span className="font-mono font-medium tabular-nums">{formatValueWithUnit(num, unit)}</span>
            </div>
          );
        })}
        <div className="mt-1 flex w-full items-center justify-between gap-2 border-t border-border/50 pt-1.5 font-medium">
          <span className="text-muted">Всего</span>
          <span>{formatValueWithUnit(Number(itemPayload.value ?? 0), unit)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-overlay text-overlay-foreground px-2.5 py-1.5 text-xs/relaxed shadow-overlay">
      <div className="flex w-full items-center justify-between gap-1">
        <span className="text-muted">{`${title}:`}</span>
        <span className="font-bold">
          {formatValueWithUnit(Number(itemPayload.value ?? 0), unit)}
        </span>
      </div>
    </div>
  );
}
