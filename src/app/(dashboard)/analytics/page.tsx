'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsDebit from '@/components/Analytics/AnalyticsDebit';
import AnalyticsCredit from '@/components/Analytics/AnalyticsCredit';
import AnalyticsLeftowers from '@/components/Analytics/AnalyticsLeftowers';
import { KpiCard } from '@/components/Analytics/KpiCard';

import {
  Dialog,
  DialogContent
} from '@/ui-kit/dialog';
import Link from 'next/link';

export default function AnalyticsPage() {

  const [open1, setOpen1] = React.useState(false);
  const [open2, setOpen2] = React.useState(false);
  const [open3, setOpen3] = React.useState(false);

  return (
    <>
      <HeaderDashboard title="Аналитика"/>
      <div className="p-2 md:p-7">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--grid-gap)] mb-[var(--grid-gap)]">
          <Link href={'/analytics/leftovers'}>
            <KpiCard
              icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
              title="Остаток на счетах" value="284,6" unit="млн ₽"
              delta="+1,8%" deltaDir="up" deltaSuffix="рост"
              spark={[2, 3, 4, 4, 3, 6, 7]} sparkColor="var(--primary)"
              status="Норма" statusTone="success"
            />
          </Link>
          <Link href={'/analytics/debit'}>
            <KpiCard
              icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
              title="Дебиторка" value="142" unit="млн ₽"
              delta="+3.2% рост" deltaDir="up" deltaSuffix=""
              spark={[6, 5, 7, 4, 6, 5, 6]} sparkColor="var(--primary)"
              status="Норма" statusTone="success"
            />
          </Link>
          <Link href={'/analytics/credit'}>
            <KpiCard
              icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
              title="Кредиторка" value="284,6" unit="млн ₽"
              delta="−1,8%" deltaDir="down" deltaSuffix="падение"
              spark={[8, 7, 7, 6, 6, 5, 5]} sparkColor="var(--primary)"
              status="Риск" statusTone="danger"
            />
          </Link>

          <Dialog open={open1} onOpenChange={setOpen1}>
            <div onClick={() => setOpen1(true)} className="cursor-pointer">
              <KpiCard
                icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
                title="На счетах" value="284,6" unit="млн ₽"
                delta="+1,8%" deltaDir="up" deltaSuffix="рост"
                spark={[2, 3, 4, 4, 3, 6, 7]} sparkColor="var(--primary)"
                status="Норма" statusTone="success"
              />
            </div>
            <DialogContent className="!max-w-none w-[1500px] pt-15">
              <AnalyticsLeftowers />
            </DialogContent>
          </Dialog>

          <Dialog open={open2} onOpenChange={setOpen2}>
            <div onClick={() => setOpen2(true)} className="cursor-pointer">
              <KpiCard
                icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
                title="Дебиторка" value="142" unit="млн ₽"
                delta="+3.2% рост" deltaDir="up" deltaSuffix=""
                spark={[6, 5, 7, 4, 6, 5, 6]} sparkColor="var(--primary)"
                status="Норма" statusTone="success"
              />
            </div>
            <DialogContent className="!max-w-none w-[1500px] pt-15">
              <AnalyticsDebit />
            </DialogContent>
          </Dialog>

          <Dialog open={open3} onOpenChange={setOpen3}>
            <div onClick={() => setOpen3(true)} className="cursor-pointer">
              <KpiCard
                icon="coin" iconBg="var(--primary-soft)" iconColor="var(--primary)"
                title="Кредиторка" value="284,6" unit="млн ₽"
                delta="−1,8%" deltaDir="down" deltaSuffix="падение"
                spark={[8, 7, 7, 6, 6, 5, 5]} sparkColor="var(--primary)"
                status="Риск" statusTone="danger"
              />
            </div>
            <DialogContent className="!max-w-none w-[1500px] pt-15">
              <AnalyticsCredit />
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </>
  );
}
