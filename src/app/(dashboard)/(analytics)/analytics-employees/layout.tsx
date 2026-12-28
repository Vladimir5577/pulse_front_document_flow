'use client';

import { type ReactNode, useEffect, useLayoutEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import { fetchEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const { dashboardData, error } = useAppSelector((state) => state.analyticsEmployees);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-employees';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика кадров';
  }, [isOverviewPage]);

  useLayoutEffect(() => {
    if (isOverviewPage) {
      return;
    }
    dispatch(clearEmployeesDashboardData());
    return () => {
      dispatch(clearEmployeesDashboardData());
    };
  }, [dispatch, isOverviewPage, normalizedPathname]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchEmployeesDashboardData({ limit, offset }));
  }, [dispatch, isOverviewPage, normalizedPathname, limit, offset]);

  const isTurnoverPage = normalizedPathname === '/analytics-employees/employees-turnover';

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">
        {!isOverviewPage && !dashboardData && !error ? (
          <AnalyticsChartSkeleton showSlider={!isTurnoverPage} />
        ) : (
          children
        )}
      </div>
    </>
  );
}
