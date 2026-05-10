'use client';

import { Pie, PieChart } from 'recharts';

import { Card } from '@heroui/react';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/lib/chart';

interface Props {
  title: string;
  advancesTitle?: string;
  chartData: any;
  chartConfig: ChartConfig;
}

export function RadialChart({ title, advancesTitle, chartData, chartConfig }: Props) {
  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title>{title}</Card.Title>
        <Card.Description>Май 2026</Card.Description>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <ChartContainer config={chartConfig} className="mx-auto aspect-square w-full min-h-[260px] max-h-[360px]">
          <PieChart>
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
            <Pie
              data={chartData}
              dataKey="visitors"
              nameKey="browser"
              cx="50%"
              cy="50%"
              startAngle={90}
              endAngle={-270}
              innerRadius={0}
            />
            <ChartLegend content={<ChartLegendContent nameKey="browser" />} className="flex-col gap-1" />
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
