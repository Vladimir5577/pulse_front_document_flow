'use client';

import { useEffect, useState } from 'react';
import { Spinner, Tabs } from '@heroui/react';

import { toast } from '@/components/Toast';
import { DocumentCommentsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentCommentsSection';
import { DocumentFilesSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentFilesSection';
import { DocumentInfoSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentInfoSection';
import { DocumentParticipantsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentParticipantsSection';
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetIncomingDetail } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchIncomingDocument,
  updateIncomingRecipientStatus,
} from '@/redux/documentsFlow/documentsFlowThunk';

type IncomingDocumentDetailPanelProps = {
  documentId: number;
};

export function IncomingDocumentDetailPanel({ documentId }: IncomingDocumentDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { data, loading, error } = useAppSelector((state) => state.documentsFlow.incomingDetail);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void dispatch(fetchIncomingDocument(documentId));
    return () => {
      dispatch(resetIncomingDetail());
    };
  }, [dispatch, documentId]);

  const canChangeStatus = data?.permissions.canChangeRecipientStatus ?? false;
  const currentStatus = data?.userRecipient?.status ?? null;

  const handleQuickStatus = async (nextStatus: string) => {
    if (!canChangeStatus) return;
    setSaving(true);
    try {
      await dispatch(updateIncomingRecipientStatus(documentId, { status: nextStatus }));
      toast.success('Статус обновлён');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const doc = data?.document;

  if (loading && !data) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  if (error && !data) {
    return <p className="text-danger px-4 py-6 text-sm">{error}</p>;
  }

  if (!data || !doc) {
    return null;
  }

  return (
    <Tabs
      id="tour-incoming-detail"
      className="documents-flow-detail-tabs documents-flow-detail-tabs--flush flex min-h-0 w-full flex-1 flex-col"
      defaultSelectedKey="main"
    >
      <div className="sticky top-0 z-10 shrink-0 min-w-0 px-4 pt-4">
        <div className="border-border bg-default/30 rounded-xl border p-3">
          <div className="flex min-w-0 flex-col gap-0.5 pb-3">
            <h1
              className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg"
              id="incoming-document-title"
            >
              {doc.name}
            </h1>
            <p className="text-muted text-xs leading-snug break-words sm:text-sm">
              Статус документа: {doc.statusLabel ?? '—'}
              {data.userRecipient?.statusLabel
                ? ` · Ваш статус: ${data.userRecipient.statusLabel}`
                : ''}
              {doc.organization?.path ? ` · ${doc.organization.path}` : ''}
            </p>
          </div>

          <Tabs.ListContainer className="min-w-0 px-0">
            <Tabs.List
              aria-label="Разделы документа"
              className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <Tabs.Tab id="main" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                Основное
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="participants"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                Участники
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="files" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                Файлы
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </div>
      </div>

      <Tabs.Panel id="main" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        {canChangeStatus && data.allowedRecipientStatuses.length > 0 ? (
          <div id="tour-incoming-status-bar" className="border-border bg-default/30 rounded-xl border p-3">
            <DocumentStatusActionsBar
              allowedStatuses={data.allowedRecipientStatuses}
              currentStatus={currentStatus}
              disabled={!canChangeStatus}
              saving={saving}
              onSelectStatus={handleQuickStatus}
            />
          </div>
        ) : null}

        <DocumentInfoSection document={doc} />
      </Tabs.Panel>

      <Tabs.Panel id="participants" className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <DocumentParticipantsSection
          canViewHistory={data.permissions.canView}
          direction="incoming"
          documentId={documentId}
          executors={data.executors}
          recipients={data.recipients}
        />
      </Tabs.Panel>

      <Tabs.Panel id="files" className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 pt-3 pb-4">
        <div className="shrink-0">
          <DocumentFilesSection
            direction="incoming"
            documentId={documentId}
            files={data?.files ?? []}
          />
        </div>
        <DocumentCommentsSection
          canComment={data.permissions.canComment ?? data.permissions.canView}
          className="min-h-0 flex-1"
          comments={data.comments ?? []}
          direction="incoming"
          documentId={documentId}
        />
      </Tabs.Panel>
    </Tabs>
  );
}
