'use client';

import HeaderDashboard from '@/features/HeaderDashboard';
import React from 'react';
import AnalyticsLeftovers from '@/features/AnalyticsFinance/AnalyticsLeftovers';
import { useAppSelector } from '@/redux/hooks';
import { Alert } from '@heroui/react';

export default function AnalyticsLeftoversPage() {
  const actualDate = useAppSelector((state) => state.analytics.visualDataKpi?.actualDate);

  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика" />
      <div className="p-2 md:p-6">
        <Alert className="mb-4">
          <Alert.Indicator />
          <Alert.Title>
            При клике на график «Остатки на счетах» обновятся данные по структуре за выбранный период
          </Alert.Title>
        </Alert>
        <AnalyticsLeftovers />
        {actualDate ? (
          <div className="text-xs text-muted">Актуальность данных: {actualDate}</div>
        ) : null}
      </div>
    </>
  );
}