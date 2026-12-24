'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/AnalyticsHeader';
import { fetchTransportDashboardData } from '@/redux/analyticsTransport/analyticsTransportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsTransportLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-transport';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика транспорта';
  }, [isOverviewPage]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchTransportDashboardData({ limit, offset }));
  }, [dispatch, isOverviewPage, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
