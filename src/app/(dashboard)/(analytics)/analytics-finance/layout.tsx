'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/AnalyticsHeader';
import { fetchDashboardData } from '@/redux/analyticsFinance/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-finance';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика финансов';
  }, [isOverviewPage]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchDashboardData({ limit, offset }));
  }, [dispatch, isOverviewPage, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
