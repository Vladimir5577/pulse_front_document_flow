'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import type { ReactNode } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { PanelImperativeHandle } from 'react-resizable-panels';

import { DocumentDetailPanelShell } from '@/features/DocumentsFlow/DocumentDetailPanelShell';
import { DocumentDetailPanelToggle } from '@/features/DocumentsFlow/DocumentDetailPanelToggle';
import { useIncomingDocumentLayout } from '@/features/DocumentsFlow/IncomingDocuments/useIncomingDocumentLayout';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

import { ACK_DETAIL_MIN_SIZE } from './acknowledgmentLayout';

type AcknowledgmentSplitViewProps = {
  autoSaveId: string;
  listPanelId: string;
  detailPanelId: string;
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onBack: () => void;
  list: (args: {
    detailPanelToggle?: ReactNode;
    selectedDocumentId: number | null;
    onSelectDocument: (documentId: number) => void;
  }) => ReactNode;
  detail: (documentId: number, onBack?: () => void) => ReactNode;
};

export function AcknowledgmentSplitView({
  autoSaveId,
  listPanelId,
  detailPanelId,
  selectedDocumentId,
  onSelectDocument,
  onBack,
  list,
  detail,
}: AcknowledgmentSplitViewProps) {
  const { detailDefaultSize, detailMaxSize, isLg, listDefaultSize } = useIncomingDocumentLayout();
  const detailPanelRef = useRef<PanelImperativeHandle>(null);
  const [isDetailCollapsed, setDetailCollapsed] = useState(!selectedDocumentId);

  const handleSelectDocument = (documentId: number) => {
    onSelectDocument(documentId);
    if (detailPanelRef.current?.isCollapsed()) {
      detailPanelRef.current.expand();
    }
  };

  useLayoutEffect(() => {
    const panel = detailPanelRef.current;
    if (!panel) return;
    if (selectedDocumentId) {
      if (panel.isCollapsed()) panel.expand();
      else setDetailCollapsed(false);
      return;
    }
    if (!panel.isCollapsed()) panel.collapse();
  }, [isLg, selectedDocumentId]);

  if (!isLg) {
    if (selectedDocumentId) {
      return (
        <div className="h-[calc(100dvh-4rem)] min-h-0 overflow-hidden">
          <div className="documents-flow-detail-panel h-full min-h-0 overflow-hidden rounded-none">
            {detail(selectedDocumentId, onBack)}
          </div>
        </div>
      );
    }

    return list({ selectedDocumentId, onSelectDocument: handleSelectDocument });
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={autoSaveId}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={listPanelId}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={selectedDocumentId ? listDefaultSize : 100}
          minSize={100 - detailMaxSize}
        >
          {list({
            detailPanelToggle: (
              <DocumentDetailPanelToggle isCollapsed={isDetailCollapsed} panelRef={detailPanelRef} />
            ),
            selectedDocumentId,
            onSelectDocument: handleSelectDocument,
          })}
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели документа"
          className={isDetailCollapsed ? 'hidden' : undefined}
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={detailPanelId}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col !overflow-hidden border-l shadow-sm"
          collapsible
          collapsedSize={0}
          defaultSize={selectedDocumentId ? detailDefaultSize : 0}
          handleRef={detailPanelRef}
          maxSize={detailMaxSize}
          minSize={ACK_DETAIL_MIN_SIZE}
          onCollapse={() => setDetailCollapsed(true)}
          onExpand={() => setDetailCollapsed(false)}
        >
          <DocumentDetailPanelShell isCollapsed={isDetailCollapsed}>
            {isDetailCollapsed ? null : selectedDocumentId ? (
              detail(selectedDocumentId, onBack)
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
