'use client';

import { Shield } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPolygonOrganizations, fetchPolygons } from '@/redux/polygons/polygonsThunk';

import {
  POLYGONS_ALLOWED_ROLES,
  POLYGONS_TAB_KEYS,
  POLYGONS_TABS,
  type PolygonsTabKey,
} from './constants';
import { OrganizationsTab } from './OrganizationsTab';
import { PolygonsTab } from './PolygonsTab';
import { VehiclesTab } from './VehiclesTab';
import { WeighingsTab } from './WeighingsTab';

function resolveTab(raw: string | null): PolygonsTabKey {
  if (raw === POLYGONS_TAB_KEYS.VEHICLES) return POLYGONS_TAB_KEYS.VEHICLES;
  if (raw === POLYGONS_TAB_KEYS.POLYGONS) return POLYGONS_TAB_KEYS.POLYGONS;
  if (raw === POLYGONS_TAB_KEYS.ORGANIZATIONS) return POLYGONS_TAB_KEYS.ORGANIZATIONS;
  return POLYGONS_TAB_KEYS.WEIGHINGS;
}

function PolygonsContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);

  const hasAccess = POLYGONS_ALLOWED_ROLES.some((role) => userRoles.includes(role));
  const activeTab = resolveTab(searchParams.get('tab'));
  const loadedOnceRef = useRef(false);

  useEffect(() => {
    if (!hasAccess) return;
    if (!loadedOnceRef.current) {
      loadedOnceRef.current = true;
      void dispatch(fetchPolygons());
      void dispatch(fetchPolygonOrganizations());
      return;
    }
    if (activeTab === POLYGONS_TAB_KEYS.POLYGONS) {
      void dispatch(fetchPolygons());
    }
    if (
      activeTab === POLYGONS_TAB_KEYS.ORGANIZATIONS ||
      activeTab === POLYGONS_TAB_KEYS.VEHICLES
    ) {
      void dispatch(fetchPolygonOrganizations());
    }
  }, [activeTab, dispatch, hasAccess]);

  const handleTabChange = useCallback(
    (key: Key) => {
      const next = resolveTab(String(key));
      const params = new URLSearchParams(searchParams.toString());
      if (next === POLYGONS_TAB_KEYS.WEIGHINGS) {
        params.delete('tab');
      } else {
        params.set('tab', next);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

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
      <Widget className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden p-4">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <Segment
            aria-label="Разделы полигонов"
            className="w-full sm:w-auto"
            selectedKey={activeTab}
            size="md"
            onSelectionChange={handleTabChange}
          >
            {POLYGONS_TABS.map((tab) => (
              <Segment.Item key={tab.value} className="min-w-fit flex-1 sm:flex-initial" id={tab.value}>
                {tab.label}
              </Segment.Item>
            ))}
          </Segment>
        </div>

        {activeTab === POLYGONS_TAB_KEYS.WEIGHINGS ? <WeighingsTab /> : null}
        {activeTab === POLYGONS_TAB_KEYS.VEHICLES ? <VehiclesTab /> : null}
        {activeTab === POLYGONS_TAB_KEYS.POLYGONS ? <PolygonsTab /> : null}
        {activeTab === POLYGONS_TAB_KEYS.ORGANIZATIONS ? <OrganizationsTab /> : null}
      </Widget>
    </div>
  );
}

export default function Polygons() {
  return (
    <Suspense fallback={null}>
      <PolygonsContent />
    </Suspense>
  );
}
