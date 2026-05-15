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
  /** Строка легенды с этим индексом подчёркивается (>= 0). */
  selectedLegendIndex?: number;
}

export function RadialChartLegend({ data, onChartClick, selectedLegendIndex }: RadialChartLegendProps) {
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
        const isLegendSelected =
          selectedLegendIndex !== undefined &&
          selectedLegendIndex >= 0 &&
          index === selectedLegendIndex;
        const inner = (
          <>
            <span
              style={{ textDecorationColor: 'var(--color-accent)' }}
              className={cn(
                'flex items-center gap-1 text-sm',
                isLegendSelected && 'underline decoration-foreground underline-offset-4',
              )}
            >
              <span
                className="inline-block size-2 shrink-0 rounded-sm"
                style={{ backgroundColor: item.fill ?? 'var(--muted-foreground)' }}
              />
              <span style={{ color: 'var(--color-accent)' }}>
                {label}
              </span>
            </span>
            <span className="text-sm font-bold">{formatValueMillions(Number(item.value ?? 0))}</span>
          </>
        );

        if (onChartClick) {
          return (
            <button
              key={`${label}-${index}`}
              type="button"
              className={cn(
                rowClass,
                'border-0 bg-transparent p-1 font-inherit [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none',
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
