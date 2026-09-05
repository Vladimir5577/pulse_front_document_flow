'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useMemo } from 'react';

import { RouteRoleGuard } from '@/components/RouteRoleGuard';
import { resolveAnalyticsReportTypeFromPath } from '@/features/Analytics/AnalyticsHeader/HeaderPeriodsRange';
import { resetAnalyticsFilters } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch } from '@/redux/hooks';

/**
 * Общий каркас разделов аналитики.
 *
 * Сброс глобального фильтра периода живёт здесь, а не в шапке (FE-05): раздел
 * без `<AnalyticsHeader/>` иначе наследовал период соседнего отчёта.
 *
 * Ролевой гард стоит выше вложенных layout'ов (FE-15): те грузят данные из
 * `useEffect` безусловно, и без гарда сотрудник без роли получал и экран, и
 * запрос к API. Права берутся из NavItems — второго списка «маршрут → роли» нет.
 */
export default function AnalyticsGroupLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const reportType = useMemo(() => resolveAnalyticsReportTypeFromPath(pathname), [pathname]);

  useEffect(() => {
    dispatch(resetAnalyticsFilters());
  }, [dispatch, reportType]);

  return (
    <div className="analytics-layout flex min-h-full min-w-0 flex-1 flex-col">
      <RouteRoleGuard>{children}</RouteRoleGuard>
    </div>
  );
}
