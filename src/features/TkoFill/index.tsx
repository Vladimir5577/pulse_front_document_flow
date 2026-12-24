'use client';

import { Shield } from '@gravity-ui/icons';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';

import { useAppSelector } from '@/redux/hooks';

import { TKO_FILL_ALLOWED_ROLES } from './constants';

export function TkoFillLayout({ children }: { children: ReactNode }) {
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const hasAccess = TKO_FILL_ALLOWED_ROLES.some((role) => userRoles.includes(role));

  if (!hasAccess) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center p-6">
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Shield className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Недостаточно прав</EmptyState.Title>
            <EmptyState.Description>
              Раздел «Заполнение ТКО» доступен ролям ТКО, Аналитик и Администратор.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[560px] w-full min-w-0 flex-col px-2 pt-3 pb-4 md:px-6">
      <Widget className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-3 md:p-4">
        {children}
      </Widget>
    </div>
  );
}
