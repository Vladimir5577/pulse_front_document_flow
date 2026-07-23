'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Resizable } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelImperativeHandle } from 'react-resizable-panels';

import { DocumentDetailPanelShell } from '@/features/DocumentsFlow/DocumentDetailPanelShell';
import { DocumentDetailPanelToggle } from '@/features/DocumentsFlow/DocumentDetailPanelToggle';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  resetCitizenAppealDetail,
  setSelectedCitizenAppeal,
} from '@/redux/citizenAppeals/citizenAppealsSlice';

import { CitizenAppealDetailPanel } from './CitizenAppealDetailPanel';
import { CitizenAppealsList } from './CitizenAppealsList';
import {
  CITIZEN_APPEAL_DETAIL_MIN_SIZE,
  CITIZEN_APPEAL_DETAIL_PANEL_ID,
  CITIZEN_APPEAL_LIST_PANEL_ID,
  CITIZEN_APPEAL_RESIZABLE_AUTO_SAVE_ID,
} from './citizenAppealLayout';
import { useCitizenAppealLayout } from './useCitizenAppealLayout';

function parseAppealId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function CitizenAppeals() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedAppealId = useAppSelector((state) => state.citizenAppeals.selectedAppealId);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewAppeals =
    userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const { detailDefaultSize, detailMaxSize, isLg, listDefaultSize } = useCitizenAppealLayout();
  const detailPanelRef = useRef<PanelImperativeHandle>(null);
  const [isDetailCollapsed, setDetailCollapsed] = useState(false);

  const syncUrl = useCallback(
    (appealId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (appealId) {
        params.set('appeal', String(appealId));
      } else {
        params.delete('appeal');
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleSelectAppeal = useCallback(
    (appealId: number) => {
      dispatch(setSelectedCitizenAppeal(appealId));
      syncUrl(appealId);
      if (detailPanelRef.current?.isCollapsed()) {
        detailPanelRef.current.expand();
      }
    },
    [dispatch, syncUrl],
  );

  const handleBackToList = useCallback(() => {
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
      dispatch(resetCitizenAppealDetail());
    }
  }, [dispatch, searchParams, selectedAppealId]);

  if (!canViewAppeals) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра обращений граждан.
      </div>
    );
  }

  // Below lg: one pane at a time — list or full-screen detail (no cramped split).
  // List: natural page scroll (no fixed viewport shell). Detail: keep fill-height + internal scroll.
  if (!isLg) {
    if (selectedAppealId) {
      return (
        <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="border-separator flex shrink-0 items-center gap-2 border-b px-3 py-2">
              <Button size="sm" variant="secondary" onPress={handleBackToList}>
                <ArrowLeft className="size-4" />
                К списку
              </Button>
            </div>
            <CitizenAppealDetailPanel appealId={selectedAppealId} flushTop />
          </div>
        </div>
      );
    }

    return (
      <CitizenAppealsList
        selectedAppealId={selectedAppealId}
        onSelectAppeal={handleSelectAppeal}
      />
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col overflow-hidden">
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
            detailPanelToggle={
              <DocumentDetailPanelToggle
                collapseLabel="Скрыть панель обращения"
                expandLabel="Показать панель обращения"
                isCollapsed={isDetailCollapsed}
                panelRef={detailPanelRef}
              />
            }
            selectedAppealId={selectedAppealId}
            onSelectAppeal={handleSelectAppeal}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели обращения"
          className={isDetailCollapsed ? 'hidden' : undefined}
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={CITIZEN_APPEAL_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          collapsible
          collapsedSize={0}
          defaultSize={detailDefaultSize}
          handleRef={detailPanelRef}
          maxSize={detailMaxSize}
          minSize={CITIZEN_APPEAL_DETAIL_MIN_SIZE}
          onCollapse={() => setDetailCollapsed(true)}
          onExpand={() => setDetailCollapsed(false)}
        >
          <DocumentDetailPanelShell isCollapsed={isDetailCollapsed}>
            {selectedAppealId ? (
              <CitizenAppealDetailPanel appealId={selectedAppealId} flushTop />
            ) : (
              <div className="text-muted flex h-full items-center justify-center gap-4 p-6 text-center text-sm">
                Выберите обращение для просмотра
              </div>
            )}
          </DocumentDetailPanelShell>
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
