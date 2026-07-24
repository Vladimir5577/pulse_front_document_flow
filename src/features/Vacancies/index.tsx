'use client';

import { Resizable } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import type { PanelImperativeHandle } from 'react-resizable-panels';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedVacancy } from '@/redux/vacancies/vacancySlice';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

import { VacanciesList } from './VacanciesList';
import { VacancyDetailPanel } from './VacancyDetailPanel';
import { VacancyDetailPanelToggle } from './components/VacancyDetailPanelToggle';
import {
  VACANCY_DETAIL_MIN_SIZE,
  VACANCY_DETAIL_PANEL_ID,
  VACANCY_LIST_PANEL_ID,
  VACANCY_RESIZABLE_AUTO_SAVE_ID,
} from './constants';
import { useVacancyLayout } from './hooks/useVacancyLayout';

function parseVacancyId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function Vacancies() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedVacancyId = useAppSelector((state) => state.vacancies.selectedVacancyId);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewVacancies =
    userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  const { detailDefaultSize, detailMaxSize, isLg, isReady, listDefaultSize } =
    useVacancyLayout();
  const detailPanelRef = useRef<PanelImperativeHandle>(null);
  const detailOpen = selectedVacancyId != null;

  const syncUrl = useCallback(
    (vacancyId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (vacancyId) {
        params.set('vacancy', String(vacancyId));
      } else {
        params.delete('vacancy');
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleSelectVacancy = useCallback(
    (vacancyId: number) => {
      dispatch(setSelectedVacancy(vacancyId));
      syncUrl(vacancyId);
    },
    [dispatch, syncUrl],
  );

  const handleBackToList = useCallback(() => {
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

  if (!isLg) {
    if (selectedVacancyId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <VacancyDetailPanel
              vacancyId={selectedVacancyId}
              flushTop
              onBack={handleBackToList}
            />
          </div>
        </div>
      );
    }

    return (
      <VacanciesList
        selectedVacancyId={selectedVacancyId}
        onSelectVacancy={handleSelectVacancy}
      />
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        key={detailOpen ? 'open' : 'closed'}
        autoSaveId={detailOpen ? VACANCY_RESIZABLE_AUTO_SAVE_ID : undefined}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={VACANCY_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={detailOpen ? listDefaultSize : 100}
          minSize={100 - detailMaxSize}
        >
          <VacanciesList
            selectedVacancyId={selectedVacancyId}
            onSelectVacancy={handleSelectVacancy}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели вакансии"
          className={detailOpen ? undefined : 'hidden'}
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={VACANCY_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          collapsible
          collapsedSize={0}
          defaultSize={detailOpen ? detailDefaultSize : 0}
          handleRef={detailPanelRef}
          maxSize={detailMaxSize}
          minSize={VACANCY_DETAIL_MIN_SIZE}
          onCollapse={() => syncUrl(null)}
        >
          {selectedVacancyId ? (
            <VacancyDetailPanel
              vacancyId={selectedVacancyId}
              flushTop
              detailPanelToggle={
                <VacancyDetailPanelToggle
                  isCollapsed={false}
                  panelRef={detailPanelRef}
                />
              }
            />
          ) : (
            <div className="text-muted flex h-full items-center justify-center gap-4 p-6 text-center text-sm">
              Выберите вакансию для просмотра
            </div>
          )}
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
