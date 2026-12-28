'use client';

import { type ReactNode, useEffect, useLayoutEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearFinanceDashboardData } from '@/redux/analyticsFinance/analyticsSlice';
import { fetchDashboardData } from '@/redux/analyticsFinance/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const { dashboardData, error } = useAppSelector((state) => state.analytics);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-finance';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика финансов';
  }, [isOverviewPage]);

  useLayoutEffect(() => {
    if (isOverviewPage) {
      return;
    }
    dispatch(clearFinanceDashboardData());
    return () => {
      dispatch(clearFinanceDashboardData());
    };
  }, [dispatch, isOverviewPage, normalizedPathname]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchDashboardData({ limit, offset }));
  }, [dispatch, isOverviewPage, normalizedPathname, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">
        {!isOverviewPage && !dashboardData && !error ? <AnalyticsChartSkeleton /> : children}
      </div>
    </>
  );
}
