'use client';

import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';

import { Card } from '@heroui/react';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/lib/chart';
import { StackedChartData } from '@/types/charts';
import { formatValueMillions } from '@/lib/utils';

interface Props {
  title: string;
  chartData: StackedChartData[];
  dataKey?: string;
  selectedIndex?: number;
  onChartClick?: (clickIndex: number) => void;
  cardDescription?: string;
  cardFooterDescription?: string;
}

interface YAxisTickProps {
  x?: string | number;
  y?: string | number;
  payload?: {
    value?: string | number;
  };
  index?: number;
  visibleTicksCount?: number;
}

export function StackedChart({
  title,
  chartData,
  dataKey = 'debit',
  selectedIndex,
  onChartClick,
  cardDescription,
  cardFooterDescription,
}: Props) {
  const chartConfig = {
    [dataKey]: {
      label: '',
      color: '#2563eb',
    },
  } satisfies ChartConfig;

  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description>{cardDescription}</Card.Description>
      </Card.Header>
      <Card.Content>
        <ChartContainer
          config={chartConfig}
          className="[&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none [&_*:focus]:!shadow-none [&_*:focus-visible]:!shadow-none"
        >
          <AreaChart
            data={chartData}
            onClick={(state: any) => {
              const clickIndex = Number(state?.activeTooltipIndex);
              if (Number.isInteger(clickIndex) && clickIndex >= 0) {
                onChartClick?.(clickIndex);
              }
            }}
            margin={{
              left: 12,
              right: 12,
            }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.45} />
            {Number.isInteger(selectedIndex) && selectedIndex! >= 0 && chartData[selectedIndex!] ? (
              <ReferenceLine
                x={chartData[selectedIndex!].label}
                stroke="var(--color-accent)"
                strokeOpacity={0.6}
                strokeDasharray="4 4"
              />
            ) : null}
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => value.slice(0, 12)}
            />
            <YAxis
              dataKey={dataKey}
              type="number"
              allowDataOverflow
              domain={[
                (dataMin: number) => {
                  // TODO: make step every 50 millions
                  const padding = Math.abs(dataMin) * 0.05;
                  return dataMin - (padding || 1);
                },
                (dataMax: number) => {
                  const padding = Math.abs(dataMax) * 0.05;
                  return dataMax + (padding || 1);
                }
              ]}
              tickLine={false}
              axisLine={false}
              tickMargin={2}
              width={64}
              tick={(props: YAxisTickProps) => {
                const { x, y, payload, index, visibleTicksCount } = props;

                if (index === 0 || index === (visibleTicksCount ?? 0) - 1 || !payload) {
                  return null;
                }

                return (
                  <text x={Number(x)} y={Number(y)} fill="currentColor" textAnchor="end" dominantBaseline="central">
                    {formatValueMillions(Number(payload.value ?? 0))}
                  </text>
                );
              }}
            />
            <ChartTooltip
              cursor={false}
              content={(
                <ChartTooltipContent
                  indicator="dot"
                  hideLabel
                  formatter={(_value, _name, item) => {
                    return (
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-muted-foreground">{`${item.payload.label}:`}</span>
                        <span className="font-bold">
                          {formatValueMillions(item.payload.value)}
                        </span>
                      </div>
                    );
                  }}
                />
              )}
            />
            <Area
              dataKey="value"
              type="natural"
              fillOpacity={0.2}
              strokeOpacity={0.95}
              dot={(props) => {
                const isSelected = props.index === selectedIndex;
                if (!isSelected) {
                  return null;
                }
                return (
                  <circle
                    cx={props.cx}
                    cy={props.cy}
                    r={7}
                    fill="var(--color-accent)"
                    strokeWidth={0}
                  />
                );
              }}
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
