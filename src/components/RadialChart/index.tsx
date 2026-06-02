'use client';

import type { ComponentProps } from 'react';
import { useIsMobile } from '@heroui/use-is-mobile';
import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

import { cn } from '@/lib/utils';

import { RadialChartLegend } from './RadialChartLegend';
import { RadialChartTooltip } from './RadialChartTooltip';
import { StackedChartDatum } from '@/types/charts';

interface Props {
  chartData: StackedChartDatum[];
  className?: string;
  unit?: string;
  onChartClick?: (clickIndex: number) => void;
  /** Подчёркивание строки легенди с этим индексом (например `currentSlice`). */
  legendSelectedIndex?: number;
}

type PieClickHandler = NonNullable<ComponentProps<typeof Pie>['onClick']>;

export function RadialChart({ chartData, className, unit, onChartClick, legendSelectedIndex }: Props) {
  const isMobile = useIsMobile();
  const data = chartData || [];

  const handlePieClick: PieClickHandler = (_data, index) => {
    if (Number.isInteger(index) && index >= 0) {
      onChartClick?.(index);
    }
  };

  return (
    <div
      className={cn(
        'flex min-h-0 min-w-0 flex-1 flex-col gap-2 pb-0 text-xs [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none [&_*:focus]:!shadow-none [&_*:focus-visible]:!shadow-none',
        className,
      )}
    >
      <RadialChartLegend
        data={data}
        unit={unit}
        onChartClick={onChartClick}
        selectedLegendIndex={legendSelectedIndex}
      />
      <div
        className={cn(
          'relative mx-auto w-full min-h-[260px] min-w-0 max-h-[360px] max-w-[360px] shrink-0',
          '[&_.recharts-layer]:outline-hidden [&_.recharts-sector]:outline-hidden',
          '[&_.recharts-sector[stroke="#fff"]]:stroke-transparent [&_.recharts-surface]:outline-hidden',
          onChartClick && '[&_.recharts-sector]:cursor-pointer',
        )}
      >
        <ResponsiveContainer
          width="100%"
          minWidth={0}
          minHeight={260}
          aspect={1}
          initialDimension={{ width: 320, height: 280 }}
        >
          <PieChart>
            {!isMobile ?
              <Tooltip
                cursor={false}
                isAnimationActive={false}
                content={<RadialChartTooltip unit={unit} />}
              /> : null}
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              isAnimationActive={false}
              onClick={onChartClick ? handlePieClick : undefined}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
