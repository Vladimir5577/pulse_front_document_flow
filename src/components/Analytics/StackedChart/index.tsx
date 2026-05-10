'use client';

import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';

import { Card } from '@heroui/react';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/lib/chart';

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
  debit: {
    label: 'Общая задолженность',
    color: '#2563eb',
  },
} satisfies ChartConfig;

interface DebitMonthPoint {
  month: string;
  debit: number;
}

interface Props {
  title: string;
  chartData: DebitMonthPoint[];
  cardDescription?: string;
  cardFooterDescription?: string;
}

export function StackedChart({ title, chartData, cardDescription, cardFooterDescription }: Props) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description>{cardDescription}</Card.Description>
      </Card.Header>
      <Card.Content>
        <ChartContainer config={chartConfig}>
          <AreaChart
            accessibilityLayer
            data={chartData}
            margin={{
              left: 12,
              right: 12,
            }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.45} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => value.slice(0, 3)}
            />
            <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
            <Area
              dataKey="debit"
              type="natural"
              fill="var(--color-debit)"
              fillOpacity={0.2}
              stroke="var(--color-debit)"
              strokeOpacity={0.95}
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </Card.Content>
      <Card.Footer>
        <div className="flex w-full items-start gap-2 text-sm">
          <div className="grid gap-2">
            <div className="flex items-center gap-2 font-medium leading-none">{cardFooterDescription}</div>
          </div>
        </div>
      </Card.Footer>
    </Card>
  );
}
