'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsDebit from '@/components/Analytics/AnalyticsDebit';
import AnalyticsCredit from '@/components/Analytics/AnalyticsCredit';
import AnalyticsLeftowers from '@/components/Analytics/AnalyticsLeftowers';
import { KpiCard } from '@/components/Analytics/KpiCard';

import { Dialog, DialogContent } from '@/ui-kit/dialog';
import Link from 'next/link';

export default function AnalyticsPage() {
  const [open1, setOpen1] = React.useState(false);
  const [open2, setOpen2] = React.useState(false);
  const [open3, setOpen3] = React.useState(false);

  return (
    <>
      <HeaderDashboard title="Аналитика кадров" />
      <div className="p-2 md:p-7">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-[var(--grid-gap)] mb-[var(--grid-gap)]">
          <Link href={'#'}>
            <KpiCard
              icon="users"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Всего Сотрудников"
              value="1800"
              unit="человек"
              delta="+97,78%"
              deltaDir="up"
              deltaSuffix="рост"
              spark={[2, 3, 4, 4, 3, 6, 7]}
              sparkColor="var(--primary)"
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href={'#'}>
            <KpiCard
              icon="users"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Принято Сотрудников"
              value="1760"
              unit="человек"
              delta="+3.2% рост"
              deltaDir="up"
              deltaSuffix=""
              spark={[6, 5, 7, 4, 6, 5, 6]}
              sparkColor="var(--primary)"
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href={'#'}>
            <KpiCard
              icon="users"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Уволено Сотрудников"
              value="40"
              unit="человек"
              delta="−2,22%"
              deltaDir="down"
              deltaSuffix="падение"
              spark={[8, 7, 7, 6, 6, 5, 5]}
              sparkColor="var(--primary)"
              status="Контроль"
              statusTone="warning"
            />
          </Link>
          <Link href={'#'}>
            <KpiCard
              icon="users"
              iconBg="var(--primary-soft)"
              iconColor="var(--primary)"
              title="Кадровая нагрузка"
              value="+40.91%"
              unit="человек"
              delta="+40.91%"
              deltaDir="up"
              deltaSuffix="рост"
              spark={[15, 16, 16, 17, 18, 18, 19]}
              sparkColor="var(--primary)"
              status="Норма"
              statusTone="success"
            />
          </Link>
        </div>
      </div>
    </>
  );
}
