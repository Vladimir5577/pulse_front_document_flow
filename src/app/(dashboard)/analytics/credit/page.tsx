'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsCredit from '@/components/Analytics/AnalyticsCredit';
import { useAppSelector } from '@/redux/hooks';
import { Alert } from '@heroui/react';

export default function AnalyticsCreditPage() {
  const actualDate = useAppSelector((state) => state.analytics.visualData?.actualDate);

  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика" />
      <div className="max-w-[1500px] p-2 md:p-7">
        <Alert className="mb-4">
          <Alert.Indicator />
          <Alert.Title>
            При клике на график «Кредиторская задолженность» обновятся данные по структуре за выбранный период
          </Alert.Title>
        </Alert>
        <AnalyticsCredit />
        {actualDate ? (
          <div className="text-muted mt-4 text-xs">Актуальность данных: {actualDate}</div>
        ) : null}
      </div>
    </>
  );
}
