'use client';

import { useEffect, useMemo } from 'react';
import { Spinner } from '@heroui/react';
import { usePathname } from 'next/navigation';
import RangeSlider, { type RangeSliderLabelMapItem } from '@/components/RangeSlider';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setAnalyticsFilters, resetAnalyticsFilters } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { fetchAnalyticsReportsListData } from '@/redux/analyticsReports/analyticsReportsThunk';
import {
  type AnalyticsReportsListItem,
  AnalyticsReportType,
  AnalyticsReportTypeValue
} from '@/types/features/analyticsReports';
import { formatDayMonthHumanized } from '@/lib/utils';

const REPORTS_LIST_PAGE_SIZE_FOR_SLIDER = 100;

export function resolveAnalyticsReportTypeFromPath(
  pathname: string,
): AnalyticsReportTypeValue | null {
  if (pathname.startsWith('/analytics-employees')) {
    return AnalyticsReportType.Hr;
  }
  if (pathname.startsWith('/analytics-finance')) {
    return AnalyticsReportType.Finance;
  }
  if (pathname.startsWith('/analytics-appeals')) {
    return AnalyticsReportType.CitizenAppeals;
  }
  return null;
}

export function buildReportsPeriodLabelsMap(
  items: AnalyticsReportsListItem[],
): RangeSliderLabelMapItem[] {
  const labelsMap = [...items].sort((a, b) => {
    return a.period.startDate < b.period.endDate ? -1 : 1;
  }).map((it, index) => {
    return {
      value: index + 1,
      label: `${formatDayMonthHumanized(it.period.endDate)}`,
    };
  });
  if (items && items.length > 0) {
    labelsMap.unshift({
      value: 0,
      label: `${formatDayMonthHumanized(items[items.length - 1].period.startDate)}`,
    });
  }
  return labelsMap;
}

export function rangeToAnalyticsFilters(
  labelsMapLength: number,
  range: [number, number],
  reportType: AnalyticsReportTypeValue,
): { offset: number; limit: number; reportType: AnalyticsReportTypeValue } {
  return {
    offset: labelsMapLength - range[1] - 1,
    limit: range[1] - range[0],
    reportType,
  };
}

export function HeaderPeriodsRange() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();

  const reportTypeFromPath = useMemo(
    () => resolveAnalyticsReportTypeFromPath(pathname),
    [pathname],
  );
  const showRangeSlider = reportTypeFromPath !== null;

  const { reportsList, loading: reportsListLoading } = useAppSelector(
    (state) => state.analyticsReports,
  );
  const { offset } = useAppSelector((state) => state.analyticsFilters);

  useEffect(() => {
    dispatch(resetAnalyticsFilters());
  }, [dispatch, reportTypeFromPath]);

  useEffect(() => {
    if (!reportTypeFromPath) {
      return;
    }

    void dispatch(
      fetchAnalyticsReportsListData({
        type: reportTypeFromPath,
        page: 1,
        pageSize: REPORTS_LIST_PAGE_SIZE_FOR_SLIDER,
      }),
    );
  }, [dispatch, reportTypeFromPath]);

  const labelsMap = useMemo(
    () => buildReportsPeriodLabelsMap(reportsList?.items ?? []),
    [reportsList?.items],
  );
  const defaultRange = useMemo(():[number, number] | null => {
    const last = labelsMap[labelsMap.length - 1];
    if (!last) {
      return null;
    }
    const from = (labelsMap.length - 4 >= 0) ? (labelsMap.length - 4) : 0;
    const to = labelsMap.length - 1;
    return [from, to];
  }, [labelsMap]);

  useEffect(() => {
    if (!defaultRange || labelsMap.length === 0 || offset !== -1 || reportsListLoading || !reportTypeFromPath) {
      return;
    }

    dispatch(setAnalyticsFilters(rangeToAnalyticsFilters(labelsMap.length, defaultRange, reportTypeFromPath)));
  }, [defaultRange, dispatch, labelsMap.length, offset, reportTypeFromPath, reportsListLoading]);

  if (!showRangeSlider) {
    return null;
  }

  if (labelsMap.length > 0 && defaultRange) {
    return (
      <RangeSlider
        key={`${reportTypeFromPath}-${labelsMap.map((item) => item.value).join('-')}`}
        labelsMap={labelsMap}
        defaultRange={defaultRange}
        onChange={(range) => {
          if (!reportTypeFromPath) {
            return;
          }
          dispatch(setAnalyticsFilters(rangeToAnalyticsFilters(labelsMap.length, range, reportTypeFromPath)));
        }}
        label="Период"
        className="w-auto backdrop-blur-sm"
      />
    );
  }

  if (reportsListLoading) {
    return (
      <div className="flex min-w-[400px] items-center justify-center py-2">
        <Spinner aria-label="Загрузка периодов" color="accent" size="sm" />
      </div>
    );
  }

  return null;
}
