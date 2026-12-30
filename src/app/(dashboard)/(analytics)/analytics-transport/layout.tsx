'use client';

import { type ReactNode, Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsDashboard } from '@/features/Analytics/hooks/useAnalyticsDashboard';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearTransportDashboardData } from '@/redux/analyticsTransport/analyticsTransportSlice';
import { fetchTransportDashboardData, fetchTransportOverview } from '@/redux/analyticsTransport/analyticsTransportThunk';
import { useAppSelector } from '@/redux/hooks';

export default function AnalyticsTransportLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const dashboard = useAppSelector((state) => state.analyticsTransport);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-transport';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика транспорта';
  }, [isOverviewPage]);

  useAnalyticsDashboard(
    fetchTransportDashboardData,
    clearTransportDashboardData,
    isOverviewPage ? null : { limit, offset },
    dashboard,
    fetchTransportOverview,
  );

  const skeleton = <AnalyticsChartSkeleton />;

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">
        <Suspense fallback={isOverviewPage ? null : skeleton}>
          {!isOverviewPage && !dashboard.dashboardData && !dashboard.error ? skeleton : children}
        </Suspense>
      </div>
    </>
  );
}
