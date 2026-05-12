'use client';

import type { ComponentProps } from 'react';
import { AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip } from 'recharts';

import { Card } from '@heroui/react';
import { StackedChartData } from '@/types/charts';
import { StackedChartArea } from './StackedChartArea';
import { StackedChartTooltip } from './StackedChartTooltip';
import { StackedChartXAxis } from './StackedChartXAxis';
import { StackedChartYAxis } from './StackedChartYAxis';

interface Props {
  title: string;
  chartData: StackedChartData[];
  dataKey?: string;
  selectedIndex?: number;
  onChartClick?: (clickIndex: number) => void;
  cardDescription?: string;
  cardFooterDescription?: string;
}

type AreaChartClickHandler = NonNullable<ComponentProps<typeof AreaChart>['onClick']>;

export function StackedChart({
  title,
  chartData,
  dataKey = 'value',
  selectedIndex,
  onChartClick,
  cardDescription,
  cardFooterDescription,
}: Props) {
  const handleAreaChartClick: AreaChartClickHandler = (state) => {
    if (!state?.isTooltipActive) {
      return false;
    }
    const clickIndex = Number(state?.activeTooltipIndex);
    if (Number.isInteger(clickIndex) && clickIndex >= 0) {
      onChartClick?.(clickIndex);
    }
  };

  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description>{cardDescription}</Card.Description>
      </Card.Header>
      <Card.Content>
        <div className="flex aspect-video justify-center text-xs [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none [&_*:focus]:!shadow-none [&_*:focus-visible]:!shadow-none">
          <ResponsiveContainer>
            <AreaChart
              data={chartData}
              onClick={handleAreaChartClick}
              margin={{ left: 12, right: 12 }}
            >
              <CartesianGrid
                vertical={true}
                stroke="var(--border)"
                strokeOpacity={0.3}
              />
              {Number.isInteger(selectedIndex) && selectedIndex! >= 0 && chartData[selectedIndex!] ? (
                <ReferenceLine
                  x={chartData[selectedIndex!].label}
                  stroke="var(--color-accent)"
                  strokeOpacity={1}
                  strokeDasharray="4 4"
                />
              ) : null}
              <StackedChartXAxis chartData={chartData} onChartClick={onChartClick} />
              <StackedChartYAxis dataKey={dataKey} chartData={chartData} />
              <Tooltip
                cursor={false}
                isAnimationActive={false}
                content={<StackedChartTooltip />}
              />
              <StackedChartArea selectedIndex={selectedIndex} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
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
