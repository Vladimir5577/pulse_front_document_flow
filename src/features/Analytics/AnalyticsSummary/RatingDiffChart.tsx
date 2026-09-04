'use client';

import { ChartTooltip } from '@heroui-pro/react';
import { BarChart } from '@heroui-pro/react/bar-chart';
import { Card } from '@heroui/react';
import { Cell } from 'recharts';

interface RatingDiffChartItem extends Record<string, string | number> {
  /** Полное имя филиала: уникально, поэтому годится в React key. */
  id: string;
  branch: string;
  ratingDiff: number;
}

interface RatingDiffChartProps {
  data: Array<{
    name: string;
    ratingDiff: number | null;
  }>;
}

function ratingDiffBarColor(index: number, total: number): string {
  if (total <= 1 || index === total - 1) {
    return 'var(--color-success)';
  }

  if (index === 0) {
    return 'var(--color-danger)';
  }

  return 'var(--color-warning)';
}

export function RatingDiffChart({ data }: RatingDiffChartProps) {
  const chartData: RatingDiffChartItem[] = [...data]
    .filter((row) => row.ratingDiff !== null)
    .map((row) => ({
      id: row.name,
      branch: row.name.split(' ')[0] ?? row.name,
      ratingDiff: row.ratingDiff!,
    }))
    .reverse();

  const chartHeight = Math.max(240, chartData.length * 44);

  return (
    <Card className="mb-6 max-w-[900px]">
      <Card.Content className="p-3 [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-wrapper_*:focus]:outline-none">
        <BarChart
          data={chartData}
          height={chartHeight}
          layout="vertical"
          margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
        >
          <BarChart.Grid horizontal={false} vertical />
          <BarChart.YAxis dataKey="branch" type="category" width={120} tickMargin={8} reversed />
          <BarChart.XAxis
            type="number"
            tickFormatter={(value: number) => value.toFixed(0)}
          />
          <BarChart.Tooltip
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const value = typeof payload[0]?.value === 'number' ? payload[0].value : null;
              // По сокращённому имени находился первый совпавший филиал — и цвет
              // индикатора брался от чужой строки.
              const item = (payload[0]?.payload as RatingDiffChartItem | undefined) ?? null;
              const index = item ? chartData.indexOf(item) : -1;

              return (
                <ChartTooltip>
                  <ChartTooltip.Header>{item?.id ?? label}</ChartTooltip.Header>
                  <ChartTooltip.Item>
                    <ChartTooltip.Indicator
                      color={index >= 0 ? ratingDiffBarColor(index, chartData.length) : 'var(--color-accent)'}
                    />
                    <ChartTooltip.Label>Баллы</ChartTooltip.Label>
                    <ChartTooltip.Value>{value == null ? '—' : value.toFixed(2)}</ChartTooltip.Value>
                  </ChartTooltip.Item>
                </ChartTooltip>
              );
            }}
          />
          <BarChart.Bar
            barSize={22}
            dataKey="ratingDiff"
            minPointSize={8}
            radius={[0, 4, 4, 0]}
          >
            {chartData.map((item, index) => (
              <Cell
                key={item.id}
                fill={ratingDiffBarColor(index, chartData.length)}
              />
            ))}
          </BarChart.Bar>
        </BarChart>
      </Card.Content>
    </Card>
  );
}
