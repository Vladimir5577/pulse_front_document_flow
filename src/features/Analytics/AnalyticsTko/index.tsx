'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@heroui/react';
import { KpiCard } from '@/components/KpiCard';
import { TkoFullTable } from './TkoFullTable';
import { TkoWeekModal } from './TkoWeekModal';
import { getTkoKpiHref } from './utils/parseTkoMetricKey';
import type { MetricValueClickProps } from '@/components/TableAnalytics/MetricValue';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setShowAllKpi } from '@/redux/analyticsTko/analyticsTkoSlice';
import {
  TKO_KPI_DEFINITIONS,
  TkoRootMetricKey,
  type AnalyticsTkoReportNode,
  type AnalyticsTkoSummaryWeek,
} from '@/types/features/analyticsTko';

function periodOverPeriodDeltaPct(series: number[]): { pct: string; dir: 'up' | 'down' | 'flat' } | null {
  if (series.length < 2) {
    return null;
  }
  const prev = series[series.length - 2]!;
  const last = series[series.length - 1]!;
  if (prev === 0) {
    if (last === 0) {
      return null;
    }
    return { pct: '—', dir: last > 0 ? 'up' : 'flat' };
  }
  const raw = ((last - prev) / prev) * 100;
  const dir = raw > 0 ? 'up' : raw < 0 ? 'down' : 'flat';
  return { pct: `${raw.toFixed(2)}%`, dir };
}

function sparkSafe(values: number[] | undefined): number[] | undefined {
  if (!values?.length) {
    return;
  }
  if (values.length < 2) {
    return [0, values[0]];
  }
  return values;
}

function rootMetricValue(reports: AnalyticsTkoReportNode[], metricKey: string): number | null {
  return reports.find((node) => node.metric_key === metricKey)?.valueNumber ?? null;
}

function rootMetricUnit(reports: AnalyticsTkoReportNode[], metricKey: string): string {
  return reports.find((node) => node.metric_key === metricKey)?.unit ?? '';
}

function extractRootMetricTrend(weeks: AnalyticsTkoSummaryWeek[], metricKey: string): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
}

function formatKpiValue(value: number | null): string | number {
  if (value == null) {
    return '';
  }
  return Number.isInteger(value) ? value : value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

const kpiIcon = {
  icon: 'trash' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

const primaryTkoKpiKeys = new Set<string>([
  TkoRootMetricKey.TerminalVolume,
  TkoRootMetricKey.MachineryWork,
  TkoRootMetricKey.FireCondition,
]);

function buildKpiCard(kpi: (typeof TKO_KPI_DEFINITIONS)[number], weeks: AnalyticsTkoSummaryWeek[], lastWeek: AnalyticsTkoSummaryWeek | undefined) {
  const trend = extractRootMetricTrend(weeks, kpi.metricKey);
  const lastValue = lastWeek ? rootMetricValue(lastWeek.reports, kpi.metricKey) : null;
  const unit = lastWeek ? rootMetricUnit(lastWeek.reports, kpi.metricKey) : '';
  const delta = trend.length ? periodOverPeriodDeltaPct(trend) : null;

  return (
    <KpiCard
      {...kpiIcon}
      title={kpi.title}
      value={formatKpiValue(lastValue)}
      unit={unit}
      delta={delta?.pct}
      deltaDir={delta?.dir}
      deltaSuffix="к прошлой неделе"
      spark={sparkSafe(trend)}
      sparkColor="accent"
      isHoverEffect
      dataNotActual={kpi.dataNotActual}
    />
  );
}

export default function AnalyticsTko() {
  const dispatch = useAppDispatch();
  const { dashboardData, showAllKpi } = useAppSelector((state) => state.analyticsTko);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState<MetricValueClickProps | null>(null);
  const modalOpenedAtRef = useRef(0);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];
  const primaryKpis = TKO_KPI_DEFINITIONS.filter((kpi) => primaryTkoKpiKeys.has(kpi.metricKey));
  const secondaryKpis = TKO_KPI_DEFINITIONS.filter((kpi) => !primaryTkoKpiKeys.has(kpi.metricKey));

  const handleValueClick = useCallback((valueProps: MetricValueClickProps) => {
    setSelectedValue(valueProps);
    modalOpenedAtRef.current = Date.now();
    window.setTimeout(() => setIsModalOpen(true), 0);
  }, []);

  const handleModalOpenChange = (open: boolean) => {
    if (!open && Date.now() - modalOpenedAtRef.current < 150) {
      return;
    }
    setIsModalOpen(open);
    if (!open) {
      setSelectedValue(null);
    }
  };

  return (
    <>
      <section className="mb-4 space-y-4 md:mb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Ключевые показатели ТКО</h2>
          </div>
          <Button
            className="w-fit self-end"
            size="sm"
            variant="outline"
            onPress={() => dispatch(setShowAllKpi(!showAllKpi))}
          >
            {showAllKpi ? 'Скрыть доп. показатели' : `Все показатели (+${secondaryKpis.length})`}
          </Button>
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4 md:gap-5">
          {(showAllKpi ? [...primaryKpis, ...secondaryKpis] : primaryKpis).map((kpi) => (
            <Link key={kpi.metricKey} href={getTkoKpiHref(kpi.metricKey)} className="block h-full">
              {buildKpiCard(kpi, weeks, lastWeek)}
            </Link>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-4 pt-5 pb-10">
        <div>
          <Link
            className="mt-2 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
            href="/analytics-tko/week-details"
          >
            Детализация недель по полигонам и видам отходов
          </Link>
        </div>
        <div>
          <Link
            className="mt-2 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
            href="/analytics-tko/polygons-details"
          >
            Детализация показателя «Удельный вес» по полигонам и дням
          </Link>
        </div>
        <TkoFullTable onValueClick={handleValueClick}/>
      </div>
      {isModalOpen && selectedValue && (
        <TkoWeekModal
          isOpen
          onOpenChange={handleModalOpenChange}
          valueProps={selectedValue}
        />
      )}
    </>
  );
}
