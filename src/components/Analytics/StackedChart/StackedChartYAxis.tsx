'use client';

import { useMemo } from 'react';
import { YAxis } from 'recharts';
import { formatValueMillions } from '@/lib/utils';
import type { StackedChartDatum } from '@/types/charts';

interface Props {
  dataKey: string;
  chartData: StackedChartDatum[];
  /** When set, Y scale uses sum of these keys per row (stacked totals) */
  stackDataKeys?: string[];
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

const getNiceStep = (rawStep: number) => {
  if (!Number.isFinite(rawStep) || rawStep <= 0) {
    return 1;
  }

  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;

  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
};

export function StackedChartYAxis({ dataKey, chartData, stackDataKeys }: Props) {
  const { minDomain, maxDomain, ticks } = useMemo(() => {
    const values = chartData
      .map((item) => {
        if (stackDataKeys?.length) {
          const sum = stackDataKeys.reduce((acc, key) => {
            const v = Number((item as Record<string, unknown>)[key]);
            return acc + (Number.isFinite(v) ? v : 0);
          }, 0);
          return sum;
        }

        const valueByKey = (item as unknown as Record<string, unknown>)[dataKey];
        return Number(valueByKey);
      })
      .filter((value) => Number.isFinite(value));

    if (!values.length) {
      return { minDomain: 0, maxDomain: 1, ticks: [0, 1] };
    }

    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const range = rawMax - rawMin;
    const maxAbs = Math.max(Math.abs(rawMin), Math.abs(rawMax), 1);
    const roughStep = range > 0 ? range / 5 : maxAbs / 8;
    const step = getNiceStep(roughStep);

    const stacked = Boolean(stackDataKeys?.length);
    const minDomainValue = stacked ? 0 : Math.floor(rawMin / step - 1) * step;
    const maxDomainValue = Math.ceil(rawMax / step + 1) * step;
    const normalizedMax = maxDomainValue === minDomainValue ? maxDomainValue + step : maxDomainValue;

    const ticksValues: number[] = [];
    for (let value = minDomainValue; value <= normalizedMax; value += step) {
      ticksValues.push(value);
      if (ticksValues.length > 1000) {
        break;
      }
    }

    return { minDomain: minDomainValue, maxDomain: normalizedMax, ticks: ticksValues };
  }, [chartData, dataKey, stackDataKeys]);

  return (
    <YAxis
      {...(stackDataKeys?.length ? {} : { dataKey })}
      type="number"
      allowDataOverflow
      domain={[minDomain, maxDomain]}
      ticks={ticks}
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
  );
}
