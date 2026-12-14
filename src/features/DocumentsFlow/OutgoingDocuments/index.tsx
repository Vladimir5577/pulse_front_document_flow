'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AppAside, APP_ASIDE_DOCUMENTS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  resetOutgoingDetail,
  setOutgoingSelectedDocument,
} from '@/redux/documentsFlow/documentsFlowSlice';

import { DocumentDetailPanelToggle } from '../DocumentDetailPanelToggle';
import '../documentsFlowResizable.css';

import { OutgoingDocumentDetailPanel } from './OutgoingDocumentDetailPanel';
import { OutgoingDocumentsList } from './OutgoingDocumentsList';

function parseDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function OutgoingDocuments() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedDocumentId = useAppSelector(
    (state) => state.documentsFlow.outDocuments.selectedDocumentId,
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
      dispatch(setOutgoingSelectedDocument(documentId));
      syncUrl(documentId);
    },
    [dispatch, syncUrl],
  );

  const handleBackToList = useCallback(() => {
    selectedDocumentIdRef.current = null;
    dispatch(setOutgoingSelectedDocument(null));
    dispatch(resetOutgoingDetail());
    syncUrl(null);
  }, [dispatch, syncUrl]);

  // Источник истины для внешней навигации (?doc=, «назад»/«вперёд») — URL;
  // не подписываем эффект на selectedDocumentId, чтобы pushState не откатывался до обновления searchParams.
  useEffect(() => {
    const docFromUrl = parseDocumentId(searchParams.get('doc'));
    if (docFromUrl === selectedDocumentIdRef.current) return;

    if (docFromUrl) {
      dispatch(setOutgoingSelectedDocument(docFromUrl));
      return;
    }

    if (selectedDocumentIdRef.current != null) {
      dispatch(setOutgoingSelectedDocument(null));
      dispatch(resetOutgoingDetail());
    }
  }, [dispatch, searchParams]);

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedDocumentId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-none">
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
    <>
      <OutgoingDocumentsList
        selectedDocumentId={selectedDocumentId}
        onClearSelection={handleBackToList}
        onSelectDocument={handleSelectDocument}
      />
      {isLg && selectedDocumentId ? (
        <AppAside widthKey={APP_ASIDE_DOCUMENTS_WIDTH_KEY}>
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <OutgoingDocumentDetailPanel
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
