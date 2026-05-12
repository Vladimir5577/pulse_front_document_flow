'use client';

import { XAxis } from 'recharts';
import type { StackedChartDatum } from '@/types/charts';

interface Props {
  chartData: StackedChartDatum[];
  onChartClick?: (clickIndex: number) => void;
}

interface XAxisTickProps {
  x?: string | number;
  y?: string | number;
  payload?: {
    value?: string;
  };
}

export function StackedChartXAxis({ chartData, onChartClick }: Props) {
  const handleSelectIndex = (index: number) => {
    if (Number.isInteger(index) && index >= 0) {
      onChartClick?.(index);
    }
  };

  const handleXAxisTickClick = (event: React.MouseEvent<SVGTextElement>, label: string) => {
    event.stopPropagation();
    event.preventDefault();
    const clickIndex = chartData.findIndex((item) => item.label === label);
    handleSelectIndex(clickIndex);
  };

  return (
    <XAxis
      dataKey="label"
      tickLine={false}
      axisLine={false}
      tickMargin={8}
      tick={(props: XAxisTickProps) => {
        const { x, y, payload } = props;
        const label = payload?.value ?? '';

        return (
          <text
            x={Number(x)}
            y={Number(y)}
            dy={12}
            textAnchor="middle"
            fill="currentColor"
            className="cursor-pointer"
            onClick={(event) => handleXAxisTickClick(event, label)}
          >
            {label.slice(0, 12)}
          </text>
        );
      }}
    />
  );
}
