'use client';

import { ChartTooltip } from '@heroui-pro/react';
import { BarChart } from '@heroui-pro/react/bar-chart';
import { Card } from '@heroui/react';
import { Cell } from 'recharts';

interface TurnoverChartDatum extends Record<string, string | number> {
  branch: string;
  ratioPercent: number;
  totalFired: number;
}

interface TurnoverChartProps {
  rows: Array<{
    name: string;
    ratio: number | null;
    totalFired: number;
  }>;
}

function colorByValue(value: number, min: number, max: number, index: number): string {
  if (max <= min) {
    return 'var(--color-success)';
  }

  if (index === 0) {
    return 'var(--color-danger)';
  }

  const normalized = (value - min) / (max - min);
  if (normalized < 1 / 2) {
    return 'var(--color-success)';
  } else {
    return 'var(--color-warning)';
  }
}

export function TurnoverChart({ rows }: TurnoverChartProps) {
  const data: TurnoverChartDatum[] = rows
    .filter((row) => row.ratio !== null && row.ratio >= 0)
    .map((row) => ({
      branch: row.name.split(' ')[0],
      ratioPercent: Number((row.ratio! * 100).toFixed(2)),
      totalFired: row.totalFired,
    }))
    .sort((a, b) => b.ratioPercent - a.ratioPercent);
  const values = data.map((item) => item.ratioPercent);
  const minRatio = values.length ? Math.min(...values) : 0;
  const maxRatio = values.length ? Math.max(...values) : 0;

  return (
    <Card className="mb-4 max-w-[700px]">
      <Card.Content className="h-80 p-3 [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-wrapper_*:focus]:outline-none">
        <BarChart data={data} height={300} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <BarChart.Grid vertical={false} />
          <BarChart.XAxis dataKey="branch" interval={0} angle={-20} textAnchor="end" height={56} />
          <BarChart.YAxis
            width={56}
            domain={[0, (dataMax: number) => dataMax * 1.1]}
            tickFormatter={(value: number) => `${value.toFixed(2)}%`}
          />
          <BarChart.Tooltip
            isAnimationActive={false}
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const current = payload[0];
              const value = typeof current?.value === 'number' ? current.value : null;
              const index = typeof label === 'string' ? data.findIndex((item) => item.branch === label) : -1;
              const totalFired = index >= 0 ? data[index].totalFired : null;
              const indicatorColor =
                value == null ? 'var(--chart-3)' : colorByValue(value, minRatio, maxRatio, index);

              return (
                <ChartTooltip>
                  <ChartTooltip.Header>{label}</ChartTooltip.Header>
                  <ChartTooltip.Item>
                    <ChartTooltip.Indicator color={indicatorColor} />
                    <ChartTooltip.Label>Уволено/Штат</ChartTooltip.Label>
                    <ChartTooltip.Value>
                      {value == null ? '—' : `${value}% (${totalFired ?? '—'} чел.)`}
                    </ChartTooltip.Value>
                  </ChartTooltip.Item>
                </ChartTooltip>
              );
            }}
          />
          <BarChart.Bar isAnimationActive={false} barSize={28} dataKey="ratioPercent" minPointSize={10} radius={[3, 3, 0, 0]}>
            {data.map((item, index) => (
              <Cell
                key={item.branch}
                fill={colorByValue(item.ratioPercent, minRatio, maxRatio, index)}
              />
            ))}
          </BarChart.Bar>
        </BarChart>
      </Card.Content>
    </Card>
  );
}
