'use client';

import { Area } from 'recharts';
import type { CurveType } from 'recharts/types/shape/Curve';

import type { StackedChartStackSeries } from '@/types/charts';

interface Props {
  stackSeries: StackedChartStackSeries[];
  selectedPeriodIndex?: number;
  curveType?: CurveType;
}

export function StackedChartStackedAreas({
  stackSeries,
  selectedPeriodIndex,
  curveType = 'natural',
}: Props) {
  return (
    <>
      {stackSeries
        .slice()
        .reverse()
        .map((series, idx) => {
          return (
            <Area
              key={`${idx}:${series.dataKey}`}
              dataKey={series.dataKey}
              name={series.name}
              stackId="receivables"
              type={curveType}
              isAnimationActive={false}
              stroke={series.color}
              fill={series.color}
              fillOpacity={0.2}
              strokeOpacity={1}
              activeDot={{ r: 3, fill: series.color, strokeWidth: 0 }}
              dot={(props) => {
                const isSelected = props.index === selectedPeriodIndex;
                if (!isSelected || props.cx == null || props.cy == null) {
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
