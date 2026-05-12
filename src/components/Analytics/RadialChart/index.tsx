'use client';

import { Pie, PieChart } from 'recharts';

import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/lib/chart';
import { cn, formatValueMillions } from '@/lib/utils';

interface Props {
  chartData: any;
  chartConfig: ChartConfig;
  className?: string;
}

export function RadialChart({ chartData, chartConfig, className }: Props) {
  const valuesByLabel = (chartData || []).reduce((acc: Record<string, number>, item: any) => {
    acc[item.label] = Number(item.value ?? 0);
    return acc;
  }, {});

  return (
    <div className={cn('flex flex-1 flex-col pb-0', className)}>
      <ChartContainer config={chartConfig} className="mx-auto aspect-square w-full min-h-[260px] max-h-[360px]">
        <PieChart>
          <ChartTooltip
            cursor={false}
            isAnimationActive={false}
            content={(
              <ChartTooltipContent
                indicator="dot"
                hideLabel
                formatter={(_value, _name, item) => {
                  const indicatorColor = String(item.payload.fill ?? item.color ?? 'currentColor');
                  return (
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <span
                          className="h-2 w-2 rounded-[2px]"
                          style={{ backgroundColor: indicatorColor }}
                        />
                        {`${item.payload.label}:`}
                      </span>
                      <span className="font-bold">
                        {formatValueMillions(Number(item.payload.value ?? 0))}
                      </span>
                    </div>
                  );
                }}
              />
            )}
          />
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="label"
            isAnimationActive={false}
          />
          <ChartLegend
            className="flex-col gap-1"
            content={(props: any) => (
              <div className="flex flex-col gap-1">
                {(props?.payload || [])
                  .filter((item: any) => item.type !== 'none')
                  .map((item: any, index: number) => {
                    const label = String(item.value ?? item.payload?.label ?? '');
                    const amount = valuesByLabel[label] ?? 0;
                    return (
                      <div key={`${label}-${index}`} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: item.color }} />
                          {label}
                        </span>
                        <span className="font-bold">{formatValueMillions(amount)}</span>
                      </div>
                    );
                  })}
              </div>
            )}
          />
        </PieChart>
      </ChartContainer>
    </div>
  );
}
