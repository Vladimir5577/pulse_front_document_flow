'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { ButtonLink } from '@/components/ButtonLink';
import { TableAnalytics } from '@/components/TableAnalytics';
import { fetchEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export function EmployeesFullTable() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading } = useAppSelector((state) => state.analyticsEmployees);
  const [isOpen, setIsOpen] = useState(false);
  const [loadedForTable, setLoadedForTable] = useState(false);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !loadedForTable) {
      setLoadedForTable(true);
      void dispatch(fetchEmployeesDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }));
    }
  };

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={handleToggle}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? 'Скрыть полные данные аналитики кадров' : 'Полные данные аналитики кадров'}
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
