'use client';

import { formatValueMillions } from '@/lib/utils';

export interface RadialChartLegendDatum {
  label?: string;
  value?: number;
  fill?: string;
}

interface RadialChartLegendProps {
  data: RadialChartLegendDatum[];
}

export function RadialChartLegend({ data }: RadialChartLegendProps) {
  return (
    <div className="flex flex-col gap-1">
      {data.map((item, index) => {
        const label = String(item.label ?? '');
        return (
          <div key={`${label}-${index}`} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-muted-foreground">
              <span
                className="inline-block size-2 shrink-0 rounded-sm"
                style={{ backgroundColor: item.fill ?? 'var(--muted-foreground)' }}
              />
              {label}
            </span>
            <span className="font-bold">{formatValueMillions(Number(item.value ?? 0))}</span>
          </div>
        );
      })}
    </div>
  );
}
