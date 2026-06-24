'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { ButtonLink } from '@/components/ButtonLink';
import { TableAnalytics } from '@/components/TableAnalytics';
import { useAppSelector } from '@/redux/hooks';

export function ClientsDepartmentFullTable() {
  const { dashboardData } = useAppSelector((state) => state.analyticsClientsDepartment);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={() => setIsOpen((prev) => !prev)}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? 'Скрыть полные данные аналитики абонотдела' : 'Полные данные аналитики абонотдела'}
          {isOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
      </ButtonLink>
      {isOpen && <TableAnalytics dashboardData={dashboardData} />}
    </>
  );
}
