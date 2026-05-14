'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import { KpiCard } from '@/components/AnalyticsEmployees/KpiCard';
import Link from 'next/link';

export default function AnalyticsPage() {
  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-7">
        <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 xl:grid-cols-4">
          <Link href="#" className="block">
            <KpiCard
              title="Всего Сотрудников"
              value="1838"
              unit="человек"
              delta={(9/1838 * 100).toFixed(2) + '%'}
              deltaDir="up"
              deltaSuffix="рост"
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href="#" className="block">
            <KpiCard
              title="Принято Сотрудников"
              value="19"
              unit="человек"
              deltaDir="up"
              deltaSuffix=""
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href="#" className="block">
            <KpiCard
              title="Уволено Сотрудников"
              value="10"
              unit="человек"
              deltaDir="down"
              deltaSuffix="падение"
              status="Норма"
              statusTone="success"
            />
          </Link>
          <Link href="#" className="block">
            <KpiCard
              title="Кадровая нагрузка"
              value="41"
              unit="%"
              deltaDir="up"
              deltaSuffix="рост"
              status="Норма"
              statusTone="success"
            />
          </Link>
        </div>
        <div className="text-muted mt-4 text-xs">Актуальность данных: 10.05.2026</div>
      </div>
    </>
  );
}
