'use client';

import { Shield } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import type { ReactNode } from 'react';

import { useAppSelector } from '@/redux/hooks';

export function AnalyticsAdminGuard({ children }: { children: ReactNode }) {
  const user = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  if (!user && accessToken) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  const isAdmin = Boolean(user?.roles?.includes('ROLE_ADMIN'));
  if (!isAdmin) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Shield className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Доступ запрещён</EmptyState.Title>
            <EmptyState.Description>
              Настройки аналитики доступны только администраторам.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </div>
    );
  }

  return <>{children}</>;
}
