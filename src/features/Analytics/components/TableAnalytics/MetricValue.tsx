'use client';

import { Tooltip } from '@heroui/react';
import { memo } from 'react';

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

export const MetricValue = memo(function MetricValue({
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

  const valueContent = (
    <>
      {short}
      {unit && <span className="ml-1 text-muted-foreground">{unit}</span>}
    </>
  );

  const handleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onValueClick?.({
      value,
      metricKey,
      unit: unit ?? '',
      periodStartDate,
      periodEndDate,
    });
  };

  if (onValueClick) {
    return (
      <button
        type="button"
        aria-label={`${full}${unitSuffix}`}
        className="cursor-pointer text-left underline underline-offset-4 hover:text-accent"
        onClick={handleClick}
      >
        {valueContent}
      </button>
    );
  }

  return (
    <Tooltip delay={300}>
      <Tooltip.Trigger aria-label={`${full}${unitSuffix}`} className="cursor-default">
        {valueContent}
      </Tooltip.Trigger>
      <Tooltip.Content placement="top">{full}{unitSuffix}</Tooltip.Content>
    </Tooltip>
  );
});
