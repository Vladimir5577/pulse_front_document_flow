'use client';

import { Chip, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { DocumentCommentsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentCommentsSection';
import { DocumentDescriptionSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentDescriptionSection';
import { DocumentDetailTabs } from '@/features/DocumentsFlow/DocumentDetail/DocumentDetailTabs';
import { DocumentFilesSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentFilesSection';
import { DocumentInfoSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentInfoSection';
import { DocumentParticipantsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentParticipantsSection';
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import { DocumentViewHeader } from '@/features/DocumentsFlow/DocumentView/DocumentViewHeader';
import { DocumentViewNotFound } from '@/features/DocumentsFlow/DocumentView/DocumentViewNotFound';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetIncomingDetail } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchIncomingDocument,
  updateIncomingRecipientStatus,
} from '@/redux/documentsFlow/documentsFlowThunk';

type IncomingDocumentViewProps = {
  id: number;
  /** 'panel' — рендер во всплывающей правой панели (вкладки вместо страницы). */
  variant?: 'page' | 'panel';
};

/** Входящий документ: страница /document-in/[id] или всплывающая панель. */
export default function IncomingDocumentView({ id, variant = 'page' }: IncomingDocumentViewProps) {
  const dispatch = useAppDispatch();
  const { data, error } = useAppSelector((state) => state.documentsFlow.incomingDetail);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void dispatch(fetchIncomingDocument(id));
    return () => {
      dispatch(resetIncomingDetail());
    };
  }, [dispatch, id]);

  const canChangeStatus = data?.permissions.canChangeRecipientStatus ?? false;
  const currentStatus = data?.userRecipient?.status ?? null;

  const handleQuickStatus = async (nextStatus: string) => {
    if (!canChangeStatus) return;
    setSaving(true);
    try {
      await dispatch(updateIncomingRecipientStatus(id, { status: nextStatus }));
      toast.success('Статус обновлён');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const doc = data?.document;

  if (error && !data) {
    return (
      <DocumentViewNotFound
        backHref="/document-in"
        backLabel="К входящим документам"
        error={error}
      />
    );
  }

  // Загрузка или первый рендер до запуска fetch-эффекта.
  if (!data || !doc) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center p-6">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  const isPanel = variant === 'panel';

  const statusBar =
    canChangeStatus && data.allowedRecipientStatuses.length > 0 ? (
      <div
        id="tour-incoming-status-bar"
        className="border-border bg-default/30 rounded-xl border p-3"
      >
        <DocumentStatusActionsBar
          allowedStatuses={data.allowedRecipientStatuses}
          currentStatus={currentStatus}
          disabled={!canChangeStatus}
          saving={saving}
          onSelectStatus={handleQuickStatus}
        />
      </div>
    ) : null;

  return (
    <div
      className={
        isPanel
          ? 'flex w-full flex-col gap-4'
          : 'mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:p-6'
      }
      id="tour-incoming-detail"
    >
      <DocumentViewHeader
        backHref="/document-in"
        backLabel="Входящие документы"
        document={doc}
        extraChips={
          data.userRecipient?.statusLabel ? (
            <Chip color="accent" size="sm" variant="soft">
              Ваш статус: {data.userRecipient.statusLabel}
            </Chip>
          ) : null
        }
        hideBack={isPanel}
        titleId="incoming-document-title"
      />

      {isPanel ? (
        <DocumentDetailTabs
          canComment={data.permissions.canComment ?? data.permissions.canView}
          canViewHistory={data.permissions.canViewRecipientHistory ?? data.permissions.canView}
          comments={data.comments ?? []}
          direction="incoming"
          doc={doc}
          documentId={id}
          executors={data.executors}
          files={data.files ?? []}
          headerSlot={statusBar}
          recipients={data.recipients}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            {statusBar}

            <DocumentDescriptionSection description={doc.description} />

            <DocumentFilesSection direction="incoming" documentId={id} files={data.files ?? []} />

            <DocumentCommentsSection
              canComment={data.permissions.canComment ?? data.permissions.canView}
              comments={data.comments ?? []}
              direction="incoming"
              documentId={id}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <DocumentInfoSection document={doc} />
            <DocumentParticipantsSection
              canViewHistory={data.permissions.canViewRecipientHistory ?? data.permissions.canView}
              direction="incoming"
              documentId={id}
              executors={data.executors}
              recipients={data.recipients}
            />
          </div>
        </div>
      )}
    </div>
  );
}
