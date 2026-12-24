'use client';

import { useEffect, useMemo } from 'react';
import { Skeleton } from '@heroui/react';
import { usePathname } from 'next/navigation';
import RangeSlider, { type RangeSliderLabelMapItem } from '@/components/RangeSlider';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  DEFAULT_ANALYTICS_PERIOD_WEEKS,
  resetAnalyticsFilters,
  setAnalyticsFilters,
} from '@/redux/analyticsFilters/analyticsFiltersSlice';
import {
  AnalyticsReportType,
  type AnalyticsReportTypeValue,
} from '@/types/features/analyticsReports';
const TKO_SUMMARY_MAX_LIMIT = 12;
const TKO_MAX_SLIDER_SPAN = TKO_SUMMARY_MAX_LIMIT;
const HEADER_SLIDER_HIDDEN_PATHS = new Set(['/analytics-finance/debit']);

function isHeaderSliderHidden(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return HEADER_SLIDER_HIDDEN_PATHS.has(normalized);
}

export function resolveAnalyticsReportTypeFromPath(
  pathname: string,
): AnalyticsReportTypeValue | null {
  if (pathname.startsWith('/analytics-summary')) {
    return AnalyticsReportType.Summary;
  }
  if (pathname.startsWith('/analytics-employees')) {
    return AnalyticsReportType.Hr;
  }
  if (pathname.startsWith('/analytics-finance')) {
    return AnalyticsReportType.Finance;
  }
  if (pathname.startsWith('/analytics-appeals')) {
    return AnalyticsReportType.CitizenAppeals;
  }
  if (pathname.startsWith('/analytics-tko')) {
    return AnalyticsReportType.Tko;
  }
  if (pathname.startsWith('/analytics-transport')) {
    return AnalyticsReportType.Transport;
  }
  if (pathname.startsWith('/analytics-clients-department')) {
    return AnalyticsReportType.ClientsDepartment;
  }
  return null;
}

