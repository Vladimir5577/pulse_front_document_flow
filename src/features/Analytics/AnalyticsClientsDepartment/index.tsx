'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { AnalyticsFullTable } from '@/features/Analytics/components/AnalyticsFullTable';
import { AnalyticsOverviewPeriodBar } from '@/features/Analytics/components/AnalyticsOverviewPeriodBar';
import { useAnalyticsOverviewPeriod } from '@/features/Analytics/hooks/useAnalyticsOverviewPeriod';
import {
  buildOverviewKpiMetric,
  resolveOverviewDeltaColor,
  resolveOverviewPeriodWeeks,
} from '@/features/Analytics/utils/overviewUtils';
import { setClientsDepartmentOverviewPeriod } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import {
  fetchClientsDepartmentDashboardData,
  fetchClientsDepartmentOverview,
} from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentThunk';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ClientsDepartmentRootMetricKey } from '@/types/features/analyticsClientsDepartment';

export default function AnalyticsClientsDepartment() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, overviewData } = useAppSelector(
    (state) => state.analyticsClientsDepartment,
  );
  const { period: overviewPeriod, setPeriod: handlePeriodChange } =
    useAnalyticsOverviewPeriod(setClientsDepartmentOverviewPeriod);

  useEffect(() => {
    void dispatch(fetchClientsDepartmentOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const applyCount = buildOverviewKpiMetric(
    metricsByKey.get(ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'шт.' },
  );

  const chartLimit = resolveOverviewPeriodWeeks(overviewPeriod, overviewData);

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={handlePeriodChange}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link
          href={`/analytics-clients-department/contract-applications?limit=${chartLimit}`}
          className="block"
        >
          <KpiCard
            title="Заявки на договор"
            value={applyCount.kpiCurrent}
            unit={applyCount.unit}
            delta={applyCount.kpiChangePercent}
            deltaDir={applyCount.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(applyCount.kpiChangeDirection, 'positive-up')}
            deltaSuffix="к среднему"
            spark={applyCount.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AnalyticsFullTable
          title="Полные данные аналитики абонотдела"
          dashboardData={dashboardData}
          loading={loading}
          onLoad={() => {
            void dispatch(
              fetchClientsDepartmentDashboardData({
                limit: DEFAULT_ANALYTICS_PERIOD_WEEKS,
                offset: 0,
              }),
            );
          }}
        />
      </div>
    </>
  );
}
