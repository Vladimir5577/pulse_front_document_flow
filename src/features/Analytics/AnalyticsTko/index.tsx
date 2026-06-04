'use client';

import { useEffect } from 'react';

import { fetchTkoWeekData, fetchDashboardData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

function formatCellValue(value: string): string {
  return value === '' ? '—' : value;
}

export default function AnalyticsTko() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    void dispatch(fetchDashboardData({ limit: 3, offset: 0 }));
  }, []);

  return <></>;
}
