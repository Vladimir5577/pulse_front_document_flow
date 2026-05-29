'use client';

import AnalyticsHeader from '@/features/AnalyticsHeader';
import React from 'react';
import AnalyticsDebit from '@/features/AnalyticsFinance/AnalyticsDebit';
import { useAppSelector } from '@/redux/hooks';
import { Alert } from '@heroui/react';

export default function AnalyticsDebitPage() {
  const actualDate = useAppSelector((state) => state.analytics.visualDataKpi?.actualDate);
  return (
    <>
      <AnalyticsHeader backLinkTitle="Аналитика" />
      <div className="p-2 md:p-6">
        <Alert className="mb-4">
          <Alert.Indicator />
          <Alert.Title>
            При клике на график «Дебиторская задолженность» обновятся данные по структуре за выбранный период
          </Alert.Title>
        </Alert>
        <AnalyticsDebit />
        {actualDate ? (
          <div className="text-xs text-muted">Актуальность данных: {actualDate}</div>
        ) : null}
      </div>
    </>
  );
}