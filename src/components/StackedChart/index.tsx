'use client';

import type { ComponentProps } from 'react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip } from 'recharts';
import type { CurveType } from 'recharts/types/shape/Curve';

import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';
import { StackedChartArea } from './StackedChartArea';
import { StackedChartStackedAreas } from './StackedChartStackedAreas';
import { StackedChartTooltip } from './StackedChartTooltip';
import { StackedChartXAxis } from './StackedChartXAxis';
import { StackedChartYAxis } from './StackedChartYAxis';

interface Props {
  chartData: StackedChartDatum[];
  /** When set, chart renders stacked areas/bars by category (colors from series) */
  stackSeries?: StackedChartStackSeries[];
  selectedPeriodIndex?: number;
  unit?: string;
  onChartClick?: (clickIndex: number) => void;
  curveType?: CurveType;
  hideYAxis?: boolean;
  variant?: 'area' | 'bar';
}

type AreaChartClickHandler = NonNullable<ComponentProps<typeof AreaChart>['onClick']>;
type BarChartClickHandler = NonNullable<ComponentProps<typeof BarChart>['onClick']>;

export function StackedChart({
  chartData,
  stackSeries,
  selectedPeriodIndex,
  unit,
  onChartClick,
  curveType = 'natural',
  hideYAxis = false,
  variant = 'bar',
}: Props) {
  const isMobile = useIsMobile();
  const isBar = variant === 'bar';
  const stackDataKeysForY = stackSeries?.length ? stackSeries.map((s) => s.dataKey) : ['value'];
  const yDomainMinFromZero = isBar || Boolean(stackSeries?.length);
  const displayChartData: StackedChartDatum[] = yDomainMinFromZero
    ? chartData.map((row) => {
      const next: StackedChartDatum = {
        ...row,
        value: row.value < 0 ? 0 : row.value,
      };
      for (const key of stackDataKeysForY) {
        const num = Number(row[key]);
        if (Number.isFinite(num) && num < 0) {
          next[key] = 0;
        }
      }
      return next;
    })
    : chartData;

  const handleChartStateClick = (state: Parameters<AreaChartClickHandler>[0]) => {
    if (!state?.isTooltipActive) {
      return false;
    }
    const clickIndex = Number(state?.activeTooltipIndex);
    if (Number.isInteger(clickIndex) && clickIndex >= 0) {
      onChartClick?.(clickIndex);
    }
  };
  const handleAreaChartClick: AreaChartClickHandler = handleChartStateClick;
  const handleBarChartClick: BarChartClickHandler = handleChartStateClick;

  const chartKey = `${variant}:${stackSeries?.length ? stackSeries.map((s) => s.dataKey).join('|') : 'value'}`;
  const selectedLabel =
    Number.isInteger(selectedPeriodIndex) && selectedPeriodIndex! >= 0 && displayChartData[selectedPeriodIndex!]
      ? displayChartData[selectedPeriodIndex!].label
      : null;

  const sharedElements = (
    <>
      <CartesianGrid
        vertical={true}
        stroke="var(--border)"
        strokeOpacity={0.3}
      />
      {selectedLabel ? (
        <ReferenceLine
          x={selectedLabel}
          stroke="var(--analytics-series-blue)"
          strokeOpacity={1}
          strokeDasharray="4 4"
        />
      ) : null}
      <StackedChartXAxis chartData={displayChartData} onChartClick={onChartClick} />
      <StackedChartYAxis
        chartData={displayChartData}
        stackDataKeys={stackDataKeysForY}
        yDomainMinFromZero={yDomainMinFromZero}
        hideYAxis={hideYAxis}
      />
      {!isMobile ? (
        <Tooltip
          cursor={isBar ? { fill: 'var(--analytics-series-blue)', fillOpacity: 0.08 } : false}
          isAnimationActive={false}
          wrapperStyle={{ zIndex: 20 }}
          content={<StackedChartTooltip stackSeries={stackSeries} unit={unit} />}
        />
      ) : null}
    </>
  );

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
          {isBar ? (
            <BarChart
              key={chartKey}
              data={displayChartData}
              onClick={handleBarChartClick}
              margin={{ left: 12, right: 12 }}
            >
              {sharedElements}
              {stackSeries?.length ? (
                stackSeries.map((series, index) => (
                  <Bar
                    key={series.dataKey}
                    dataKey={series.dataKey}
                    name={series.name}
                    stackId="stack"
                    fill={series.color}
                    fillOpacity={0.85}
                    radius={index === stackSeries.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    isAnimationActive={false}
                  />
                ))
              ) : (
                <Bar
                  dataKey="value"
                  fill="var(--analytics-series-blue)"
                  fillOpacity={0.85}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              )}
            </BarChart>
          ) : (
            <AreaChart
              key={chartKey}
              data={displayChartData}
              onClick={handleAreaChartClick}
              margin={{ left: 12, right: 12 }}
            >
              {sharedElements}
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
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
