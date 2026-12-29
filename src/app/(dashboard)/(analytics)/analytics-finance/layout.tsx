'use client';

import { type ReactNode, Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsDashboard } from '@/features/Analytics/hooks/useAnalyticsDashboard';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearFinanceDashboardData } from '@/redux/analyticsFinance/analyticsSlice';
import { fetchDashboardData, fetchFinanceOverview } from '@/redux/analyticsFinance/analyticsThunk';
import { useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const dashboard = useAppSelector((state) => state.analytics);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-finance';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика финансов';
  }, [isOverviewPage]);

  useAnalyticsDashboard(
    fetchDashboardData,
    clearFinanceDashboardData,
    isOverviewPage ? null : { limit, offset },
    dashboard,
    fetchFinanceOverview,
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
