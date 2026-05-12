'use client';

import { Area } from 'recharts';

import type { StackedChartStackSeries } from '@/types/charts';

interface Props {
  stackSeries: StackedChartStackSeries[];
  selectedPeriodIndex?: number;
}

export function StackedChartStackedAreas({ stackSeries, selectedPeriodIndex }: Props) {
  const lastIndex = Math.max(stackSeries.length - 1, 0);

  return (
    <>
      {stackSeries.map((series, idx) => {
        return (
          <Area
            key={series.dataKey}
            dataKey={series.dataKey}
            name={series.name}
            stackId="receivables"
            type="natural"
            isAnimationActive={false}
            stroke={series.color}
            fill={series.color}
            fillOpacity={0.2}
            strokeOpacity={1}
            activeDot={{ r: 3, fill: series.color, strokeWidth: 0 }}
            dot={(props) => {
              const isSelected = props.index === selectedPeriodIndex;
              if (!isSelected) {
                return null;
              }
              return (
                <circle
                  cx={props.cx}
                  cy={props.cy}
                  r={7}
                  fill={series.color}
                  strokeWidth={0}
                />
              );
            }}
          />
        );
      })}
    </>
  );
}
