'use client';

import { type ReactNode, useEffect, useLayoutEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearAppealsDashboardData } from '@/redux/analyticsAppeals/analyticsAppealsSlice';
import { fetchAppealsDashboardData } from '@/redux/analyticsAppeals/analyticsAppealsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsAppealsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const { dashboardData, error } = useAppSelector((state) => state.analyticsAppeals);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-appeals';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика обращений';
  }, [isOverviewPage]);

  useLayoutEffect(() => {
    if (isOverviewPage) {
      return;
    }
    dispatch(clearAppealsDashboardData());
    return () => {
      dispatch(clearAppealsDashboardData());
    };
  }, [dispatch, isOverviewPage, normalizedPathname]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchAppealsDashboardData({ limit, offset }));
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
