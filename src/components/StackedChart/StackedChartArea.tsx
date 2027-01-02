'use client';

import { Area } from 'recharts';
import type { CurveType } from 'recharts/types/shape/Curve';

interface Props {
  selectedPeriodIndex?: number;
  curveType?: CurveType;
}

export function StackedChartArea({ selectedPeriodIndex, curveType = 'natural' }: Props) {
  return (
    <Area
      dataKey="value"
      type={curveType}
      isAnimationActive={false}
      stroke="var(--analytics-series-blue)"
      fill="var(--analytics-series-blue)"
      fillOpacity={0.2}
      strokeOpacity={1}
      activeDot={{ r: 3, fill: 'var(--analytics-series-blue)', strokeWidth: 0 }}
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
            fill="var(--analytics-series-blue)"
            strokeWidth={0}
          />
        );
      }}
    />
  );
}
