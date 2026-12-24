'use client';

import { useMemo } from 'react';

import RangeSlider from '@/components/RangeSlider';
import {
  analyticsFiltersToRange,
  buildAvailableWeeksPeriodLabelsMap,
  rangeToAnalyticsFilters,
} from '@/features/Analytics/AnalyticsHeader/HeaderPeriodsRange';
import { setAnalyticsFilters } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { AnalyticsReportTypeValue } from '@/types/features/analyticsReports';

interface AnalyticsChartPeriodSliderProps {
  availableWeeks: { startDate: string; endDate: string }[];
  reportType: AnalyticsReportTypeValue;
}

export function AnalyticsChartPeriodSlider({
  availableWeeks,
  reportType,
}: AnalyticsChartPeriodSliderProps) {
  const dispatch = useAppDispatch();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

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
          dispatch(
            setAnalyticsFilters(
              rangeToAnalyticsFilters(labelsMap.length, range, reportType),
            ),
          );
        }}
        className="min-w-0 max-w-none md:min-w-0"
      />
    </div>
  );
}
