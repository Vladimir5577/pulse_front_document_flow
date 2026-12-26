'use client';

import { type ReactNode, useEffect, useLayoutEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearClientsDepartmentDashboardData } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import { fetchClientsDepartmentDashboardData } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsClientsDepartmentLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const { dashboardData, error } = useAppSelector((state) => state.analyticsClientsDepartment);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-clients-department';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика абонотдела';
  }, [isOverviewPage]);

  useLayoutEffect(() => {
    if (isOverviewPage) {
      return;
    }
    dispatch(clearClientsDepartmentDashboardData());
    return () => {
      dispatch(clearClientsDepartmentDashboardData());
    };
  }, [dispatch, isOverviewPage, normalizedPathname]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchClientsDepartmentDashboardData({ limit, offset }));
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
