'use client';

import type { Key } from '@heroui/react';
import { Xmark } from '@gravity-ui/icons';
import { useEffect, useState } from 'react';
import { Button, Label, ListBox, Select, Spinner } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';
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
  onClose: () => void;
};

export function IncomingDocumentDetailPanel({
  documentId,
  onClose,
}: IncomingDocumentDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { data, loading, error } = useAppSelector((state) => state.documentsFlow.incomingDetail);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void dispatch(fetchIncomingDocument(documentId));
    return () => {
      dispatch(resetIncomingDetail());
    };
  }, [dispatch, documentId]);

  useEffect(() => {
    if (data?.userRecipient?.status) {
      setStatus(data.userRecipient.status);
    } else {
      setStatus(null);
    }
  }, [data, documentId]);

  const canChangeStatus = data?.permissions.canChangeRecipientStatus ?? false;

  const saveStatus = async (nextStatus: string) => {
    if (!canChangeStatus) return;
    setSaving(true);
    try {
      await dispatch(updateIncomingRecipientStatus(documentId, { status: nextStatus }));
      setStatus(nextStatus);
      toast.success('Статус обновлён');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStatus = () => {
    if (!status) return;
    void saveStatus(status);
  };

  const handleQuickStatus = (nextStatus: string) => {
    setStatus(nextStatus);
    void saveStatus(nextStatus);
  };

  const doc = data?.document;

  return (
    <aside
      aria-labelledby="incoming-document-title"
      className="bg-background flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-2">
            <ButtonIcon label="Закрыть документ" size="sm" variant="primary" onPress={onClose}>
              <Xmark className="size-4" />
            </ButtonIcon>
          </div>

          {loading && !data ? (
            <div className="flex justify-center py-12">
              <Spinner color="accent" size="lg" />
            </div>
          ) : null}

          {error && !data ? (
            <p className="text-danger text-sm">{error}</p>
          ) : null}

          {data && doc ? (
            <>
              <div className="flex flex-col gap-1">
                <h1 className="text-foreground text-xl font-semibold" id="incoming-document-title">
                  {doc.name}
                </h1>
                <p className="text-muted text-sm">
                  Статус документа: {doc.statusLabel ?? '—'}
                  {data.userRecipient?.statusLabel
                    ? ` · Ваш статус: ${data.userRecipient.statusLabel}`
                    : ''}
                  {doc.organization?.path ? ` · ${doc.organization.path}` : ''}
                </p>
              </div>

              {canChangeStatus && data.allowedRecipientStatuses.length > 0 ? (
                <div className="border-border bg-default/30 flex max-w-md flex-col gap-3 rounded-xl border p-4">
                  <Select
                    aria-label="Статус получателя"
                    placeholder="Выберите статус"
                    value={status}
                    onChange={(value: Key | null) => setStatus(value === null ? null : String(value))}
                  >
                    <Label>Изменить ваш статус</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {data.allowedRecipientStatuses.map((item) => (
                          <ListBox.Item key={item.value} id={item.value} textValue={item.label}>
                            {item.label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                  <Button
                    isDisabled={saving || !status}
                    variant="primary"
                    onPress={() => void handleSaveStatus()}
                  >
                    Сохранить статус
                  </Button>
                </div>
              ) : null}

              <DocumentInfoSection document={doc} />
              <DocumentParticipantsSection
                executors={data.executors}
                recipients={data.recipients}
              />
              <DocumentFilesSection />
              <DocumentCommentsSection />
            </>
          ) : null}
        </div>
      </div>

      {data && canChangeStatus ? (
        <DocumentStatusActionsBar
          allowedStatuses={data.allowedRecipientStatuses}
          currentStatus={status}
          disabled={!canChangeStatus}
          saving={saving}
          onSelectStatus={handleQuickStatus}
        />
      ) : null}
    </aside>
  );
}
