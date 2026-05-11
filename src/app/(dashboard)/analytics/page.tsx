'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import { KpiCard } from '@/components/Analytics/KpiCard';
import { useAppSelector } from '@/redux/hooks';

import Link from 'next/link';

export default function AnalyticsPage() {
  const visualData = useAppSelector((state) => state.analytics.visualData);
  const receivable = visualData?.receivable;
  const actualDate = visualData?.actualDate;

  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-7">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {/*<Link href={'/analytics/leftovers'} className="block">*/}
          {/*  <KpiCard*/}
          {/*    icon="coin"*/}
          {/*    iconBg="var(--primary-soft)"*/}
          {/*    iconColor="var(--primary)"*/}
          {/*    title="Остаток на счетах"*/}
          {/*    value="284,6"*/}
          {/*    unit="млн ₽"*/}
          {/*    delta="+1,8%"*/}
          {/*    deltaDir="up"*/}
          {/*    deltaSuffix="рост"*/}
          {/*    spark={[2, 3, 4, 4, 3, 6, 7]}*/}
          {/*    sparkColor="var(--primary)"*/}
          {/*    status="Норма"*/}
          {/*    statusTone="success"*/}
          {/*  />*/}
          {/*</Link>*/}
          <Link href={'/analytics/debit'} className="block">
            <KpiCard
              icon="coin"
              iconBg="var(--color-accent-soft)"
              iconColor="var(--color-accent)"
              title="Дебиторка"
              value={receivable?.current ?? ''}
              unit="млн ₽"
              delta={receivable?.changePercent}
              deltaDir={receivable?.changeDirection}
              deltaSuffix=""
              spark={receivable?.trend ?? []}
              sparkColor="var(--color-accent)"
              status="Норма"
              statusTone="success"
            />
          </Link>
          {/*<Link href={'/analytics/credit'} className="block">*/}
          {/*  <KpiCard*/}
          {/*    icon="coin"*/}
          {/*    iconBg="var(--primary-soft)"*/}
          {/*    iconColor="var(--primary)"*/}
          {/*    title="Кредиторка"*/}
          {/*    value="284,6"*/}
          {/*    unit="млн ₽"*/}
          {/*    delta="−1,8%"*/}
          {/*    deltaDir="down"*/}
          {/*    deltaSuffix="падение"*/}
          {/*    spark={[8, 7, 7, 6, 6, 5, 5]}*/}
          {/*    sparkColor="var(--primary)"*/}
          {/*    status="Риск"*/}
          {/*    statusTone="danger"*/}
          {/*  />*/}
          {/*</Link>*/}
          {/*<Link href={'/analytics/taxload'} className="block">*/}
          {/*  <KpiCard*/}
          {/*    icon="coin"*/}
          {/*    iconBg="var(--primary-soft)"*/}
          {/*    iconColor="var(--primary)"*/}
          {/*    title="Налоговая нагрузка"*/}
          {/*    value="18,9"*/}
          {/*    unit="%"*/}
          {/*    delta="+0,6%"*/}
          {/*    deltaDir="up"*/}
          {/*    deltaSuffix="рост"*/}
          {/*    spark={[15, 16, 16, 17, 18, 18, 19]}*/}
          {/*    sparkColor="var(--primary)"*/}
          {/*    status="Контроль"*/}
          {/*    statusTone="warning"*/}
          {/*  />*/}
          {/*</Link>*/}
        </div>

        {actualDate ? (
          <div className="text-xs text-muted">Актуальность данных: {actualDate}</div>
        ) : null}
      </div>
    </>
  );
}
