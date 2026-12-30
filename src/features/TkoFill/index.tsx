'use client';

import { Shield } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import { TKO_FILL_ALLOWED_ROLES, TKO_FILL_TABS } from './constants';

const TKO_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

const TKO_NAV_ACTIVE_CLASS = 'underline decoration-1';

export function TkoFillLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const hasAccess = TKO_FILL_ALLOWED_ROLES.some((role) => userRoles.includes(role));
  const current = pathname.replace(/\/+$/, '') || '/';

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
      <nav aria-label="Разделы заполнения ТКО" className="mb-3 flex shrink-0 flex-wrap gap-2">
        {TKO_FILL_TABS.map((tab) => {
          const isActive =
            tab.href === '/tko-fill'
              ? current === '/tko-fill'
              : current === tab.href || current.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                buttonVariants({ size: 'sm', variant: 'ghost' }),
                TKO_NAV_LINK_CLASS,
                isActive && TKO_NAV_ACTIVE_CLASS,
              )}
              href={tab.href}
              prefetch={false}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <Widget className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-3 md:p-4">
        {children}
      </Widget>
    </div>
  );
}
