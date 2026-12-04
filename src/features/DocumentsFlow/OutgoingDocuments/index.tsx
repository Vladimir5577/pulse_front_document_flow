'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PanelImperativeHandle } from 'react-resizable-panels';

import { DocumentDetailPanelShell } from '../DocumentDetailPanelShell';
import { DocumentDetailPanelToggle } from '../DocumentDetailPanelToggle';
import '../documentsFlowResizable.css';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  resetOutgoingDetail,
  setOutgoingSelectedDocument,
} from '@/redux/documentsFlow/documentsFlowSlice';

import { OutgoingDocumentDetailPanel } from './OutgoingDocumentDetailPanel';
import { OutgoingDocumentsList } from './OutgoingDocumentsList';
import {
  OUTGOING_DETAIL_MIN_SIZE,
  OUTGOING_DETAIL_PANEL_ID,
  OUTGOING_LIST_PANEL_ID,
  OUTGOING_RESIZABLE_AUTO_SAVE_ID,
} from './outgoingDocumentLayout';
import { useOutgoingDocumentLayout } from './useOutgoingDocumentLayout';

function parseDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function OutgoingDocuments() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedDocumentId = useAppSelector(
    (state) => state.documentsFlow.outDocuments.selectedDocumentId,
  );

  const { detailDefaultSize, detailMaxSize, isLg, listDefaultSize } = useOutgoingDocumentLayout();
  const detailPanelRef = useRef<PanelImperativeHandle>(null);
  const [isDetailCollapsed, setDetailCollapsed] = useState(false);

  const syncUrl = useCallback(
    (documentId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (documentId) {
        params.set('doc', String(documentId));
      } else {
        params.delete('doc');
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleSelectDocument = useCallback(
    (documentId: number) => {
      flushSync(() => {
        dispatch(setOutgoingSelectedDocument(documentId));
      });
      syncUrl(documentId);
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
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (docFromUrl === selectedDocumentId) return;

    if (docFromUrl) {
      dispatch(setOutgoingSelectedDocument(docFromUrl));
      return;
    }

    if (selectedDocumentId != null) {
      dispatch(setOutgoingSelectedDocument(null));
      dispatch(resetOutgoingDetail());
    }
  }, [dispatch, searchParams, selectedDocumentId]);

  // Below lg: list or full-screen detail (no cramped split).
  if (!isLg) {
    if (selectedDocumentId) {
      return (
        <div className="h-[calc(100dvh-4rem)] min-h-0 overflow-hidden">
          <div className="documents-flow-detail-panel h-full min-h-0 overflow-hidden rounded-none">
            <OutgoingDocumentDetailPanel
              documentId={selectedDocumentId}
              onBack={handleBackToList}
              onClosed={handleBackToList}
            />
          </div>
        </div>
      );
    }

    return (
      <OutgoingDocumentsList
        selectedDocumentId={selectedDocumentId}
        onSelectDocument={handleSelectDocument}
      />
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={OUTGOING_RESIZABLE_AUTO_SAVE_ID}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={OUTGOING_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={listDefaultSize}
          minSize={100 - detailMaxSize}
        >
          <OutgoingDocumentsList
            detailPanelToggle={
              <DocumentDetailPanelToggle
                isCollapsed={isDetailCollapsed}
                panelRef={detailPanelRef}
              />
            }
            selectedDocumentId={selectedDocumentId}
            onSelectDocument={handleSelectDocument}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели документа"
          className={isDetailCollapsed ? 'hidden' : undefined}
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={OUTGOING_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col !overflow-hidden border-l shadow-sm"
          collapsible
          collapsedSize={0}
          defaultSize={detailDefaultSize}
          handleRef={detailPanelRef}
          maxSize={detailMaxSize}
          minSize={OUTGOING_DETAIL_MIN_SIZE}
          onCollapse={() => setDetailCollapsed(true)}
          onExpand={() => setDetailCollapsed(false)}
        >
          <DocumentDetailPanelShell isCollapsed={isDetailCollapsed}>
            {isDetailCollapsed ? null : selectedDocumentId ? (
              <OutgoingDocumentDetailPanel
                documentId={selectedDocumentId}
                onClosed={handleBackToList}
              />
            ) : (
              <div className="text-muted flex min-h-full flex-1 items-center justify-center p-6 text-center text-sm">
                Выберете документ для просмотра
              </div>
            )}
          </DocumentDetailPanelShell>
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
