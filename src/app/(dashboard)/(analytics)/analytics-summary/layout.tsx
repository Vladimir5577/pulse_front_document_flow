'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/Analytics/AnalyticsHeader';
import { fetchSummaryDashboardData } from '@/redux/analyticsSummary/analyticsSummaryThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsSummaryLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-summary' ? '' : 'Сводка аналитики';
  }, [pathname]);

  useEffect(() => {
    void dispatch(fetchSummaryDashboardData({ limit, offset }));
  }, [dispatch, limit, offset]);

  return (
    <>
      {/* Как в остальных analytics-layout: без шапки раздел наследовал чужой
          период и не давал его сменить (FE-05). */}
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
