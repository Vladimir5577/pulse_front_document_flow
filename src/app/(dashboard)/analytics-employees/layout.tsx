'use client';

import React, { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '../../../features/Analytics/AnalyticsHeader';
import { fetchEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);
  const filtersReady = limit !== -1 && offset !== -1;

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-employees' ? '' : 'Аналитика кадров';
  }, [pathname]);

  useEffect(() => {
    if (!filtersReady) {
      return;
    }

    void dispatch(fetchEmployeesDashboardData({ limit, offset }));
  }, [dispatch, filtersReady, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle}/>
      <div className="p-2 md:p-6">
        {children}
      </div>
    </>
  );
}