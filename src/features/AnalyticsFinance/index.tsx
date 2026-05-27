'use client';

import { KpiCard } from '@/components/KpiCard';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
import { TableAnalytics } from '@/components/TableAnalytics';

export default function AnalyticsFinance() {
  const visualData = useAppSelector((state) => state.analytics.visualDataKpi);
  const kpi = visualData?.kpi;
  const actualDate = visualData?.actualDate;

  const dashboardData = useAppSelector((state) => state.analytics.dashboardData);
  const periodsCount = dashboardData?.weeks.length ?? 0;

  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href={'/analytics-finance/leftovers'} className="block">
          <KpiCard
            icon="coin"
            iconBg="var(--color-accent-soft)"
            iconColor="accent"
            title="Остаток на счетах"
            value={kpi?.cash.kpiCurrent ?? ''}
            unit="₽"
            delta={kpi?.cash.kpiChangePercent}
            deltaDir={kpi?.cash.kpiChangeDirection}
            deltaSuffix="к прошлой неделе"
            spark={kpi?.cash.kpiTrend ?? []}
            sparkColor="accent"
            status="Контроль"
            statusTone="warning"
            isHoverEffect={true}
          />
        </Link>
        <Link href={'/analytics-finance/debit'} className="block">
          <KpiCard
            icon="coin"
            iconBg="var(--color-accent-soft)"
            iconColor="accent"
            title="Дебиторка"
            value={kpi?.debit.kpiCurrent ?? ''}
            unit="₽"
            delta={kpi?.debit.kpiChangePercent}
            deltaDir={kpi?.debit.kpiChangeDirection}
            deltaSuffix="к прошлой неделе"
            spark={kpi?.debit.kpiTrend ?? []}
            sparkColor="accent"
            status="Норма"
            statusTone="success"
            isHoverEffect={true}
          />
        </Link>
        <Link href={'/analytics-finance/credit'} className="block">
          <KpiCard
            icon="coin"
            iconBg="var(--color-accent-soft)"
            iconColor="accent"
            title="Кредиторка"
            value={kpi?.credit.kpiCurrent ?? ''}
            unit="₽"
            delta={kpi?.credit.kpiChangePercent}
            deltaDir={kpi?.credit.kpiChangeDirection}
            deltaColor={kpi?.credit.kpiChangeDirection === 'up' ? 'danger' : 'success'}
            deltaSuffix="к прошлой неделе"
            spark={kpi?.credit.kpiTrend ?? []}
            sparkColor="accent"
            status="Норма"
            statusTone="success"
            isHoverEffect={true}
          />
        </Link>
      </div>

      <TableAnalytics
        title={`Полные данные финансовой аналитики за последние ${periodsCount} недель`}
        dashboardData={dashboardData}
      />

      {actualDate ? (
        <div className="text-xs mt-4 text-muted">Актуальность данных: {actualDate}</div>
      ) : null}
    </>
  );
}