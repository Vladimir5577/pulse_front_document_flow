'use client';

import { Card } from '@heroui/react';
import { ChartTooltip } from '@heroui-pro/react';
import { BarChart } from '@heroui-pro/react/bar-chart';

const SERIES = [
  { dataKey: 'desktop', label: 'Текущий период', fill: 'var(--chart-3)' },
  { dataKey: 'mobile', label: 'Предыдущий период', fill: 'var(--chart-1)' },
  { dataKey: 'test', label: 'Предпредыдущий период', fill: 'var(--chart-2)' },
] as const;

type BarDatum = Record<string, string | number> & {
  month: string;
  desktop: number;
  mobile: number;
  test: number;
};

interface Props {
  title: string;
  chartBarSubstrLength: number;
  chartData: BarDatum[];
}

export function BarChartAnalytics({ title, chartData, chartBarSubstrLength }: Props) {
  return (
    <Card>
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <Card.Title>{title}</Card.Title>
          <Card.Description className="text-muted">Январь — июнь 2024</Card.Description>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {SERIES.map((item) => (
            <div key={item.dataKey} className="flex items-center gap-1.5">
              <span className="size-3 rounded-full" style={{ backgroundColor: item.fill }} />
              <span className="text-muted text-xs">{item.label}</span>
            </div>
          ))}
        </div>
      </Card.Header>
      <Card.Content>
        <BarChart data={chartData} height={220} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
          <BarChart.Grid vertical={false} />
          <BarChart.XAxis
            dataKey="month"
            tickMargin={10}
            tickFormatter={(value: string) => value.slice(0, chartBarSubstrLength) + '.'}
          />
          <BarChart.YAxis width={40} />
          <BarChart.Bar
            barSize={32}
            dataKey="desktop"
            fill={SERIES[0].fill}
            name={SERIES[0].label}
            stackId="periods"
          />
          <BarChart.Bar
            barSize={32}
            dataKey="mobile"
            fill={SERIES[1].fill}
            name={SERIES[1].label}
            stackId="periods"
          />
          <BarChart.Bar
            barSize={32}
            dataKey="test"
            fill={SERIES[2].fill}
            name={SERIES[2].label}
            radius={[4, 4, 0, 0]}
            stackId="periods"
          />
          <BarChart.Tooltip
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const total = payload.reduce(
                (sum, entry) => sum + (typeof entry.value === 'number' ? entry.value : 0),
                0,
              );

              return (
                <ChartTooltip>
                  <ChartTooltip.Header>{label}</ChartTooltip.Header>
                  {payload.map((entry, idx) => (
                    <ChartTooltip.Item key={idx}>
                      <ChartTooltip.Indicator color={entry.fill} />
                      <ChartTooltip.Label>{entry.name}</ChartTooltip.Label>
                      <ChartTooltip.Value>{entry.value}</ChartTooltip.Value>
                    </ChartTooltip.Item>
                  ))}
                  <div className="border-separator mt-1 flex items-center justify-between border-t pt-1.5">
                    <span className="text-muted text-xs font-medium">Общая сумма:</span>
                    <span className="text-foreground text-xs font-semibold tabular-nums">{total}</span>
                  </div>
                </ChartTooltip>
              );
            }}
          />
        </BarChart>
      </Card.Content>
      <Card.Footer className="flex-col items-start gap-2 text-sm">
        <div className="text-foreground font-medium leading-none">Общий тренд остатков +5.2%</div>
      </Card.Footer>
    </Card>
  );
}
