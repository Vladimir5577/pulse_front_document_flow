'use client';

import { cn, formatValueMillions } from '@/lib/utils';

export interface RadialChartLegendDatum {
  label?: string;
  value?: number;
  fill?: string;
}

interface RadialChartLegendProps {
  data: RadialChartLegendDatum[];
  unit?: string;
  onChartClick?: (clickIndex: number) => void;
  /** Строка легенды с этим индексом подчёркивается (>= 0). */
  selectedLegendIndex?: number;
}

function formatValueWithUnit(value: number, unit?: string): string {
  const formatted = formatValueMillions(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function RadialChartLegend({ data, unit, onChartClick, selectedLegendIndex }: RadialChartLegendProps) {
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
          'flex w-full items-center justify-between gap-3',
          onChartClick && 'cursor-pointer rounded-sm text-left',
        );
        const isLegendSelected =
          selectedLegendIndex !== undefined &&
          selectedLegendIndex >= 0 &&
          index === selectedLegendIndex;
        const inner = (
          <>
            <span
              className={cn(
                'flex items-center gap-1 text-sm text-accent underline-offset-3 decoration-[1.3px] hover:underline',
                isLegendSelected && 'underline decoration-[1.3px] underline-offset-3',
              )}
            >
              <span
                className="inline-block size-2 shrink-0 rounded-sm"
                style={{ backgroundColor: item.fill ?? 'var(--muted-foreground)' }}
              />
              <span className="pl-1">
                {label}
              </span>
            </span>
            <span className="text-sm min-w-[90px] self-start font-bold">{formatValueWithUnit(Number(item.value ?? 0), unit)}</span>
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
