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
      tickMargin={1}
      tick={(props: XAxisTickProps) => {
        const { x, y, payload } = props;
        const label = payload?.value ?? '';
        const slice = label.slice(0, 12);
        const hint = chartData.find((item) => item.label === label)?.tooltipLabel;
        const tx = Number(x);
        const ty = Number(y);
        const w = Math.max(slice.length * 6.5 + 12, 28);
        const h = 15;

        return (
          <g className="chart-period-tick">
            {hint ? <title>{hint}</title> : null}
            <rect
              fill="var(--accent)"
              height={h}
              rx={8}
              ry={8}
              width={w}
              x={tx - w / 2 - 3}
              y={ty + 12 - h / 2}
            />
            <text
              x={tx - 3}
              y={ty}
              dy={16}
              textAnchor="middle"
              className="cursor-pointer !fill-[var(--accent-foreground)]"
              onClick={(event) => handleXAxisTickClick(event, label)}
            >
              {label.slice(0, 12)}
            </text>
          </g>
        );
      }}
    />
  );
}
