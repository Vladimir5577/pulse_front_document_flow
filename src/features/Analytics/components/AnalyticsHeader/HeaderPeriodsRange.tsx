'use client';

import { useEffect, useMemo } from 'react';
import { Skeleton } from '@heroui/react';
import { usePathname } from 'next/navigation';
import RangeSlider, { type RangeSliderLabelMapItem } from '@/components/RangeSlider';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  resetAnalyticsFilters,
  setAnalyticsFilters,
} from '@/redux/analyticsFilters/analyticsFiltersSlice';
import {
  AnalyticsReportType,
  type AnalyticsReportTypeValue,
} from '@/types/features/analyticsReports';

import {
  isTkoKpiDetailPath,
  TKO_SUMMARY_MAX_LIMIT,
} from '@/features/Analytics/AnalyticsTko/utils/parseTkoMetricKey';
import { useAnalyticsRangeUrl } from '../../hooks/useAnalyticsRangeUrl';
const TKO_MAX_SLIDER_SPAN = TKO_SUMMARY_MAX_LIMIT;
const HEADER_SLIDER_HIDDEN_PREFIXES = [
  '/analytics-finance',
  '/analytics-appeals',
  '/analytics-employees',
  '/analytics-transport',
  '/analytics-clients-department',
];
const HEADER_SLIDER_EXCEPTIONS = new Set(['/analytics-employees/employees-turnover']);

export function isHeaderSliderHidden(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (HEADER_SLIDER_EXCEPTIONS.has(normalized)) {
    return false;
  }
  if (isTkoKpiDetailPath(normalized)) {
    return true;
  }
  return HEADER_SLIDER_HIDDEN_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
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

function HeaderPeriodsRangeContent({
  reportType,
}: {
  reportType: AnalyticsReportTypeValue;
}) {
  const dispatch = useAppDispatch();
  const { limit: urlLimit, offset: urlOffset, setRangeInUrl } = useAnalyticsRangeUrl();
  const usesUrlRange = reportType === AnalyticsReportType.Hr;

  const { dashboardData: employeesData, loading: employeesLoading } = useAppSelector(
    (state) => state.analyticsEmployees,
  );
  const tkoData = useAppSelector((state) => state.analyticsTko.dashboardData);
  const tkoLoading = useAppSelector((state) => state.analyticsTko.loading);
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const { availableWeeks, dashboardLoading } = useMemo(() => {
    switch (reportType) {
      case AnalyticsReportType.Hr:
        return {
          availableWeeks: employeesData?.availableWeeks ?? [],
          dashboardLoading: employeesLoading,
        };
      case AnalyticsReportType.Tko:
        return {
          availableWeeks: tkoData?.availableWeeks ?? [],
          dashboardLoading: tkoLoading,
        };
      default:
        return { availableWeeks: [], dashboardLoading: false };
    }
  }, [
    employeesData?.availableWeeks,
    employeesLoading,
    reportType,
    tkoData?.availableWeeks,
    tkoLoading,
  ]);

  useEffect(() => {
    if (usesUrlRange) {
      return;
    }
    dispatch(resetAnalyticsFilters());
    return () => {
      dispatch(resetAnalyticsFilters());
    };
  }, [dispatch, reportType, usesUrlRange]);

  const labelsMap = useMemo(
    () => buildAvailableWeeksPeriodLabelsMap(availableWeeks),
    [availableWeeks],
  );

  const periodsLoading = dashboardLoading && availableWeeks.length === 0;
  const maxSpan = reportType === AnalyticsReportType.Tko ? TKO_MAX_SLIDER_SPAN : undefined;
  const maxSpanHint =
    maxSpan !== undefined && availableWeeks.length > maxSpan ? `макс. ${maxSpan} нед.` : undefined;

  if (labelsMap.length > 0) {
    const activeLimit = usesUrlRange ? urlLimit : limit;
    const activeOffset = usesUrlRange ? urlOffset : offset;
    const selectedRange = analyticsFiltersToRange(labelsMap.length, activeOffset, activeLimit, maxSpan);
    return (
      <RangeSlider
        key={`${reportType}-${labelsMap.map((item) => item.value).join('-')}`}
        labelsMap={labelsMap}
        value={selectedRange}
        maxSpan={maxSpan}
        maxSpanHint={maxSpanHint}
        onChange={(range) => {
          const next = rangeToAnalyticsFilters(labelsMap.length, range, reportType);
          if (usesUrlRange) {
            setRangeInUrl(next.limit, next.offset);
          } else {
            dispatch(setAnalyticsFilters(next));
          }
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
          <Skeleton className="h-3 w-12 rounded-sm" />
          <Skeleton className="h-3 w-12 rounded-sm" />
        </div>
      </div>
    );
  }

  return null;
}

export function HeaderPeriodsRange() {
  const pathname = usePathname();
  const reportTypeFromPath = useMemo(
    () => resolveAnalyticsReportTypeFromPath(pathname),
    [pathname],
  );

  if (reportTypeFromPath === null || isHeaderSliderHidden(pathname)) {
    return null;
  }

  return <HeaderPeriodsRangeContent reportType={reportTypeFromPath} />;
}
