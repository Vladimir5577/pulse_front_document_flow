'use client';

import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

import { cn } from '@/lib/utils';

import { RadialChartLegend } from './RadialChartLegend';
import { RadialChartTooltip } from './RadialChartTooltip';

interface Props {
  chartData: any[];
  className?: string;
}

export function RadialChart({ chartData, className }: Props) {
  const data = chartData || [];

  return (
    <div
      className={cn(
        'flex min-h-0 min-w-0 flex-1 flex-col gap-2 pb-0 text-xs [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none [&_*:focus]:!shadow-none [&_*:focus-visible]:!shadow-none',
        className,
      )}
    >
      <div
        className={cn(
          'relative mx-auto w-full min-h-[260px] min-w-0 max-h-[360px] max-w-[360px] shrink-0',
          '[&_.recharts-layer]:outline-hidden [&_.recharts-sector]:outline-hidden',
          '[&_.recharts-sector[stroke="#fff"]]:stroke-transparent [&_.recharts-surface]:outline-hidden',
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
            <Tooltip
              cursor={false}
              isAnimationActive={false}
              content={<RadialChartTooltip />}
            />
            <Pie data={data} dataKey="value" nameKey="label" isAnimationActive={false} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <RadialChartLegend data={data} />
    </div>
  );
}
