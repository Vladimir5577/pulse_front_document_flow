'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { AnalyticsOverviewPeriodBar } from '@/features/Analytics/AnalyticsOverview/AnalyticsOverviewPeriodBar';
import {
  buildOverviewKpiMetric,
  resolveOverviewDeltaColor,
} from '@/features/Analytics/AnalyticsOverview/overviewUtils';
import { setAppealsOverviewPeriod } from '@/redux/analyticsAppeals/analyticsAppealsSlice';
import { fetchAppealsOverview } from '@/redux/analyticsAppeals/analyticsAppealsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

import { AppealsFullTable } from './AppealsFullTable';

const APPEALS_KPI_CARDS = [
  {
    href: '/analytics-appeals/appeals',
    title: 'Обращения',
    metricKey: CitizenAppealsRootMetricKey.AppealsTotal,
  },
  {
    href: '/analytics-appeals/voicemail',
    title: 'Голосовые',
    metricKey: CitizenAppealsRootMetricKey.VoicemailTotal,
  },
  {
    href: '/analytics-appeals/voicemail-unprocessed',
    title: 'Необработанные голосовые',
    metricKey: CitizenAppealsRootMetricKey.VoicemailUnprocessedTotal,
  },
  {
    href: '/analytics-appeals/calls',
    title: 'Всего звонков',
    metricKey: CitizenAppealsRootMetricKey.CallsTotal,
  },
  {
    href: '/analytics-appeals/calls-unanswered',
    title: 'Неотвечено звонков',
    metricKey: CitizenAppealsRootMetricKey.CallsUnansweredTotal,
  },
] as const;

export default function AnalyticsPage() {
  const dispatch = useAppDispatch();
  const { overviewData, overviewPeriod } = useAppSelector((state) => state.analyticsAppeals);

  useEffect(() => {
    void dispatch(fetchAppealsOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={(period) => dispatch(setAppealsOverviewPeriod(period))}
      />

      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {APPEALS_KPI_CARDS.map(({ href, title, metricKey }) => {
          const kpi = buildOverviewKpiMetric(metricsByKey.get(metricKey), overviewPeriod, {
            formatValue: (v) => String(v),
          });

          return (
            <Link key={href} href={href} className="block">
              <KpiCard
                title={title}
                value={kpi.kpiCurrent}
                unit={kpi.unit}
                delta={kpi.kpiChangePercent}
                deltaDir={kpi.kpiChangeDirection}
                deltaColor={resolveOverviewDeltaColor(kpi.kpiChangeDirection, 'positive-down')}
                deltaSuffix="к среднему"
                spark={kpi.kpiTrend}
                sparkColor="accent"
                isHoverEffect
              />
            </Link>
          );
        })}
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AppealsFullTable />
      </div>
    </>
  );
}
