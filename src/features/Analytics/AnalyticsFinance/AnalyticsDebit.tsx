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
import { FinanceRootMetricKey } from '@/types/features/analytics';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

import AnalyticsUniversalChart from '../AnalyticsUniversalChart';

export default function AnalyticsDebit() {
  const dispatch = useAppDispatch();
  const actualDate = useAppSelector((state) => state.analytics.visualDataKpi?.actualDate);
  const periods = useAppSelector((state) => state.analytics.dashboardData?.weeks ?? []);
  const availableWeeks = useAppSelector((state) => state.analytics.dashboardData?.availableWeeks ?? []);
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const labelsMap = useMemo(
    () => buildAvailableWeeksPeriodLabelsMap(availableWeeks),
    [availableWeeks],
  );

  const selectedRange = useMemo(
    () => analyticsFiltersToRange(labelsMap.length, offset, limit),
    [labelsMap.length, offset, limit],
  );

  const periodSlider =
    labelsMap.length > 1 ? (
      <div className="pr-[15px]">
        <RangeSlider
          labelsMap={labelsMap}
          value={selectedRange}
          hideHeader
          onChange={(range) => {
            dispatch(
              setAnalyticsFilters(
                rangeToAnalyticsFilters(labelsMap.length, range, AnalyticsReportType.Finance),
              ),
            );
          }}
          className="min-w-0 max-w-none md:min-w-0"
        />
      </div>
    ) : null;

  return (
    <>
      <AnalyticsUniversalChart
        periods={periods}
        metricKey={FinanceRootMetricKey.Debit}
        unit="₽"
        compareChildMetricsEpsilon={10}
        chartFooter={periodSlider}
      />
      {actualDate ? (
        <div className="mt-4 text-xs text-muted">Актуальность данных: {actualDate}</div>
      ) : null}
    </>
  );
}
