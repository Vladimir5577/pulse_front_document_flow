'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import { KpiCard } from '@/components/KpiCard';
import styles from './index.module.scss';

export default function Kanban() {
  return (
    <>
      <HeaderDashboard title="Аналитика"/>
      <div className="p-2 md:p-7">
        <div className={styles['grid-kpi-4']}>
          <KpiCard
            icon="trash" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="Вывезено ТКО" value="1 248" unit="т"
            delta="+6,4%" deltaDir="up"
            spark={[3, 4, 4, 5, 6, 7, 8]} sparkColor="var(--primary)"
            status="Норма" statusTone="success"
          />
          <KpiCard
            icon="truck" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="Рейсы за день" value="418"
            delta="+12" deltaDir="up" deltaSuffix="к плану"
            spark={[5, 6, 5, 7, 6, 7, 8]} sparkColor="var(--primary)"
            status="Норма" statusTone="success"
          />
          <KpiCard
            icon="chat" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="Обращения закрыты" value="142"
            delta="46 просрочено" deltaDir="down" deltaSuffix=""
            spark={[6, 5, 7, 4, 6, 5, 4]} sparkColor="var(--primary)"
            status="Риск" statusTone="danger"
          />
          <KpiCard
            icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
            title="Остаток на счетах" value="284,6" unit="млн ₽"
            delta="−1,8%" deltaDir="down" deltaSuffix="к мес."
            spark={[8, 7, 7, 6, 6, 5, 5]} sparkColor="var(--primary)"
            status="Норма" statusTone="success"
          />
        </div>
      </div>
    </>
  );
}
