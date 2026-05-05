'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsDebit from '@/components/Analytics/AnalyticsDebit';
import AnalyticsCredit from '@/components/Analytics/AnalyticsCredit';
import AnalyticsLeftowers from '@/components/Analytics/AnalyticsLeftowers';
import { KpiCard } from '@/components/Analytics/KpiCard';

export default function AnalyticsPage2() {

  return (
    <>
      <HeaderDashboard title="Аналитика"/>
      <div className="p-2 md:p-7 max-w-[1300px]">
        <div className="grid grid-cols-3 gap-[var(--grid-gap)] mb-[var(--grid-gap)]">
          <KpiCard
            icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="На счетах" value="284,6" unit="млн ₽"
            delta="+1,8%" deltaDir="up" deltaSuffix="рост"
            spark={[2, 3, 4, 4, 3, 6, 7]} sparkColor="var(--primary)"
            status="Норма" statusTone="success"
          />
          <KpiCard
            icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="Дебиторка" value="142" unit="млн ₽"
            delta="+3.2% рост" deltaDir="up" deltaSuffix=""
            spark={[6, 5, 7, 4, 6, 5, 6]} sparkColor="var(--primary)"
            status="Норма" statusTone="success"
          />
          <KpiCard
            icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="Кредиторка" value="284,6" unit="млн ₽"
            delta="−1,8%" deltaDir="down" deltaSuffix="падение"
            spark={[8, 7, 7, 6, 6, 5, 5]} sparkColor="var(--primary)"
            status="Риск" statusTone="danger"
          />
        </div>
        <AnalyticsDebit />
        <AnalyticsCredit />
        <AnalyticsLeftowers />
      </div>
    </>
  );
}
