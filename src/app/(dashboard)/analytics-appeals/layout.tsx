'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/AnalyticsHeader';
import { fetchAppealsDashboardData } from '@/redux/analyticsAppeals/analyticsAppealsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

export default function AnalyticsAppealsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-appeals' ? '' : 'Аналитика обращений';
  }, [pathname]);

  useEffect(() => {
    void dispatch(fetchAppealsDashboardData({ limit, offset }));
  }, [dispatch, limit, offset]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
