'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/AnalyticsHeader';
import { fetchClientsDepartmentDashboardData } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsClientsDepartmentLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-clients-department';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика абонотдела';
  }, [isOverviewPage]);

  useEffect(() => {
    if (isOverviewPage) {
      return;
    }
    void dispatch(fetchClientsDepartmentDashboardData({ limit, offset }));
  }, [dispatch, isOverviewPage, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
