'use client';

import { type ReactNode, useEffect, useLayoutEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearTransportDashboardData } from '@/redux/analyticsTransport/analyticsTransportSlice';
import { fetchTransportDashboardData } from '@/redux/analyticsTransport/analyticsTransportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsTransportLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const { dashboardData, error } = useAppSelector((state) => state.analyticsTransport);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-transport';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика транспорта';
  }, [isOverviewPage]);

  useLayoutEffect(() => {
    if (isOverviewPage) {
      return;
    }
    dispatch(clearTransportDashboardData());
    return () => {
      dispatch(clearTransportDashboardData());
    };
  }, [dispatch, isOverviewPage, normalizedPathname]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchTransportDashboardData({ limit, offset }));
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
