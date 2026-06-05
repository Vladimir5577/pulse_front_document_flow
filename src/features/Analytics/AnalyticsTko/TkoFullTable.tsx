'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { ButtonLink } from '@/components/ButtonLink';
import { TableAnalytics } from '@/components/TableAnalytics';
import { useAppSelector } from '@/redux/hooks';
import { FinanceReportsApiResponse } from '@/types/features/analytics';

export function TkoFullTable() {
  const { dashboardData } = useAppSelector((state) => state.analyticsTko);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={() => setIsOpen((prev) => !prev)}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? 'Скрыть полные данные аналитики ТКО' : 'Полные данные аналитики ТКО'}
          {isOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
      </ButtonLink>
      {isOpen && <TableAnalytics
        onValueClick={(valueProps) => {
          alert(`${valueProps.value} ${valueProps.metricKey} ${valueProps.unit} ${valueProps.periodStartDate} ${valueProps.periodEndDate}`);
        }}
        dashboardData={dashboardData as FinanceReportsApiResponse}
      />}
    </>
  );
}
