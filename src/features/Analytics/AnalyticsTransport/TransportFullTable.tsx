'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { ButtonLink } from '@/components/ButtonLink';
import { TableAnalytics } from '@/components/TableAnalytics';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { fetchTransportDashboardData } from '@/redux/analyticsTransport/analyticsTransportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export function TransportFullTable() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading } = useAppSelector((state) => state.analyticsTransport);
  const [isOpen, setIsOpen] = useState(false);
  const [loadedForTable, setLoadedForTable] = useState(false);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !loadedForTable) {
      setLoadedForTable(true);
      void dispatch(fetchTransportDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }));
    }
  };

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={handleToggle}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? 'Скрыть полные данные аналитики транспорта' : 'Полные данные аналитики транспорта'}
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
