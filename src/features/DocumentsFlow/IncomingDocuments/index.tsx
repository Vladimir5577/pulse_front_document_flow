'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AppAside, APP_ASIDE_DOCUMENTS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  clearIncomingDocumentMissing,
  resetIncomingDetail,
  setIncomingSelectedDocument,
} from '@/redux/documentsFlow/documentsFlowSlice';

import { DocumentDetailPanelToggle } from '../DocumentDetailPanelToggle';
import '../documentsFlowResizable.css';

import { IncomingDocumentDetailPanel } from './IncomingDocumentDetailPanel';
import { IncomingDocumentsList } from './IncomingDocumentsList';

function parseDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function IncomingDocuments() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedDocumentId = useAppSelector(
    (state) => state.documentsFlow.inDocuments.selectedDocumentId,
  );
  const closedDocumentId = useAppSelector(
    (state) => state.documentsFlow.inDocuments.closedDocumentId,
  );
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const selectedDocumentIdRef = useRef(selectedDocumentId);

  useEffect(() => {
    selectedDocumentIdRef.current = selectedDocumentId;
  }, [selectedDocumentId]);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLg(query.matches);
    sync();
    setReady(true);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const syncUrl = useCallback(
    (documentId: number | null) => {
      const currentSearch =
        typeof window !== 'undefined' ? window.location.search : searchParams.toString();
      const params = new URLSearchParams(currentSearch);
      if (documentId) {
        params.set('doc', String(documentId));
      } else {
        params.delete('doc');
      }
      const query = params.toString();
      if (query === currentSearch.replace(/^\?/, '')) return;
      // pushState: без RSC-запроса, только query; «назад» и useSearchParams работают.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectDocument = useCallback(
    (documentId: number) => {
      selectedDocumentIdRef.current = documentId;
      dispatch(setIncomingSelectedDocument(documentId));
      syncUrl(documentId);
    },
    [dispatch, syncUrl],
  );

  const handleBackToList = useCallback(() => {
    selectedDocumentIdRef.current = null;
    dispatch(setIncomingSelectedDocument(null));
    dispatch(resetIncomingDetail());
    syncUrl(null);
  }, [dispatch, syncUrl]);

  useEffect(() => {
    if (closedDocumentId == null) return;
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (docFromUrl === closedDocumentId) {
      syncUrl(null);
    }
    dispatch(clearIncomingDocumentMissing());
  }, [closedDocumentId, dispatch, searchParams, syncUrl]);

  // Источник истины для внешней навигации (?doc=, «назад»/«вперёд») — URL;
  // не подписываем эффект на selectedDocumentId, чтобы pushState не откатывался до обновления searchParams.
  useEffect(() => {
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (closedDocumentId != null && docFromUrl === closedDocumentId) return;
    if (docFromUrl === selectedDocumentIdRef.current) return;

    if (docFromUrl) {
      dispatch(setIncomingSelectedDocument(docFromUrl));
      return;
    }

    if (selectedDocumentIdRef.current != null) {
      dispatch(setIncomingSelectedDocument(null));
      dispatch(resetIncomingDetail());
    }
  }, [closedDocumentId, dispatch, searchParams]);

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedDocumentId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-none">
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
    <>
      <IncomingDocumentsList
        selectedDocumentId={selectedDocumentId}
        onClearSelection={handleBackToList}
        onSelectDocument={handleSelectDocument}
      />
      {isLg && selectedDocumentId ? (
        <AppAside widthKey={APP_ASIDE_DOCUMENTS_WIDTH_KEY}>
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <IncomingDocumentDetailPanel
              documentId={selectedDocumentId}
              detailPanelToggle={<DocumentDetailPanelToggle onClose={handleBackToList} />}
              onClosed={handleBackToList}
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
