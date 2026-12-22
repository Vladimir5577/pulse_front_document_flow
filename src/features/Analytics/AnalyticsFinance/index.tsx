'use client';

import { KpiCard } from '@/components/KpiCard';
import { useAppSelector } from '@/redux/hooks';
import Link from 'next/link';
import { FinanceFullTable } from './FinanceFullTable';

export default function AnalyticsFinance() {
  const visualData = useAppSelector((state) => state.analytics.visualDataKpi);
  const kpi = visualData?.kpi;

  return (
    <>
      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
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
        <Link href={'/analytics-finance/salary'} className="block">
          <KpiCard
            icon="coin"
            iconBg="var(--color-accent-soft)"
            iconColor="accent"
            title="Начисленная Зарплата"
            value={kpi?.salary.kpiCurrent ?? ''}
            unit="₽"
            spark={kpi?.salary.kpiTrend ?? []}
            sparkColor="accent"
            status="Норма"
            statusTone="success"
            isHoverEffect={true}
          />
        </Link>
        <Link href={'/analytics-finance/taxes'} className="block">
          <KpiCard
            icon="coin"
            iconBg="var(--color-accent-soft)"
            iconColor="accent"
            title="Начисленные налоги"
            value={kpi?.taxes.kpiCurrent ?? ''}
            unit="₽"
            spark={kpi?.taxes.kpiTrend ?? []}
            sparkColor="accent"
            status="Норма"
            statusTone="success"
            isHoverEffect={true}
          />
        </Link>
      </div>

      <div className="flex flex-col gap-4 pt-5 pb-10">
        <FinanceFullTable/>
      </div>
    </>
  );
}
