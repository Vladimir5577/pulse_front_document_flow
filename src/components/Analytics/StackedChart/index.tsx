'use client';

import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';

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
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/ui-kit/chart';

export const description = 'A stacked area chart';

const chartData = [
  { month: 'Январь', debit: 80 },
  { month: 'Февраль', debit: 200 },
  { month: 'Март', debit: 120 },
  { month: 'Апрель', debit: 190 },
  { month: 'Май', debit: 130 },
  { month: 'Июнь', debit: 140 },
];

const chartConfig = {
  mobile: {
    label: 'Общая задолженность',
    color: 'var(--chart-2)',
  },
} satisfies ChartConfig;

interface Props {
  title: string;
  chartData: any;
  cardDescription?: string;
  cardFooterDescription?: string;
}

export function StackedChart({ title, chartData, cardDescription, cardFooterDescription }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {cardDescription}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <AreaChart
            accessibilityLayer
            data={chartData}
            margin={{
              left: 12,
              right: 12,
            }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => value.slice(0, 3)}
            />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent indicator="dot" />}
            />
            <Area
              dataKey="debit"
              type="natural"
              fill="var(--color-chart-5)"
              fillOpacity={0.4}
              stroke="var(--color-chart-5)"
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
      <CardFooter>
        <div className="flex w-full items-start gap-2 text-sm">
          <div className="grid gap-2">
            <div className="flex items-center gap-2 leading-none font-medium">
              {cardFooterDescription}
            </div>
          </div>
        </div>
      </CardFooter>
    </Card>
  );
}
