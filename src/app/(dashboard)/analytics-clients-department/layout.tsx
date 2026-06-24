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

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-clients-department' ? '' : 'Аналитика абонотдела';
  }, [pathname]);

  useEffect(() => {
    void dispatch(fetchClientsDepartmentDashboardData({ limit, offset }));
  }, [dispatch, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
