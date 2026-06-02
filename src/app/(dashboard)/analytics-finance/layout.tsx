'use client';

import React, { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '../../../features/Analytics/AnalyticsHeader';
import { fetchDashboardData } from '@/redux/analyticsFinance/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset, reportType } = useAppSelector((state) => state.analyticsFilters);
  const filtersReady =
    limit !== -1 &&
    offset !== -1 &&
    reportType === AnalyticsReportType.Finance;

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-finance' ? '' : 'Аналитика финансов';
  }, [pathname]);

  useEffect(() => {
    if (!filtersReady) {
      return;
    }

    void dispatch(fetchDashboardData({ limit, offset }));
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
