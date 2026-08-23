'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedCitizenAppeal } from '@/redux/citizenAppeals/citizenAppealsSlice';

import { CitizenAppealDetailPanel } from './CitizenAppealDetailPanel';
import { CitizenAppealDetailPanelToggle } from './components/CitizenAppealDetailPanelToggle';
import { CitizenAppealsList } from './CitizenAppealsList';
import {
  CITIZEN_APPEAL_DETAIL_MIN_SIZE,
  CITIZEN_APPEAL_DETAIL_PANEL_ID,
  CITIZEN_APPEAL_LIST_PANEL_ID,
  CITIZEN_APPEAL_RESIZABLE_AUTO_SAVE_ID,
} from './utils';
import { useCitizenAppealLayout } from './hooks/useCitizenAppealLayout';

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

  const { detailDefaultSize, detailMaxSize, isLg, isReady, listDefaultSize } =
    useCitizenAppealLayout();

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

  const detailPanelToggle = (
    <CitizenAppealDetailPanelToggle onClose={handleCloseDetail} />
  );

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

  // Below lg: one pane at a time — list or full-screen detail (no cramped split).
  // List: natural page scroll (no fixed viewport shell). Detail: keep fill-height + internal scroll.
  if (!isLg) {
    if (selectedAppealId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel app-scrollbar rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <CitizenAppealDetailPanel
              appealId={selectedAppealId}
              flushTop
              detailPanelToggle={detailPanelToggle}
            />
          </div>
        </div>
      );
    }

    return (
      <CitizenAppealsList
        forceAllColumns
        selectedAppealId={selectedAppealId}
        onSelectAppeal={handleSelectAppeal}
      />
    );
  }

  if (!selectedAppealId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <CitizenAppealsList
          selectedAppealId={selectedAppealId}
          onSelectAppeal={handleSelectAppeal}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={CITIZEN_APPEAL_RESIZABLE_AUTO_SAVE_ID}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={CITIZEN_APPEAL_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={listDefaultSize}
          minSize={100 - detailMaxSize}
        >
          <CitizenAppealsList
            selectedAppealId={selectedAppealId}
            onSelectAppeal={handleSelectAppeal}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели обращения"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={CITIZEN_APPEAL_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel app-scrollbar rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={detailDefaultSize}
          maxSize={detailMaxSize}
          minSize={CITIZEN_APPEAL_DETAIL_MIN_SIZE}
        >
          <CitizenAppealDetailPanel
            appealId={selectedAppealId}
            flushTop
            detailPanelToggle={detailPanelToggle}
          />
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
