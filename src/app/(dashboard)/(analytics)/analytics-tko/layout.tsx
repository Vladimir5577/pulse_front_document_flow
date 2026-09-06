'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { BackLink } from '@/components/BackLink';
import AnalyticsHeader from '@/features/Analytics/AnalyticsHeader';
import { TKO_SUMMARY_MAX_LIMIT } from '@/features/Analytics/AnalyticsTko/constants';
import { fetchDashboardData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { AnalyticsReportType } from '@/types/features/analyticsReports';

export default function AnalyticsTkoLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);
  const { dashboardData } = useAppSelector((state) => state.analyticsTko);

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-tko' ? '' : 'Аналитика ТКО';
  }, [pathname]);

  const hideHeader = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-tko/week-details';
  }, [pathname]);

  const backHref = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    const segments = normalized === '/' ? [] : normalized.split('/').filter(Boolean);
    return segments.length <= 1 ? '/' : '/' + segments.slice(0, -1).join('/');
  }, [pathname]);

  useEffect(() => {
    void dispatch(
      fetchDashboardData({
        limit: Math.min(limit, TKO_SUMMARY_MAX_LIMIT),
        offset,
      }),
    );
  }, [dispatch, limit, offset, pathname]);

  return (
    <>
      {hideHeader ? (
        <div className="p-2 pt-1 md:px-6 md:pt-5 print:hidden">
          <BackLink href={backHref} title={backLinkTitle} />
        </div>
      ) : (
        <AnalyticsHeader backLinkTitle={backLinkTitle} />
      )}
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
