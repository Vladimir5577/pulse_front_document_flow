'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import { KpiCard } from '@/components/Analytics/KpiCard';

import Link from 'next/link';

export default function AnalyticsPage() {
  return (
    <>
      <HeaderDashboard title="Аналитика" />
      <div className="p-2 md:p-7">
        <div className="mb-[var(--grid-gap)] grid grid-cols-1 gap-[var(--grid-gap)] md:grid-cols-4">
          <Link href={'/analytics/leftovers'}>
            <KpiCard
              icon="coin"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Остаток на счетах"
              value="284,6"
              unit="млн ₽"
              delta="+1,8%"
              deltaDir="up"
              deltaSuffix="рост"
              spark={[2, 3, 4, 4, 3, 6, 7]}
              sparkColor="var(--primary)"
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href={'/analytics/debit'}>
            <KpiCard
              icon="coin"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Дебиторка"
              value="142"
              unit="млн ₽"
              delta="+3.2% рост"
              deltaDir="up"
              deltaSuffix=""
              spark={[6, 5, 7, 4, 6, 5, 6]}
              sparkColor="var(--primary)"
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href={'/analytics/credit'}>
            <KpiCard
              icon="coin"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Кредиторка"
              value="284,6"
              unit="млн ₽"
              delta="−1,8%"
              deltaDir="down"
              deltaSuffix="падение"
              spark={[8, 7, 7, 6, 6, 5, 5]}
              sparkColor="var(--primary)"
              status="Риск"
              statusTone="danger"
            />
          </Link>
          <Link href={'/analytics/taxload'}>
            <KpiCard
              icon="coin"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Налоговая нагрузка"
              value="18,9"
              unit="%"
              delta="+0,6%"
              deltaDir="up"
              deltaSuffix="рост"
              spark={[15, 16, 16, 17, 18, 18, 19]}
              sparkColor="var(--primary)"
              status="Контроль"
              statusTone="warning"
            />
          </Link>
        </div>
      </div>
    </>
  );
}
