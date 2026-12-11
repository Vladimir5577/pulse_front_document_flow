'use client';

import { useEffect, useState, type ComponentType, type ReactNode } from 'react';

import { AppAside, APP_ASIDE_DOCUMENTS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { DocumentDetailPanelToggle } from '@/features/DocumentsFlow/DocumentDetailPanelToggle';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

type AcknowledgmentListProps = {
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onClearSelection?: () => void;
};

type AcknowledgmentSplitViewProps = {
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onBack: () => void;
  list: ComponentType<AcknowledgmentListProps>;
  detail: (
    documentId: number,
    onBack?: () => void,
    detailPanelToggle?: ReactNode,
  ) => ReactNode;
};

export function AcknowledgmentSplitView({
  selectedDocumentId,
  onSelectDocument,
  onBack,
  list: List,
  detail,
}: AcknowledgmentSplitViewProps) {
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

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedDocumentId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-none">
          {detail(selectedDocumentId, onBack)}
        </div>
      </div>
    );
  }

  return (
    <>
      <List
        selectedDocumentId={selectedDocumentId}
        onSelectDocument={onSelectDocument}
        onClearSelection={onBack}
      />
      {isLg && selectedDocumentId ? (
        <AppAside widthKey={APP_ASIDE_DOCUMENTS_WIDTH_KEY}>
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            {detail(
              selectedDocumentId,
              onBack,
              <DocumentDetailPanelToggle onClose={onBack} />,
            )}
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
