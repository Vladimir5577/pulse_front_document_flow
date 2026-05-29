'use client';

import { useEffect, useMemo } from 'react';
import { Spinner } from '@heroui/react';
import { usePathname } from 'next/navigation';
import RangeSlider, { type RangeSliderLabelMapItem } from '@/components/RangeSlider';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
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
  return items.map((it, index) => {
    return {
      value: index + 1,
      label: `${formatDayMonthHumanized(it.period.endDate)}`,
    };
  });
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

  useEffect(() => {
    if (!showRangeSlider || !reportTypeFromPath) {
      return;
    }

    void dispatch(
      fetchAnalyticsReportsListData({
        type: reportTypeFromPath,
        page: 1,
        pageSize: REPORTS_LIST_PAGE_SIZE_FOR_SLIDER,
      }),
    );
  }, [dispatch, reportTypeFromPath, showRangeSlider]);

  const labelsMap = useMemo(
    () => buildReportsPeriodLabelsMap(reportsList?.items ?? []),
    [reportsList?.items],
  );
  const defaultRange = useMemo(():[number, number] | null => {
    const last = labelsMap[labelsMap.length - 1];
    if (!last) {
      return null;
    }
    return [2, last.value];
  }, [labelsMap]);

  if (!showRangeSlider) {
    return null;
  }

  if (labelsMap.length > 0 && defaultRange) {
    return (
      <RangeSlider
        key={`${reportTypeFromPath}-${labelsMap.map((item) => item.value).join('-')}`}
        labelsMap={labelsMap}
        defaultRange={defaultRange}
        label="Период"
        className="w-auto shrink-0 bg-surface-secondary/80 backdrop-blur-sm"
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
