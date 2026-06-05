'use client';

import { Tooltip } from '@heroui/react';

import { formatValueMillions, formatValueMillionsFull } from '@/lib/utils';

export type MetricValueClickProps = {
  value: number;
  metricKey: string;
  unit: string;
  periodStartDate: string;
  periodEndDate: string;
};

export type MetricValueClickHandler = (valueProps: MetricValueClickProps) => void;

type MetricValueProps = {
  value: number;
  unit?: string;
  metricKey: string;
  periodStartDate: string;
  periodEndDate: string;
  onValueClick?: MetricValueClickHandler;
};

export function MetricValue({
  value,
  unit,
  metricKey,
  periodStartDate,
  periodEndDate,
  onValueClick,
}: MetricValueProps) {
  const short = formatValueMillions(value);
  const full = formatValueMillionsFull(value);
  const unitSuffix = unit ? ` ${unit}` : '';

  const handleClick = () => {
    onValueClick?.({
      value,
      metricKey,
      unit: unit ?? '',
      periodStartDate,
      periodEndDate,
    });
  };

  return (
    <Tooltip delay={300}>
      <Tooltip.Trigger
        aria-label={`${full}${unitSuffix}`}
        className={onValueClick ? 'cursor-pointer underline underline-offset-4 hover:text-accent' : 'cursor-default'}
        onClick={onValueClick ? handleClick : undefined}
      >
        {short}
        {unit && <span className="ml-1 text-muted-foreground">{unit}</span>}
      </Tooltip.Trigger>
      <Tooltip.Content placement="top">{full}{unitSuffix}</Tooltip.Content>
    </Tooltip>
  );
}
