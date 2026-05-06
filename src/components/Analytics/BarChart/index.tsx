'use client';

import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/ui-kit/card';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from '@/ui-kit/chart';

const chartConfig = {
  desktop: {
    label: 'Текущий период',
    color: 'var(--color-chart-1)',
  },
  mobile: {
    label: 'Предыдущий период',
    color: 'var(--color-chart-2)',
  },
  test: {
    label: 'Предпредыдущий период',
    color: 'var(--color-chart-3)',
  },
} satisfies ChartConfig;

interface Props {
  title: string;
  chartBarSubstrLength: number;
  chartData: any;
}

function CustomTooltip({ active, payload, label }:any) {
  if (!active || !payload?.length) return null;

  const total = payload.reduce((acc: number, curr: any) => acc + curr.value, 0);

  return (
    <div className="min-w-[12rem] rounded-lg border bg-background p-3 shadow-md">
      <div className="mb-2 font-medium">{label}</div>
      <div className="space-y-2">
        {payload.map((item: any) => (
          <div key={item.dataKey} className="flex items-center gap-2 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <div className="flex flex-1 justify-between">
              <span>{chartConfig[item.dataKey as keyof typeof chartConfig]?.label}</span>
              <span className="font-medium">{item.value}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 border-t pt-3">
        <div className="flex justify-between text-sm font-semibold">
          <span>Общая сумма:</span>
          <span>{total}</span>
        </div>
      </div>
    </div>
  );
}

export function BarChartAnalytics({ title, chartData, chartBarSubstrLength }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>January - June 2024</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <BarChart accessibilityLayer data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => value.slice(0, chartBarSubstrLength) + '.'}
            />
            <ChartTooltip
              cursor={false}
              content={<CustomTooltip />}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar
              dataKey="desktop"
              stackId="a"
              fill="var(--color-chart-1)"
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="mobile"
              stackId="a"
              fill="var(--color-chart-2)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="test"
              stackId="a"
              fill="var(--color-chart-3)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 text-sm">
        <div className="flex gap-2 leading-none font-medium">
          Общий тренд остатков +5.2%
        </div>
      </CardFooter>
    </Card>
  );
}
