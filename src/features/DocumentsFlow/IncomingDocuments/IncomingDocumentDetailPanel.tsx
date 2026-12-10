'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Badge, Spinner, Tabs } from '@heroui/react';

import { toast } from '@/components/Toast';
import { DocumentChatSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentChatSection';
import { DocumentFilesSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentFilesSection';
import { DocumentInfoSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentInfoSection';
import { DocumentParticipantsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentParticipantsSection';
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import { buildDocumentFilesIndex } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import {
  DocumentDetailClose,
  DocumentDetailPending,
} from '@/features/DocumentsFlow/DocumentDetailBackButton';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetIncomingDetail } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchIncomingDocument,
  updateIncomingRecipientStatus,
} from '@/redux/documentsFlow/documentsFlowThunk';

type IncomingDocumentDetailPanelProps = {
  documentId: number;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
  onClosed?: () => void;
};

export function IncomingDocumentDetailPanel({
  documentId,
  onBack,
  detailPanelToggle,
  onClosed,
}: IncomingDocumentDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { data, loading, error } = useAppSelector(
    (state) => state.documentsFlow.incomingDetail,
  );
  const [saving, setSaving] = useState(false);
  const [requisitesExpanded, setRequisitesExpanded] = useState(true);
  const [chatExpanded, setChatExpanded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void dispatch(fetchIncomingDocument(documentId, controller.signal));
    return () => {
      controller.abort();
    };
  }, [dispatch, documentId]);

  // Reset only on unmount — resetting on every documentId change caused spinner → stale → new flash.
  useEffect(() => {
    return () => {
      dispatch(resetIncomingDetail());
    };
  }, [dispatch]);

  const canChangeStatus = data?.permissions.canChangeRecipientStatus ?? false;
  const currentStatus = data?.userRecipient?.status ?? null;

  const handleQuickStatus = async (nextStatus: string) => {
    if (!canChangeStatus) return;
    setSaving(true);
    try {
      await dispatch(
        updateIncomingRecipientStatus(documentId, { status: nextStatus }),
      );
      toast.success('Статус обновлён');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const doc = data?.document;
  const detailMatches = doc?.id === documentId;
  const filesCount = data
    ? buildDocumentFilesIndex(data.files ?? [], data.comments ?? []).length
    : 0;
  const participantsCount = data
    ? data.executors.filter((row) => row.user).length +
      data.recipients.filter((row) => row.user).length
    : 0;

  if (!detailMatches && (loading || !error)) {
    return (
      <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle}>
        <Spinner color="accent" size="lg" />
      </DocumentDetailPending>
    );
  }

  if (!detailMatches && error) {
    return (
      <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle}>
        <p className="text-danger text-sm">{error}</p>
      </DocumentDetailPending>
    );
  }

  if (!data || !doc) {
    return <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle} />;
  }

  return (
    <Tabs
      id="tour-incoming-detail"
      className="documents-flow-detail-tabs documents-flow-detail-tabs--flush documents-flow-detail-tabs--clip flex h-full min-h-0 w-full flex-col"
      defaultSelectedKey="main"
    >
      <div className="min-w-0 shrink-0 px-4 pt-4">
        <div className="border-border bg-default/90 rounded-xl border p-3">
          <div className="flex min-w-0 items-start gap-1 pb-3">
            <DocumentDetailClose onBack={onBack} detailPanelToggle={detailPanelToggle} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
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
                {doc.organization?.name ? (
                  <span className="hidden sm:inline">{` · ${doc.organization.name}`}</span>
                ) : null}
              </p>
            </div>
          </div>

          <Tabs.ListContainer className="min-w-0 px-0">
            <Tabs.List
              aria-label="Разделы документа"
              className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <Tabs.Tab
                id="main"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                Основное
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="participants"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  Участники
                  {participantsCount > 0 ? (
                    <Badge
                      className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                      color="accent"
                      size="md"
                      variant="soft"
                    >
                      {participantsCount}
                    </Badge>
                  ) : null}
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="files"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  Файлы
                  <Badge
                    className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                    color={filesCount > 0 ? 'accent' : 'default'}
                    size="md"
                    variant="soft"
                  >
                    {filesCount}
                  </Badge>
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </div>
      </div>

      <Tabs.Panel id="main" className="flex flex-col gap-3 px-4 py-3">
        {canChangeStatus && data.allowedRecipientStatuses.length > 0 ? (
          <div
            id="tour-incoming-status-bar"
            className="border-border bg-default/60 rounded-xl border p-3"
          >
            <DocumentStatusActionsBar
              allowedStatuses={data.allowedRecipientStatuses}
              currentStatus={currentStatus}
              disabled={!canChangeStatus}
              saving={saving}
              onSelectStatus={handleQuickStatus}
            />
          </div>
        ) : null}

        <DocumentInfoSection
          collapsible
          document={doc}
          expanded={requisitesExpanded}
          onExpandedChange={setRequisitesExpanded}
        />
        <DocumentChatSection
          canComment={data.permissions.canComment ?? data.permissions.canView}
          comments={data.comments ?? []}
          direction="incoming"
          documentId={documentId}
          expanded={chatExpanded}
          onExpandedChange={(open) => {
            setChatExpanded(open);
            if (open) setRequisitesExpanded(false);
          }}
        />
      </Tabs.Panel>

      <Tabs.Panel id="participants" className="px-4 py-3">
        <DocumentParticipantsSection
          canEdit={data.permissions.canEdit}
          canLeave={data.permissions.canLeave}
          canViewHistory={data.permissions.canView}
          createdById={doc.createdBy?.id ?? null}
          direction="incoming"
          documentId={documentId}
          executors={data.executors}
          recipients={data.recipients}
          onClosed={onClosed}
        />
      </Tabs.Panel>

      <Tabs.Panel id="files" className="flex flex-col gap-3 px-4 pt-3 pb-4">
        <DocumentFilesSection
          comments={data.comments ?? []}
          direction="incoming"
          documentId={documentId}
          files={data?.files ?? []}
        />
      </Tabs.Panel>
    </Tabs>
  );
}
