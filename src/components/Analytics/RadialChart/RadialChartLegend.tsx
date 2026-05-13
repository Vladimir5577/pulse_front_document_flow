'use client';

import { cn, formatValueMillions } from '@/lib/utils';

export interface RadialChartLegendDatum {
  label?: string;
  value?: number;
  fill?: string;
}

interface RadialChartLegendProps {
  data: RadialChartLegendDatum[];
  onChartClick?: (clickIndex: number) => void;
}

export function RadialChartLegend({ data, onChartClick }: RadialChartLegendProps) {
  const handleLegendClick = (index: number) => {
    if (Number.isInteger(index) && index >= 0) {
      onChartClick?.(index);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      {data.map((item, index) => {
        const label = String(item.label ?? '');
        const rowClass = cn(
          'flex w-full items-center justify-between gap-2',
          onChartClick && 'cursor-pointer rounded-sm text-left',
        );
        const inner = (
          <>
            <span className="flex items-center gap-1 text-muted-foreground">
              <span
                className="inline-block size-2 shrink-0 rounded-sm"
                style={{ backgroundColor: item.fill ?? 'var(--muted-foreground)' }}
              />
              {label}
            </span>
            <span className="font-bold">{formatValueMillions(Number(item.value ?? 0))}</span>
          </>
        );

        if (onChartClick) {
          return (
            <button
              key={`${label}-${index}`}
              type="button"
              className={cn(
                rowClass,
                'border-0 bg-transparent p-0 font-inherit [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none',
              )}
              onClick={() => handleLegendClick(index)}
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={`${label}-${index}`} className={rowClass}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
