'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AppAside } from '@/features/AppSidebar/AppAside';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedCitizenAppeal } from '@/redux/citizenAppeals/citizenAppealsSlice';

import { CitizenAppealDetailPanel } from './CitizenAppealDetailPanel';
import { CitizenAppealDetailPanelToggle } from './components/CitizenAppealDetailPanelToggle';
import { CitizenAppealsList } from './CitizenAppealsList';

function parseAppealId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function CitizenAppeals() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedAppealId = useAppSelector((state) => state.citizenAppeals.selectedAppealId);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewAppeals =
    userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLg(query.matches);
    sync();
    setReady(true);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const syncUrl = useCallback(
    (appealId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (appealId) {
        params.set('appeal', String(appealId));
      } else {
        params.delete('appeal');
      }
      const query = params.toString();
      if (query === searchParams.toString()) return;
      // Не router.replace: только query, без RSC-запроса маршрута.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectAppeal = useCallback(
    (appealId: number) => {
      syncUrl(appealId);
    },
    [syncUrl],
  );

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  useEffect(() => {
    const appealFromUrl = parseAppealId(searchParams.get('appeal'));
    if (appealFromUrl === selectedAppealId) return;

    if (appealFromUrl) {
      dispatch(setSelectedCitizenAppeal(appealFromUrl));
      return;
    }

    if (selectedAppealId != null) {
      dispatch(setSelectedCitizenAppeal(null));
    }
  }, [dispatch, searchParams, selectedAppealId]);

  if (!canViewAppeals) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра обращений граждан.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedAppealId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
          <CitizenAppealDetailPanel
            appealId={selectedAppealId}
            onBack={handleCloseDetail}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <CitizenAppealsList
        selectedAppealId={selectedAppealId}
        onSelectAppeal={handleSelectAppeal}
      />
      {isLg && selectedAppealId ? (
        <AppAside widthKey="app-layout:aside-width:citizen-appeals">
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <CitizenAppealDetailPanel
              appealId={selectedAppealId}
              detailPanelToggle={<CitizenAppealDetailPanelToggle onClose={handleCloseDetail} />}
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
