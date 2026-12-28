'use client';

import { useMemo } from 'react';

import RangeSlider from '@/components/RangeSlider';
import { useAnalyticsRangeUrl } from '../hooks/useAnalyticsRangeUrl';
import {
  analyticsFiltersToRange,
  buildAvailableWeeksPeriodLabelsMap,
  rangeToAnalyticsFilters,
} from './AnalyticsHeader/HeaderPeriodsRange';
import type { AnalyticsReportTypeValue } from '@/types/features/analyticsReports';

interface AnalyticsChartPeriodSliderProps {
  availableWeeks: { startDate: string; endDate: string }[];
  reportType: AnalyticsReportTypeValue;
}

export function AnalyticsChartPeriodSlider({
  availableWeeks,
  reportType,
}: AnalyticsChartPeriodSliderProps) {
  const { limit, offset, setRangeInUrl } = useAnalyticsRangeUrl();

  const labelsMap = useMemo(
    () => buildAvailableWeeksPeriodLabelsMap(availableWeeks),
    [availableWeeks],
  );

  const selectedRange = useMemo(
    () => analyticsFiltersToRange(labelsMap.length, offset, limit),
    [labelsMap.length, offset, limit],
  );

  if (labelsMap.length <= 1) {
    return null;
  }

  return (
    <div className="pr-[15px]">
      <RangeSlider
        labelsMap={labelsMap}
        value={selectedRange}
        hideHeader
        onChange={(range) => {
          const next = rangeToAnalyticsFilters(labelsMap.length, range, reportType);
          setRangeInUrl(next.limit, next.offset);
        }}
        className="min-w-0 max-w-none md:min-w-0"
      />
    </div>
  );
}
