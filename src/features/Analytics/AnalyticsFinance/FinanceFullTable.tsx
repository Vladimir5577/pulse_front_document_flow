'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { ButtonLink } from '@/components/ButtonLink';
import { TableAnalytics } from '@/components/TableAnalytics';
import { fetchDashboardData } from '@/redux/analyticsFinance/analyticsThunk';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export function FinanceFullTable() {
  const dispatch = useAppDispatch();
  const dashboardData = useAppSelector((state) => state.analytics.dashboardData);
  const loading = useAppSelector((state) => state.analytics.loading);
  const [isOpen, setIsOpen] = useState(false);
  const [loadedForTable, setLoadedForTable] = useState(false);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !loadedForTable) {
      setLoadedForTable(true);
      void dispatch(fetchDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }));
    }
  };

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={handleToggle}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? 'Скрыть полные данные финансовой аналитики' : 'Полные данные финансовой аналитики'}
          {isOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
      </ButtonLink>
      {isOpen ? (
        loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted">
            <Spinner size="sm" />
            <span>Загрузка данных…</span>
          </div>
        ) : (
          <TableAnalytics dashboardData={dashboardData} />
        )
      ) : null}
    </>
  );
}
