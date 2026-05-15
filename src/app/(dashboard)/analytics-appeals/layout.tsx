'use client';

import { type ReactNode, useEffect } from 'react';

import { fetchAppealsDashboardData } from '@/redux/analyticsAppeals/analyticsAppealsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsAppealsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, error } = useAppSelector((state) => state.analyticsAppeals);

  useEffect(() => {
    if (!dashboardData && !loading && !error) {
      void dispatch(fetchAppealsDashboardData());
    }
  }, [dashboardData, dispatch, error, loading]);

  return children;
}
