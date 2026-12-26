'use client';

import { useMemo } from 'react';
import type { Key } from '@heroui/react';
import { Segment } from '@heroui-pro/react';

import type {
  AnalyticsOverviewApiResponse,
  AnalyticsOverviewPeriod,
} from '@/types/features/analytics';

import { formatOverviewPeriodLabel, OVERVIEW_PERIOD_OPTIONS } from '../utils/overviewUtils';

interface AnalyticsOverviewPeriodBarProps {
  period: AnalyticsOverviewPeriod;
  periods: AnalyticsOverviewApiResponse['periods'] | undefined;
  onChange: (period: AnalyticsOverviewPeriod) => void;
}

export function AnalyticsOverviewPeriodBar({
  period,
  periods,
  onChange,
}: AnalyticsOverviewPeriodBarProps) {
  const periodRangeLabel = useMemo(
    () => formatOverviewPeriodLabel(periods ?? null, period),
    [periods, period],
  );

  const handleSelectionChange = (key: Key) => {
    const next = String(key) as AnalyticsOverviewPeriod;
    if (next !== period) {
      onChange(next);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 md:mb-6">
      <Segment
        aria-label="Период сравнения со средним"
        className="w-full sm:w-auto"
        selectedKey={period}
        size="md"
        onSelectionChange={handleSelectionChange}
      >
        {OVERVIEW_PERIOD_OPTIONS.map((option) => (
          <Segment.Item
            key={option.id}
            className="min-w-fit flex-1 sm:flex-initial"
            id={option.id}
          >
            {option.label}
          </Segment.Item>
        ))}
      </Segment>
      {periodRangeLabel ? (
        <span className="text-sm font-medium text-muted">{periodRangeLabel}</span>
      ) : null}
    </div>
  );
}
