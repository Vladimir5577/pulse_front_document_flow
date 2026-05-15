'use client';

import { type ReactNode, useEffect } from 'react';

import { fetchDashboardData } from '@/redux/analytics/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, error } = useAppSelector((state) => state.analytics);

  useEffect(() => {
    if (!dashboardData && !loading && !error) {
      void dispatch(fetchDashboardData());
    }
  }, [dashboardData, dispatch, error, loading]);

  return children;
}
