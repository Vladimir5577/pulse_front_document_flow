'use client';

import { type ReactNode, Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { AnalyticsChartSkeleton } from '@/features/Analytics/components/AnalyticsChartSkeleton';
import { useAnalyticsDashboard } from '@/features/Analytics/hooks/useAnalyticsDashboard';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import { fetchEmployeesDashboardData, fetchEmployeesOverview } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { limit, offset } = useAnalyticsRangeUrl();
  const dashboard = useAppSelector((state) => state.analyticsEmployees);

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isTurnoverPage = normalizedPathname === '/analytics-employees/employees-turnover';
  const isOverviewPage = normalizedPathname === '/analytics-employees';

  const backLinkTitle = useMemo(() => {
    return isOverviewPage ? '' : 'Аналитика кадров';
  }, [isOverviewPage]);

  useAnalyticsDashboard(
    fetchEmployeesDashboardData,
    clearEmployeesDashboardData,
    isOverviewPage ? null : { limit, offset },
    dashboard,
    fetchEmployeesOverview,
  );

  const skeleton = <AnalyticsChartSkeleton showSlider={!isTurnoverPage} />;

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
