'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import { KpiCard } from '@/components/Analytics/KpiCard';

import Link from 'next/link';

export default function AnalyticsPage() {
  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-7">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-4 md:gap-5">
          <Link href="#" className="block">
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
          <Link href="#" className="block">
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
          <Link href="#" className="block">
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
          <Link href="#" className="block">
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
