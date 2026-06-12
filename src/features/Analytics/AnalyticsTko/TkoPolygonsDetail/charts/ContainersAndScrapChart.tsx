'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import type { CurveType } from 'recharts/types/shape/Curve';

import { StackedChartYAxis } from '@/components/StackedChart/StackedChartYAxis';
import { formatValueMillionsFull } from '@/lib/utils';
import type { StackedChartDatum } from '@/types/charts';

type ContainersAndScrapChartTooltipProps = {
  active?: boolean;
  payload?: Array<{
    payload?: StackedChartDatum;
  }>;
  unit?: string;
};

function ContainersAndScrapChartTooltip({ active, payload, unit }: ContainersAndScrapChartTooltipProps) {
  if (!active || !payload?.length || !payload[0]?.payload) {
    return null;
  }

  const item = payload[0].payload;
  const value = Number(item.value ?? 0);
  const formatted = formatValueMillionsFull(value, 2);
  const valueLabel = unit ? `${formatted} ${unit}` : formatted;

  return (
    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs/relaxed shadow-xl">
      <div className="flex w-full items-center justify-between gap-1">
        <span className="text-muted-foreground">{item.label ?? ''}</span>
        <span className="font-bold tabular-nums">{valueLabel}</span>
      </div>
    </div>
  );
}

interface Props {
  chartData: StackedChartDatum[];
  unit?: string;
  curveType?: CurveType;
  maxHeight?: number;
}

export function ContainersAndScrapChart({
  chartData,
  unit,
  curveType = 'natural',
  maxHeight = 300,
}: Props) {
  return (
    <div className="flex min-h-0 min-w-0 w-full flex-col justify-center text-xs [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none [&_*:focus]:!shadow-none [&_*:focus-visible]:!shadow-none">
      <div className="relative mx-auto w-full min-w-0 shrink-0" style={{ height: maxHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ left: 12, right: 12 }}>
            <CartesianGrid vertical stroke="var(--border)" strokeOpacity={0.3} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              tick={{ fill: 'currentColor', fontSize: 12 }}
            />
            <StackedChartYAxis
              chartData={chartData}
              stackDataKeys={['value']}
              yDomainMinFromZero
            />
            <Tooltip
              cursor={false}
              isAnimationActive={false}
              content={<ContainersAndScrapChartTooltip unit={unit} />}
            />
            <Area
              dataKey="value"
              type={curveType}
              isAnimationActive={false}
              stroke="var(--accent)"
              fill="var(--accent)"
              fillOpacity={0.2}
              strokeOpacity={1}
              activeDot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
