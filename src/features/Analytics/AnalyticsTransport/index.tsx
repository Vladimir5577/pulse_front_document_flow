'use client';

import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { formatValueMillions } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import {
  TransportRootMetricKey,
  type AnalyticsTransportMetricNode,
} from '@/types/features/analyticsTransport';

import { TransportFullTable } from './TransportFullTable';

function sparkSafe(values: number[] | undefined): number[] | undefined {
  if (!values?.length) {
    return;
  }
  if (values.length < 2) {
    return [0, values[0]];
  }
  return values;
}

function rootMetricValue(
  reports: AnalyticsTransportMetricNode[],
  metricKey: string,
): number | null {
  return reports.find((node) => node.metric_key === metricKey)?.valueNumber ?? null;
}

function extractRootMetricTrend(
  weeks: { reports: AnalyticsTransportMetricNode[] }[],
  metricKey: string,
): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
}

const kpiIcon = {
  icon: 'truck' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

export default function AnalyticsTransport() {
  const { dashboardData } = useAppSelector((state) => state.analyticsTransport);

  const weeks = dashboardData?.weeks ?? [];
  const fuelSeries = extractRootMetricTrend(weeks, TransportRootMetricKey.FuelCost);
  const lubricantsSeries = extractRootMetricTrend(weeks, TransportRootMetricKey.LubricantsCost);
  const currentFuel = fuelSeries.length ? fuelSeries[fuelSeries.length - 1]! : null;
  const currentLubricants = lubricantsSeries.length ? lubricantsSeries[lubricantsSeries.length - 1]! : null;

  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href={'/analytics-transport/fuel-cost'} className="block">
          <KpiCard
            {...kpiIcon}
            title="Расходы на топливо"
            value={currentFuel !== null ? formatValueMillions(currentFuel) : ''}
            unit="₽"
            spark={sparkSafe(fuelSeries)}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href={'/analytics-transport/lubricants-cost'} className="block">
          <KpiCard
            {...kpiIcon}
            title="Расходы на ГСМ"
            value={currentLubricants !== null ? formatValueMillions(currentLubricants) : ''}
            unit="₽"
            spark={sparkSafe(lubricantsSeries)}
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
