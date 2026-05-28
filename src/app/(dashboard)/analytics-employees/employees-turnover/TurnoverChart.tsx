'use client';

import { BarChart, ChartTooltip } from '@heroui-pro/react';
import { Card } from '@heroui/react';
import { Cell } from 'recharts';

interface TurnoverChartDatum extends Record<string, string | number> {
  branch: string;
  ratioPercent: number;
}

interface TurnoverChartProps {
  rows: Array<{
    name: string;
    ratio: number | null;
  }>;
}

function colorByValue(value: number, min: number, max: number): string {
  if (max <= min) {
    return 'var(--color-success)';
  }

  const normalized = (value - min) / (max - min);
  if (normalized < 1 / 3) {
    return 'var(--color-success)';
  }
  if (normalized < 2 / 3) {
    return 'var(--color-warning)';
  }
  return 'var(--color-danger)';
}

export function TurnoverChart({ rows }: TurnoverChartProps) {
  const data: TurnoverChartDatum[] = rows
    .filter((row) => row.ratio !== null && row.ratio >= 0)
    .map((row) => ({
      branch: row.name,
      ratioPercent: Number((row.ratio! * 100).toFixed(2)),
    }))
    .sort((a, b) => b.ratioPercent - a.ratioPercent);
  const values = data.map((item) => item.ratioPercent);
  const minRatio = values.length ? Math.min(...values) : 0;
  const maxRatio = values.length ? Math.max(...values) : 0;

  return (
    <Card className="mb-4 max-w-[700px]">
      <Card.Content className="h-80 p-3 [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-wrapper_*:focus]:outline-none">
        <BarChart data={data} height={300} margin={{ top: 8, right: 12, left: 18, bottom: 8 }}>
          <BarChart.Grid strokeDasharray="3 3" vertical={false} />
          <BarChart.XAxis dataKey="branch" interval={0} angle={-20} textAnchor="end" height={56} />
          <BarChart.YAxis
            width={56}
            domain={[0, (dataMax: number) => dataMax * 1.1]}
            tickFormatter={(value: number) => `${value.toFixed(2)}%`}
          />
          <BarChart.Tooltip
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const current = payload[0];
              const value = typeof current?.value === 'number' ? current.value : null;
              const indicatorColor = value == null ? 'var(--chart-3)' : colorByValue(value, minRatio, maxRatio);

              return (
                <ChartTooltip>
                  <ChartTooltip.Header>{label}</ChartTooltip.Header>
                  <ChartTooltip.Item>
                    <ChartTooltip.Indicator color={indicatorColor} />
                    <ChartTooltip.Label>Уволено/Штат</ChartTooltip.Label>
                    <ChartTooltip.Value>{value == null ? '—' : `${value}%`}</ChartTooltip.Value>
                  </ChartTooltip.Item>
                </ChartTooltip>
              );
            }}
          />
          <BarChart.Bar barSize={36} dataKey="ratioPercent" minPointSize={10} radius={[18, 18, 0, 0]}>
            {data.map((item) => (
              <Cell
                key={item.branch}
                fill={colorByValue(item.ratioPercent, minRatio, maxRatio)}
              />
            ))}
          </BarChart.Bar>
        </BarChart>
      </Card.Content>
    </Card>
  );
}