export function buildAvailableWeeksPeriodLabelsMap(
  availableWeeks: { startDate: string; endDate: string }[],
): RangeSliderLabelMapItem[] {
  const sorted = [...availableWeeks].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const labelsMap = sorted.map((week, index) => ({
    value: index + 1,
    isoDate: (() => {
      const date = new Date(week.endDate);
      date.setDate(date.getDate() + 1);
      return date.toISOString();
    })(),
  }));
  if (sorted.length > 0) {
    labelsMap.unshift({
      value: 0,
      isoDate: sorted[0].startDate,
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
    offset: Math.max(labelsMapLength - range[1] - 1, 0),
    limit: Math.max(range[1] - range[0], 1),
    reportType,
  };
}

export function analyticsFiltersToRange(
  labelsMapLength: number,
  offset: number,
  limit: number,
  maxSpan?: number,
): [number, number] {
  const maxIndex = Math.max(labelsMapLength - 1, 0);
  const to = Math.min(Math.max(maxIndex - Math.max(offset, 0), maxIndex > 0 ? 1 : 0), maxIndex);
  const effectiveLimit = maxSpan !== undefined && maxSpan > 0 ? Math.min(limit, maxSpan) : limit;
  const from = Math.min(Math.max(to - Math.max(effectiveLimit, 1), 0), Math.max(to - 1, 0));
  return [from, to];
}

export function HeaderPeriodsRange() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();

  const reportTypeFromPath = useMemo(
    () => resolveAnalyticsReportTypeFromPath(pathname),
    [pathname],
  );
  const showRangeSlider = reportTypeFromPath !== null && !isHeaderSliderHidden(pathname);

  const { dashboardData: summaryData, loading: summaryLoading } = useAppSelector(
    (state) => state.analyticsSummary,
  );
  const { dashboardData: employeesData, loading: employeesLoading } = useAppSelector(
    (state) => state.analyticsEmployees,
  );
  const { dashboardData: financeData, loading: financeLoading } = useAppSelector(
    (state) => state.analytics,
  );
  const { dashboardData: appealsData, loading: appealsLoading } = useAppSelector(
    (state) => state.analyticsAppeals,
  );
  const tkoData = useAppSelector((state) => state.analyticsTko.dashboardData);
  const tkoLoading = useAppSelector((state) => state.analyticsTko.loading);
  const transportData = useAppSelector((state) => state.analyticsTransport.dashboardData);
  const transportLoading = useAppSelector((state) => state.analyticsTransport.loading);
  const clientsDepartmentData = useAppSelector((state) => state.analyticsClientsDepartment.dashboardData);
  const clientsDepartmentLoading = useAppSelector((state) => state.analyticsClientsDepartment.loading);
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const { availableWeeks, dashboardLoading } = useMemo(() => {
    switch (reportTypeFromPath) {
      case AnalyticsReportType.Summary:
        return {
          availableWeeks: summaryData?.availableWeeks ?? [],
          dashboardLoading: summaryLoading,
        };
      case AnalyticsReportType.Hr:
        return {
          availableWeeks: employeesData?.availableWeeks ?? [],
          dashboardLoading: employeesLoading,
        };
      case AnalyticsReportType.Finance:
        return {
          availableWeeks: financeData?.availableWeeks ?? [],
          dashboardLoading: financeLoading,
        };
      case AnalyticsReportType.CitizenAppeals:
        return {
          availableWeeks: appealsData?.availableWeeks ?? [],
          dashboardLoading: appealsLoading,
        };
      case AnalyticsReportType.Tko:
        return {
          availableWeeks: tkoData?.availableWeeks ?? [],
          dashboardLoading: tkoLoading,
        };
      case AnalyticsReportType.Transport:
        return {
          availableWeeks: transportData?.availableWeeks ?? [],
          dashboardLoading: transportLoading,
        };
      case AnalyticsReportType.ClientsDepartment:
        return {
          availableWeeks: clientsDepartmentData?.availableWeeks ?? [],
          dashboardLoading: clientsDepartmentLoading,
        };
      default:
        return { availableWeeks: [], dashboardLoading: false };
    }
  }, [
    appealsData?.availableWeeks,
    appealsLoading,
    summaryData?.availableWeeks,
    summaryLoading,
    employeesData?.availableWeeks,
    employeesLoading,
    financeData?.availableWeeks,
    financeLoading,
    reportTypeFromPath,
    tkoData?.availableWeeks,
    tkoLoading,
    transportData?.availableWeeks,
    transportLoading,
    clientsDepartmentData?.availableWeeks,
    clientsDepartmentLoading,
  ]);

  useEffect(() => {
    dispatch(resetAnalyticsFilters());
  }, [dispatch, reportTypeFromPath]);

  const labelsMap = useMemo(
    () => buildAvailableWeeksPeriodLabelsMap(availableWeeks),
    [availableWeeks],
  );

  const periodsLoading = dashboardLoading && availableWeeks.length === 0;

  const defaultRange = useMemo((): [number, number] | null => {
    const last = labelsMap[labelsMap.length - 1];
    if (!last) {
      return null;
    }
    const from = Math.max(labelsMap.length - (DEFAULT_ANALYTICS_PERIOD_WEEKS + 1), 0);
    const to = labelsMap.length - 1;
    return [from, to];
  }, [labelsMap]);

  useEffect(() => {
    if (!defaultRange || labelsMap.length === 0 || offset !== -1 || periodsLoading || !reportTypeFromPath) {
      return;
    }

    dispatch(setAnalyticsFilters(rangeToAnalyticsFilters(labelsMap.length, defaultRange, reportTypeFromPath)));
  }, [defaultRange, dispatch, labelsMap.length, offset, periodsLoading, reportTypeFromPath]);

  if (!showRangeSlider) {
    return null;
  }

  const maxSpan = reportTypeFromPath === AnalyticsReportType.Tko ? TKO_MAX_SLIDER_SPAN : undefined;
  const maxSpanHint =
    maxSpan !== undefined && availableWeeks.length > maxSpan ? `макс. ${maxSpan} нед.` : undefined;

  if (labelsMap.length > 0 && defaultRange) {
    const selectedRange = analyticsFiltersToRange(labelsMap.length, offset, limit, maxSpan);
    return (
      <RangeSlider
        key={`${reportTypeFromPath}-${labelsMap.map((item) => item.value).join('-')}`}
        labelsMap={labelsMap}
        value={selectedRange}
        defaultRange={defaultRange}
        maxSpan={maxSpan}
        maxSpanHint={maxSpanHint}
        onChange={(range) => {
          if (!reportTypeFromPath) {
            return;
          }
          dispatch(setAnalyticsFilters(rangeToAnalyticsFilters(labelsMap.length, range, reportTypeFromPath)));
        }}
        label="Период"
        className="w-auto pt-3"
      />
    );
  }

  if (periodsLoading) {
    return (
      <div
        className="grid w-auto min-w-full max-w-xl gap-2 pt-3 h-[108px] md:min-w-[400px]"
        aria-busy
        aria-label="Загрузка периодов"
      >
        <div className="mb-4 grid grid-cols-[1fr_auto] items-center gap-2">
          <Skeleton className="h-7 w-20 rounded-md" />
          <Skeleton className="h-7 w-36 rounded-md" />
        </div>
        <Skeleton className="h-5 w-full rounded-xl" />
        <div className="flex justify-between">
          <Skeleton className="h-3 w-12 rounded" />
          <Skeleton className="h-3 w-12 rounded" />
        </div>
      </div>
    );
  }

  return null;
}
