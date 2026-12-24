'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { AnalyticsOverviewPeriodBar } from '@/features/Analytics/AnalyticsOverview/AnalyticsOverviewPeriodBar';
import {
  buildOverviewKpiMetric,
  resolveOverviewDeltaColor,
} from '@/features/Analytics/AnalyticsOverview/overviewUtils';
import { setEmployeesOverviewPeriod } from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import { fetchEmployeesOverview } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { HrRootMetricKey } from '@/types/features/analyticsEmployees';

import { EmployeesFullTable } from './EmployeesFullTable';

export default function AnalyticsPage() {
  const dispatch = useAppDispatch();
  const { overviewData, overviewPeriod } = useAppSelector((state) => state.analyticsEmployees);

  useEffect(() => {
    void dispatch(fetchEmployeesOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const headcount = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.StaffActualTotal),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'чел.' },
  );
  const hired = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.HiredTotal),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'чел.' },
  );
  const fired = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.FiredTotal),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'чел.' },
  );
  const staffingLevel = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.StaffingLevelTotal),
    overviewPeriod,
    { formatValue: (v) => v.toFixed(1), fallbackUnit: '%', deltaMode: 'percentagePoints' },
  );

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={(period) => dispatch(setEmployeesOverviewPeriod(period))}
      />

      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href="/analytics-employees/staff-actual" className="block">
          <KpiCard
            title="Всего Сотрудников"
            value={headcount.kpiCurrent}
            unit="человек"
            delta={headcount.kpiChangePercent}
            deltaDir={headcount.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(headcount.kpiChangeDirection, 'positive-up')}
            deltaSuffix="к среднему"
            spark={headcount.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href="/analytics-employees/staff-hired" className="block">
          <KpiCard
            title="Принято Сотрудников"
            value={hired.kpiCurrent}
            unit="человек"
            delta={hired.kpiChangePercent}
            deltaDir={hired.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(hired.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={hired.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href="/analytics-employees/staff-fired" className="block">
          <KpiCard
            title="Уволено Сотрудников"
            value={fired.kpiCurrent}
            unit="человек"
            delta={fired.kpiChangePercent}
            deltaDir={fired.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(fired.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={fired.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href="/analytics-employees/staffing-level" className="block">
          <KpiCard
            title="Кадровая нагрузка"
            value={staffingLevel.kpiCurrent}
            unit="%"
            delta={staffingLevel.kpiChangePercent}
            deltaDir={staffingLevel.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(staffingLevel.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={staffingLevel.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <div>
          <Link
            className="mt-2 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
            href="/analytics-employees/employees-turnover"
          >
            Текучесть кадров
          </Link>
        </div>
        <EmployeesFullTable />
      </div>
    </>
  );
}
