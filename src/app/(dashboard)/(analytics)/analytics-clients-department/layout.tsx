'use client';

import { type ReactNode, Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsDashboard } from '@/features/Analytics/hooks/useAnalyticsDashboard';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearClientsDepartmentDashboardData } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import { fetchClientsDepartmentDashboardData, fetchClientsDepartmentOverview } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentThunk';
import { useAppSelector } from '@/redux/hooks';

export default function AnalyticsClientsDepartmentLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const dashboard = useAppSelector((state) => state.analyticsClientsDepartment);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isOverviewPage = normalizedPathname === '/analytics-clients-department';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика абонотдела';
  }, [isOverviewPage]);

  useAnalyticsDashboard(
    fetchClientsDepartmentDashboardData,
    clearClientsDepartmentDashboardData,
    isOverviewPage ? null : { limit, offset },
    dashboard,
    fetchClientsDepartmentOverview,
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
