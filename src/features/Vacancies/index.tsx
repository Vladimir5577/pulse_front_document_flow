'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AppAside } from '@/features/AppSidebar/AppAside';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedVacancy } from '@/redux/vacancies/vacancySlice';

import { VacanciesList } from './VacanciesList';
import { VacancyDetailPanel } from './VacancyDetailPanel';
import { VacancyDetailPanelToggle } from './components/VacancyDetailPanelToggle';

function parseVacancyId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function Vacancies() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedVacancyId = useAppSelector((state) => state.vacancies.selectedVacancyId);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewVacancies =
    userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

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
    (vacancyId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (vacancyId) {
        params.set('vacancy', String(vacancyId));
      } else {
        params.delete('vacancy');
      }
      const query = params.toString();
      if (query === searchParams.toString()) return;
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectVacancy = useCallback(
    (vacancyId: number) => {
      syncUrl(vacancyId);
    },
    [syncUrl],
  );

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  useEffect(() => {
    const vacancyFromUrl = parseVacancyId(searchParams.get('vacancy'));
    if (vacancyFromUrl === selectedVacancyId) return;

    if (vacancyFromUrl) {
      dispatch(setSelectedVacancy(vacancyFromUrl));
      return;
    }

    if (selectedVacancyId != null) {
      dispatch(setSelectedVacancy(null));
    }
  }, [dispatch, searchParams, selectedVacancyId]);

  if (!canViewVacancies) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра вакансий.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedVacancyId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
          <VacancyDetailPanel
            vacancyId={selectedVacancyId}
            onBack={handleCloseDetail}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <VacanciesList
        selectedVacancyId={selectedVacancyId}
        onSelectVacancy={handleSelectVacancy}
      />
      {isLg && selectedVacancyId ? (
        <AppAside widthKey="app-layout:aside-width:vacancies">
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <VacancyDetailPanel
              vacancyId={selectedVacancyId}
              detailPanelToggle={
                <VacancyDetailPanelToggle onClose={handleCloseDetail} />
              }
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
