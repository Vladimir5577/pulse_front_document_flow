'use client';

import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';

import { Card } from '@heroui/react';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from '@/lib/chart';

/** Labels + distinct colors for each compared period. */
const chartConfig = {
  desktop: {
    label: 'Текущий период',
    color: '#2563eb',
  },
  mobile: {
    label: 'Предыдущий период',
    color: '#16a34a',
  },
  test: {
    label: 'Предпредыдущий период',
    color: '#f97316',
  },
} satisfies ChartConfig;

interface BarDatum {
  month: string;
  desktop: number;
  mobile: number;
  test: number;
}

interface Props {
  title: string;
  chartBarSubstrLength: number;
  chartData: BarDatum[];
}

type TooltipPayloadItem = {
  dataKey?: string | number;
  value?: number | string;
  name?: string;
  color?: string;
};

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;

  const total = payload.reduce((acc: number, curr) => acc + (Number(curr.value) || 0), 0);

  return (
    <div className="bg-overlay text-overlay-foreground border-border/60 min-w-[12rem] rounded-lg border px-3 py-2.5 shadow-md">
      <div className="text-foreground mb-2 font-medium">{label}</div>
      <div className="space-y-2">
        {payload.map((item) => (
          <div key={String(item.dataKey)} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {chartConfig[String(item.dataKey) as keyof typeof chartConfig]?.label ?? item.name}
            </span>
            <span className="text-foreground tabular-nums font-medium">{item.value}</span>
          </div>
        ))}
      </div>
      <div className="border-border/60 mt-3 border-t pt-3">
        <div className="text-foreground flex justify-between text-sm font-semibold">
          <span>Общая сумма:</span>
          <span className="tabular-nums">{total}</span>
        </div>
      </div>
    </div>
  );
}

export function BarChartAnalytics({ title, chartData, chartBarSubstrLength }: Props) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description className="text-muted">Январь — июнь 2024</Card.Description>
      </Card.Header>
      <Card.Content>
        <ChartContainer config={chartConfig} className="aspect-video">
          <BarChart accessibilityLayer data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => value.slice(0, chartBarSubstrLength) + '.'}
            />
            <ChartTooltip cursor={false} content={<CustomTooltip />} />
            <ChartLegend content={<ChartLegendContent hideIcon />} />
            <Bar
              dataKey="desktop"
              stackId="a"
              fill="var(--color-desktop)"
              stroke="var(--surface)"
              strokeWidth={1}
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="mobile"
              stackId="a"
              fill="var(--color-mobile)"
              stroke="var(--surface)"
              strokeWidth={1}
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="test"
              stackId="a"
              fill="var(--color-test)"
              stroke="var(--surface)"
              strokeWidth={1}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </Card.Content>
      <Card.Footer className="flex-col items-start gap-2 text-sm">
        <div className="text-foreground font-medium leading-none">Общий тренд остатков +5.2%</div>
      </Card.Footer>
    </Card>
  );
}
