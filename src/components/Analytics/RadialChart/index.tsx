'use client';

import { Pie, PieChart } from 'recharts';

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
  type ChartConfig, ChartLegend, ChartLegendContent,
} from '@/ui-kit/chart';

interface Props {
  title: string;
  advancesTitle?: string;
  chartData: any;
  chartConfig: any;
}

export function RadialChart({ title,  advancesTitle, chartData, chartConfig }: Props) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>{title}</CardTitle>
        <CardDescription>Май 2026</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square max-h-[500px]"
        >
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Pie data={chartData} dataKey="visitors" nameKey="browser" />
            <ChartLegend
              content={<ChartLegendContent nameKey="browser" />}
              className="flex-col gap-1"/>
          </PieChart>
        </ChartContainer>
      </CardContent>
      {advancesTitle &&
        <CardFooter className="flex-col gap-2 text-sm">
          <div className="flex items-center gap-2 leading-none font-medium">
            {advancesTitle}: 56 млн.
          </div>
        </CardFooter>
      }
    </Card>
  );
}
