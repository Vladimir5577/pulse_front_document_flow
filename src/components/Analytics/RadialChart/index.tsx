'use client';

import { Pie, PieChart } from 'recharts';

import { Card } from '@heroui/react';
import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/lib/chart';
import { formatValueMillions } from '@/lib/utils';

interface Props {
  title: string;
  periodLabel?: string;
  advancesTitle?: string;
  chartData: any;
  chartConfig: ChartConfig;
}

export function RadialChart({ title, periodLabel, advancesTitle, chartData, chartConfig }: Props) {
  const valuesByLabel = (chartData || []).reduce((acc: Record<string, number>, item: any) => {
    acc[item.label] = Number(item.value ?? 0);
    return acc;
  }, {});

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title>{title}</Card.Title>
        <Card.Description className="mt-2">{periodLabel}</Card.Description>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <ChartContainer config={chartConfig} className="mx-auto aspect-square w-full min-h-[260px] max-h-[360px]">
          <PieChart>
            <ChartTooltip
              cursor={false}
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
      </Card.Content>
      {advancesTitle ? (
        <Card.Footer className="flex-col gap-2 text-sm">
          <div className="flex items-center gap-2 font-medium leading-none">
            {advancesTitle}: 56 млн.
          </div>
        </Card.Footer>
      ) : null}
    </Card>
  );
}
