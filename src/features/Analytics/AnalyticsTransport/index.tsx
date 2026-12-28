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
import { formatValueMillions } from '@/lib/utils';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { setTransportOverviewPeriod } from '@/redux/analyticsTransport/analyticsTransportSlice';
import {
  fetchTransportDashboardData,
  fetchTransportOverview,
} from '@/redux/analyticsTransport/analyticsTransportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { TransportRootMetricKey } from '@/types/features/analyticsTransport';

export default function AnalyticsTransport() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, overviewData } = useAppSelector(
    (state) => state.analyticsTransport,
  );
  const { period: overviewPeriod, setPeriod: handlePeriodChange } =
    useAnalyticsOverviewPeriod(setTransportOverviewPeriod);

  useEffect(() => {
    void dispatch(fetchTransportOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const fuel = buildOverviewKpiMetric(
    metricsByKey.get(TransportRootMetricKey.FuelCost),
    overviewPeriod,
    {
      formatValue: (v) => formatValueMillions(v),
      fallbackUnit: '₽',
    },
  );
  const lubricants = buildOverviewKpiMetric(
    metricsByKey.get(TransportRootMetricKey.LubricantsCost),
    overviewPeriod,
    {
      formatValue: (v) => formatValueMillions(v),
      fallbackUnit: '₽',
    },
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
        <Link href={`/analytics-transport/fuel-cost?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Расходы на топливо"
            value={fuel.kpiCurrent}
            unit="₽"
            delta={fuel.kpiChangePercent}
            deltaDir={fuel.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(fuel.kpiChangeDirection, 'positive-down')}
            deltaSuffix="к среднему"
            spark={fuel.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href={`/analytics-transport/lubricants-cost?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Расходы на ГСМ"
            value={lubricants.kpiCurrent}
            unit="₽"
            delta={lubricants.kpiChangePercent}
            deltaDir={lubricants.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(lubricants.kpiChangeDirection, 'positive-down')}
            deltaSuffix="к среднему"
            spark={lubricants.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AnalyticsFullTable
          title="Полные данные аналитики транспорта"
          dashboardData={dashboardData}
          loading={loading}
          onLoad={() => {
            void dispatch(
              fetchTransportDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }),
            );
          }}
        />
      </div>
    </>
  );
}
