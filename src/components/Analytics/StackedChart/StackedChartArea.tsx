'use client';

import { Area } from 'recharts';

interface Props {
  selectedPeriodIndex?: number;
}

export function StackedChartArea({ selectedPeriodIndex }: Props) {
  return (
    <Area
      dataKey="value"
      type="natural"
      isAnimationActive={false}
      stroke="var(--accent)"
      fill="var(--accent)"
      fillOpacity={0.2}
      strokeOpacity={1}
      activeDot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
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
            fill="var(--color-accent)"
            strokeWidth={0}
          />
        );
      }}
    />
  );
}
