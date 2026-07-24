'use client';

import { Resizable } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';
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

const VACANCY_PANEL_LAYOUT_STORAGE_KEY = `react-resizable-panels:${VACANCY_RESIZABLE_AUTO_SAVE_ID}`;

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
  const [getPanelLayout, setPanelLayout] = useLocalStorage<Record<string, number>>(
    VACANCY_PANEL_LAYOUT_STORAGE_KEY,
  );

  const panelStorage = useMemo(
    () => ({
      getItem() {
        const layout = getPanelLayout();
        return layout == null ? null : JSON.stringify(layout);
      },
      setItem(_name: string, value: string) {
        try {
          const parsed = JSON.parse(value) as Record<string, unknown>;
          if (Object.values(parsed).every((entry) => typeof entry === 'number')) {
            setPanelLayout(parsed as Record<string, number>);
          }
        } catch {
          // ignore malformed layout
        }
      },
    }),
    [getPanelLayout, setPanelLayout],
  );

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

  if (!isLg) {
    if (selectedVacancyId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <VacancyDetailPanel
              vacancyId={selectedVacancyId}
              flushTop
              onBack={handleCloseDetail}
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

  if (!selectedVacancyId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <VacanciesList
          selectedVacancyId={selectedVacancyId}
          onSelectVacancy={handleSelectVacancy}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={VACANCY_RESIZABLE_AUTO_SAVE_ID}
        storage={panelStorage}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={VACANCY_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={listDefaultSize}
          minSize={100 - detailMaxSize}
        >
          <VacanciesList
            selectedVacancyId={selectedVacancyId}
            onSelectVacancy={handleSelectVacancy}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели вакансии"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={VACANCY_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={detailDefaultSize}
          maxSize={detailMaxSize}
          minSize={VACANCY_DETAIL_MIN_SIZE}
        >
          <VacancyDetailPanel
            vacancyId={selectedVacancyId}
            flushTop
            detailPanelToggle={
              <VacancyDetailPanelToggle onClose={handleCloseDetail} />
            }
          />
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
