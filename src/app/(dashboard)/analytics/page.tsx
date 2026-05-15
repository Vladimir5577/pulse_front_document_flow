'use client';

import HeaderDashboard from '@/featurers/HeaderDashboard';
import React from 'react';
import { KpiCard } from '@/components/KpiCard';
import { useAppSelector } from '@/redux/hooks';

import Link from 'next/link';

export default function AnalyticsPage() {
  const visualData = useAppSelector((state) => state.analytics.visualData);
  const balances = visualData?.balances;
  const receivable = visualData?.receivable;
  const payable = visualData?.payable;
  const actualDate = visualData?.actualDate;

  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-6">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          <Link href={'/analytics/leftovers'} className="block">
            <KpiCard
              icon="coin"
              iconBg="var(--color-accent-soft)"
              iconColor="var(--color-accent)"
              title="Остаток на счетах"
              value={balances?.kpiCurrent ?? ''}
              unit="₽"
              delta={balances?.kpiChangePercent}
              deltaDir={balances?.kpiChangeDirection}
              deltaSuffix="к прошлой неделе"
              spark={balances?.kpiTrend ?? []}
              sparkColor="var(--color-accent)"
              status="Контроль"
              statusTone="warning"
              isHoverEffect={true}
            />
          </Link>
          <Link href={'/analytics/debit'} className="block">
            <KpiCard
              icon="coin"
              iconBg="var(--color-accent-soft)"
              iconColor="var(--color-accent)"
              title="Дебиторка"
              value={receivable?.kpiCurrent ?? ''}
              unit="₽"
              delta={receivable?.kpiChangePercent}
              deltaDir={receivable?.kpiChangeDirection}
              deltaSuffix="к прошлой неделе"
              spark={receivable?.kpiTrend ?? []}
              sparkColor="var(--color-accent)"
              status="Норма"
              statusTone="success"
              isHoverEffect={true}
            />
          </Link>
          <Link href={'/analytics/credit'} className="block">
            <KpiCard
              icon="coin"
              iconBg="var(--color-accent-soft)"
              iconColor="var(--color-accent)"
              title="Кредиторка"
              value={payable?.kpiCurrent ?? ''}
              unit="₽"
              delta={payable?.kpiChangePercent}
              deltaDir={payable?.kpiChangeDirection}
              deltaSuffix="к прошлой неделе"
              spark={payable?.kpiTrend}
              sparkColor="var(--color-accent)"
              status="Норма"
              statusTone="success"
              isHoverEffect={true}
            />
          </Link>
          <Link href={'/analytics/taxload'} className="block pointer-events-none opacity-45">
            <KpiCard
              icon="coin"
              iconBg="var(--color-accent-soft)"
              iconColor="var(--color-accent)"
              title="Налоговая нагрузка"
              value="1,9"
              unit="%"
              delta="+0,6%"
              deltaDir="up"
              deltaSuffix="к прошлой неделе"
              spark={[15, 16, 16, 17, 18, 18, 19]}
              sparkColor="var(--primary)"
              status="Контроль"
              statusTone="warning"
            />
          </Link>
        </div>

        {actualDate ? (
          <div className="text-xs text-muted">Актуальность данных: {actualDate}</div>
        ) : null}
      </div>
    </>
  );
}
