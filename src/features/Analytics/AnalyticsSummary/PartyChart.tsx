'use client';

import { ChartTooltip } from '@heroui-pro/react';
import { BarChart } from '@heroui-pro/react/bar-chart';
import { Card } from '@heroui/react';
import { Cell } from 'recharts';

interface PartyChartItem extends Record<string, string | number> {
  branch: string;
  value: number;
  percent: number;
  percentLabel: string;
}

interface PartyChartProps {
  data: PartyChartItem[];
}

function partyMembersBarColor(index: number, total: number): string {
  if (total <= 1 || index === total - 1) {
    return 'var(--success)';
  }

  if (index === 0) {
    return 'var(--danger)';
  }

  return 'var(--warning)';
}

export function PartyChart({ data }: PartyChartProps) {
  return (
    <Card className="mb-4 max-w-[900px]">
      <Card.Content className="h-96 p-3 [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-wrapper_*:focus]:outline-none">
        <BarChart data={data} height={340} margin={{ top: 8, right: 12, left: 8, bottom: 72 }}>
          <BarChart.Grid vertical={false} />
          <BarChart.XAxis dataKey="branch" interval={0} angle={-30} textAnchor="end" height={70} />
          <BarChart.YAxis
            width={56}
            domain={[0, (dataMax: number) => dataMax * 1.15]}
            tickFormatter={(value: number) => `${value.toFixed(0)}%`}
          />
          <BarChart.Tooltip
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const index = typeof label === 'string'
                ? data.findIndex((item) => item.branch === label)
                : -1;
              const current = index >= 0 ? data[index] : null;

              return (
                <ChartTooltip>
                  <ChartTooltip.Header>{label}</ChartTooltip.Header>
                  <ChartTooltip.Item>
                    <ChartTooltip.Indicator
                      color={index >= 0 ? partyMembersBarColor(index, data.length) : 'var(--analytics-series-blue)'}
                    />
                    <ChartTooltip.Label>Вступившие в партию</ChartTooltip.Label>
                    <ChartTooltip.Value>
                      {current
                        ? `${current.value} чел. (${current.percentLabel} от факт. численности)`
                        : '—'}
                    </ChartTooltip.Value>
                  </ChartTooltip.Item>
                </ChartTooltip>
              );
            }}
          />
          <BarChart.Bar barSize={34} dataKey="percent" minPointSize={10} radius={[4, 4, 0, 0]}>
            {data.map((item, index) => (
              <Cell
                key={item.branch}
                fill={partyMembersBarColor(index, data.length)}
              />
            ))}
          </BarChart.Bar>
        </BarChart>
      </Card.Content>
    </Card>
  );
}
