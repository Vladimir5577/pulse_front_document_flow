'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { AnalyticsOverviewPeriodBar } from '@/features/Analytics/AnalyticsOverview/AnalyticsOverviewPeriodBar';
import {
  buildOverviewKpiMetric,
  resolveOverviewDeltaColor,
} from '@/features/Analytics/AnalyticsOverview/overviewUtils';
import { formatValueMillions } from '@/lib/utils';
import { setTransportOverviewPeriod } from '@/redux/analyticsTransport/analyticsTransportSlice';
import { fetchTransportOverview } from '@/redux/analyticsTransport/analyticsTransportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { TransportRootMetricKey } from '@/types/features/analyticsTransport';

import { TransportFullTable } from './TransportFullTable';

export default function AnalyticsTransport() {
  const dispatch = useAppDispatch();
  const { overviewData, overviewPeriod } = useAppSelector((state) => state.analyticsTransport);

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

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={(period) => dispatch(setTransportOverviewPeriod(period))}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href={'/analytics-transport/fuel-cost'} className="block">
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
        <Link href={'/analytics-transport/lubricants-cost'} className="block">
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
        <TransportFullTable />
      </div>
    </>
  );
}
