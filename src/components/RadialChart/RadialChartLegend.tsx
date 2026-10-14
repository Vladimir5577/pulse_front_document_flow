'use client';

import { Tooltip } from '@heroui/react';

import { cn, formatValueMillions, formatValueMillionsFull } from '@/lib/utils';

export interface RadialChartLegendDatum {
  label?: string;
  value?: number | null;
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

function formatValueFullWithUnit(value: number, unit?: string): string {
  const formatted = formatValueMillionsFull(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

function LegendValue({ value, unit }: { value: number | null; unit?: string }) {
  if (value == null) return <span className="text-sm min-w-[90px] shrink-0 self-start font-bold">—</span>;
  const shortLabel = formatValueWithUnit(value, unit);
  const fullLabel = formatValueFullWithUnit(value, unit);

  return (
    <Tooltip delay={300}>
      <Tooltip.Trigger
        aria-label={fullLabel}
        className="text-sm min-w-[90px] shrink-0 self-start font-bold cursor-default"
      >
        {shortLabel}
      </Tooltip.Trigger>
      <Tooltip.Content placement="top">{fullLabel}</Tooltip.Content>
    </Tooltip>
  );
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
        const value = item.value ?? null;
        const isLegendSelected =
          selectedLegendIndex !== undefined &&
          selectedLegendIndex >= 0 &&
          index === selectedLegendIndex;

        const labelContent = (
          <span
            className={cn(
              'flex min-w-0 flex-1 items-center gap-1 text-sm text-accent underline-offset-3 decoration-[1.3px] hover:underline',
              isLegendSelected && 'underline decoration-[1.3px] underline-offset-3',
            )}
          >
            <span
              className="inline-block size-2 shrink-0 rounded-sm"
              style={{ backgroundColor: item.fill ?? 'var(--muted-foreground)' }}
            />
            <span className="pl-1">{label}</span>
          </span>
        );

        return (
          <div
            key={`${label}-${index}`}
            className={cn(
              'flex w-full items-center justify-between gap-3',
              onChartClick && 'cursor-pointer rounded-sm',
            )}
          >
            {onChartClick ? (
              <button
                type="button"
                className="flex min-w-0 flex-1 border-0 bg-transparent p-1 text-left font-inherit [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none"
                onClick={() => handleLegendClick(index)}
              >
                {labelContent}
              </button>
            ) : (
              <div className="min-w-0 flex-1 p-1">{labelContent}</div>
            )}
            <LegendValue value={value} unit={unit} />
          </div>
        );
      })}
    </div>
  );
}
