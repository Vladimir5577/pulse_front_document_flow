'use client';

import type { PanelImperativeHandle } from 'react-resizable-panels';
import { Resizable } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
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
  const detailPanelRef = useRef<PanelImperativeHandle>(null);

  const { isMobile, detailDefaultSize, detailMaxSize, listDefaultSize } = useIncomingDocumentLayout();

  const hasDetail = selectedDocumentId != null;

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

  const closeSelection = useCallback(() => {
    dispatch(setIncomingSelectedDocument(null));
    dispatch(resetIncomingDetail());
    syncUrl(null);
  }, [dispatch, syncUrl]);

  const handleCloseDetail = useCallback(() => {
    closeSelection();
    detailPanelRef.current?.collapse();
  }, [closeSelection]);

  const handleSelectDocument = useCallback(
    (documentId: number) => {
      dispatch(setIncomingSelectedDocument(documentId));
      syncUrl(documentId);
    },
    [dispatch, syncUrl],
  );

  const handleDetailCollapse = useCallback(() => {
    closeSelection();
  }, [closeSelection]);

  useEffect(() => {
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (docFromUrl === selectedDocumentId) return;

    if (docFromUrl) {
      dispatch(setIncomingSelectedDocument(docFromUrl));
      return;
    }

    if (selectedDocumentId != null) {
      dispatch(setIncomingSelectedDocument(null));
      dispatch(resetIncomingDetail());
    }
  }, [dispatch, searchParams, selectedDocumentId]);

  useEffect(() => {
    if (!hasDetail || isMobile) return;
    detailPanelRef.current?.expand();
  }, [hasDetail, isMobile, selectedDocumentId, detailDefaultSize]);

  if (isMobile && hasDetail && selectedDocumentId) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col overflow-hidden">
        <IncomingDocumentDetailPanel documentId={selectedDocumentId} onClose={handleCloseDetail} />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={INCOMING_RESIZABLE_AUTO_SAVE_ID}
        className="h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={INCOMING_LIST_PANEL_ID}
          className="min-h-0"
          defaultSize={hasDetail ? listDefaultSize : 100}
          minSize={hasDetail ? 100 - detailMaxSize : 100}
        >
          <IncomingDocumentsList
            selectedDocumentId={selectedDocumentId}
            onSelectDocument={handleSelectDocument}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели документа"
          className={hasDetail ? 'hidden lg:flex' : 'pointer-events-none hidden'}
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={INCOMING_DETAIL_PANEL_ID}
          handleRef={detailPanelRef}
          className={`border-separator flex min-h-0 flex-col overflow-hidden border-l shadow-sm${hasDetail ? '' : ' invisible'}`}
          collapsible
          collapsedSize={0}
          defaultSize={hasDetail ? detailDefaultSize : 0}
          maxSize={detailMaxSize}
          minSize={INCOMING_DETAIL_MIN_SIZE}
          onCollapse={handleDetailCollapse}
        >
          {selectedDocumentId ? (
            <IncomingDocumentDetailPanel
              documentId={selectedDocumentId}
              onClose={handleCloseDetail}
            />
          ) : (
            <div aria-hidden className="h-full w-full" />
          )}
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
