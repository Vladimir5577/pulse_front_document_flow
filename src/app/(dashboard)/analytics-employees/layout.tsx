'use client';

import { type ReactNode, useEffect } from 'react';

import { fetchEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsEmployeesLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, error } = useAppSelector((state) => state.analyticsEmployees);

  useEffect(() => {
    if (!dashboardData && !loading && !error) {
      void dispatch(fetchEmployeesDashboardData());
    }
  }, [dashboardData, dispatch, error, loading]);

  return children;
}
