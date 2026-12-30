'use client';

import { Shield } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPolygonOrganizations, fetchPolygons } from '@/redux/polygons/polygonsThunk';

import { POLYGONS_ALLOWED_ROLES, POLYGONS_TABS } from './constants';

const WEIGHING_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

const WEIGHING_NAV_ACTIVE_CLASS = 'underline decoration-1';

export function PolygonsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);

  const hasAccess = POLYGONS_ALLOWED_ROLES.some((role) => userRoles.includes(role));
  const current = pathname.replace(/\/+$/, '') || '/';
  const loadedOnceRef = useRef(false);

  useEffect(() => {
    if (!hasAccess) return;
    if (!loadedOnceRef.current) {
      loadedOnceRef.current = true;
      void dispatch(fetchPolygons());
      void dispatch(fetchPolygonOrganizations());
      return;
    }
    if (current === '/weighing/polygons') {
      void dispatch(fetchPolygons());
    }
    if (current === '/weighing/organizations' || current === '/weighing/vehicles') {
      void dispatch(fetchPolygonOrganizations());
    }
  }, [current, dispatch, hasAccess]);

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
              Раздел «Полигоны» доступен ролям ТКО, Аналитик и Администратор.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full flex-col overflow-hidden px-2 pt-3 pb-4 md:px-6">
      <nav aria-label="Разделы взвешиваний" className="mb-3 flex shrink-0 flex-wrap gap-2">
        {POLYGONS_TABS.map((tab) => {
          const isActive =
            tab.href === '/weighing'
              ? current === '/weighing'
              : current === tab.href || current.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                buttonVariants({ size: 'sm', variant: 'ghost' }),
                WEIGHING_NAV_LINK_CLASS,
                isActive && WEIGHING_NAV_ACTIVE_CLASS,
              )}
              href={tab.href}
              prefetch={false}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <Widget className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden p-4">
        {children}
      </Widget>
    </div>
  );
}
