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
  clearIncomingDocumentMissing,
  resetIncomingDetail,
  setIncomingSelectedDocument,
} from '@/redux/documentsFlow/documentsFlowSlice';

import { IncomingDocumentDetailPanel } from './IncomingDocumentDetailPanel';
import { IncomingDocumentsList } from './IncomingDocumentsList';
import {
  INCOMING_DETAIL_MIN_SIZE,
  INCOMING_DETAIL_PANEL_ID,
  INCOMING_LIST_PANEL_ID,
  INCOMING_RESIZABLE_AUTO_SAVE_ID,
} from './incomingDocumentLayout';
import { useIncomingDocumentLayout } from './useIncomingDocumentLayout';

function parseDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function IncomingDocuments() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedDocumentId = useAppSelector(
    (state) => state.documentsFlow.inDocuments.selectedDocumentId,
  );
  const closedDocumentId = useAppSelector(
    (state) => state.documentsFlow.inDocuments.closedDocumentId,
  );

  const { detailDefaultSize, detailMaxSize, isLg, listDefaultSize } = useIncomingDocumentLayout();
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
        dispatch(setIncomingSelectedDocument(documentId));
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
    if (closedDocumentId == null) return;
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (docFromUrl === closedDocumentId) {
      syncUrl(null);
    }
    dispatch(clearIncomingDocumentMissing());
  }, [closedDocumentId, dispatch, searchParams, syncUrl]);

  useEffect(() => {
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (closedDocumentId != null && docFromUrl === closedDocumentId) return;
    if (docFromUrl === selectedDocumentId) return;

    if (docFromUrl) {
      dispatch(setIncomingSelectedDocument(docFromUrl));
      return;
    }

    if (selectedDocumentId != null) {
      dispatch(setIncomingSelectedDocument(null));
      dispatch(resetIncomingDetail());
    }
  }, [closedDocumentId, dispatch, searchParams, selectedDocumentId]);

  // Below lg: list or full-screen detail (no cramped split).
  if (!isLg) {
    if (selectedDocumentId) {
      return (
        <div className="h-[calc(100dvh-4rem)] min-h-0 overflow-hidden">
          <div className="documents-flow-detail-panel h-full min-h-0 overflow-hidden rounded-none">
            <IncomingDocumentDetailPanel
              documentId={selectedDocumentId}
              onBack={handleBackToList}
              onClosed={handleBackToList}
            />
          </div>
        </div>
      );
    }

    return (
      <IncomingDocumentsList
        selectedDocumentId={selectedDocumentId}
        onSelectDocument={handleSelectDocument}
      />
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={INCOMING_RESIZABLE_AUTO_SAVE_ID}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={INCOMING_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={listDefaultSize}
          minSize={100 - detailMaxSize}
        >
          <IncomingDocumentsList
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
          id={INCOMING_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col !overflow-hidden border-l shadow-sm"
          collapsible
          collapsedSize={0}
          defaultSize={detailDefaultSize}
          handleRef={detailPanelRef}
          maxSize={detailMaxSize}
          minSize={INCOMING_DETAIL_MIN_SIZE}
          onCollapse={() => setDetailCollapsed(true)}
          onExpand={() => setDetailCollapsed(false)}
        >
          <DocumentDetailPanelShell isCollapsed={isDetailCollapsed}>
            {isDetailCollapsed ? null : selectedDocumentId ? (
              <IncomingDocumentDetailPanel
                documentId={selectedDocumentId}
                onClosed={handleBackToList}
              />
            ) : (
              <div className="text-muted flex min-h-full flex-1 items-center justify-center gap-4 p-6 text-center text-sm">
                Выберете документ для просмотра
              </div>
            )}
          </DocumentDetailPanelShell>
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
