'use client';

import type { ComponentProps } from 'react';
import { useIsMobile } from '@heroui/use-is-mobile';
import { AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip } from 'recharts';
import type { CurveType } from 'recharts/types/shape/Curve';

import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';
import { StackedChartArea } from './StackedChartArea';
import { StackedChartStackedAreas } from './StackedChartStackedAreas';
import { StackedChartTooltip } from './StackedChartTooltip';
import { StackedChartXAxis } from './StackedChartXAxis';
import { StackedChartYAxis } from './StackedChartYAxis';

interface Props {
  chartData: StackedChartDatum[];
  /** When set, chart renders stacked areas by category (colors from series) */
  stackSeries?: StackedChartStackSeries[];
  selectedPeriodIndex?: number;
  unit?: string;
  onChartClick?: (clickIndex: number) => void;
  curveType?: CurveType;
  hideYAxis?: boolean;
}

type AreaChartClickHandler = NonNullable<ComponentProps<typeof AreaChart>['onClick']>;

export function StackedChart({
  chartData,
  stackSeries,
  selectedPeriodIndex,
  unit,
  onChartClick,
  curveType = 'natural',
  hideYAxis = false,
}: Props) {
  const isMobile = useIsMobile();
  const stackDataKeysForY = stackSeries?.length ? stackSeries.map((s) => s.dataKey) : ['value'];
  const yDomainMinFromZero = Boolean(stackSeries?.length);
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
    <div className="flex min-h-0 min-w-0 w-full flex-col justify-center text-xs [&_*:focus]:!outline-none [&_*:focus-visible]:!outline-none [&_*:focus]:!shadow-none [&_*:focus-visible]:!shadow-none">
      <div className="relative mx-auto aspect-video w-full min-h-[220px] min-w-0 shrink-0">
        <ResponsiveContainer
          width="100%"
          minWidth={0}
          minHeight={220}
          aspect={16 / 9}
          initialDimension={{ width: 640, height: 360 }}
        >
          <AreaChart
            key={stackSeries?.length ? stackSeries.map((s) => s.dataKey).join('|') : 'value-line'}
            data={chartData}
            onClick={handleAreaChartClick}
            margin={{ left: 12, right: 12 }}
          >
            <CartesianGrid
              vertical={true}
              stroke="var(--border)"
              strokeOpacity={0.3}
            />
            {Number.isInteger(selectedPeriodIndex) && selectedPeriodIndex! >= 0 && chartData[selectedPeriodIndex!] ? (
              <ReferenceLine
                x={chartData[selectedPeriodIndex!].label}
                stroke="var(--color-accent)"
                strokeOpacity={1}
                strokeDasharray="4 4"
              />
            ) : null}
            <StackedChartXAxis chartData={chartData} onChartClick={onChartClick} />
            <StackedChartYAxis
              chartData={chartData}
              stackDataKeys={stackDataKeysForY}
              yDomainMinFromZero={yDomainMinFromZero}
              hideYAxis={hideYAxis}
            />
            {!isMobile ? (
              <Tooltip
                cursor={false}
                isAnimationActive={false}
                content={<StackedChartTooltip stackSeries={stackSeries} unit={unit} />}
              />
            ) : null}
            {stackSeries?.length ? (
              <StackedChartStackedAreas
                stackSeries={stackSeries}
                selectedPeriodIndex={selectedPeriodIndex}
                curveType={curveType}
              />
            ) : (
              <StackedChartArea selectedPeriodIndex={selectedPeriodIndex} curveType={curveType} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
