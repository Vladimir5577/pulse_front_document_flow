'use client';

import type { Key } from '@heroui/react';
import { useEffect, useState } from 'react';
import { Button, Label, ListBox, Select, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { BackLink } from '@/components/BackLink';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetIncomingDetail } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchIncomingDocument,
  updateIncomingRecipientStatus,
} from '@/redux/documentsFlow/documentsFlowThunk';

type IncomingDocumentViewProps = {
  id: number;
};

export default function IncomingDocumentView({ id }: IncomingDocumentViewProps) {
  const dispatch = useAppDispatch();
  const { data, loading, error } = useAppSelector((state) => state.documentsFlow.incomingDetail);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void dispatch(fetchIncomingDocument(id));
    return () => {
      dispatch(resetIncomingDetail());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (data?.userRecipient?.status) {
      setStatus(data.userRecipient.status);
    }
  }, [data]);

  const canChangeStatus = data?.permissions.canChangeRecipientStatus ?? false;

  const handleSaveStatus = async () => {
    if (!status || !canChangeStatus) return;
    setSaving(true);
    try {
      await dispatch(updateIncomingRecipientStatus(id, { status }));
      toast.success('Статус обновлён');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <BackLink href="/document-in" title="К списку входящих" />
        <p className="text-danger text-sm">{error ?? 'Документ не найден'}</p>
      </div>
    );
  }

  const doc = data.document;

  return (
    <div className="flex flex-col gap-4 p-4">
      <BackLink href="/document-in" title="К списку входящих" />

      <h1 className="text-xl font-semibold">{doc?.name ?? 'Документ'}</h1>

      <Widget className="flex flex-col gap-4 p-4">
        <p className="text-muted text-sm">
          Статус документа: {doc?.statusLabel ?? '—'}
          {data.userRecipient?.statusLabel
            ? ` · Ваш статус: ${data.userRecipient.statusLabel}`
            : ''}
          {doc?.organization?.path ? ` · ${doc.organization.path}` : ''}
        </p>
        {doc?.description ? <p className="text-sm">{doc.description}</p> : null}

        {canChangeStatus && data.allowedRecipientStatuses.length > 0 ? (
          <div className="flex max-w-md flex-col gap-3">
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
            <Button isDisabled={saving || !status} variant="primary" onPress={() => void handleSaveStatus()}>
              Сохранить статус
            </Button>
          </div>
        ) : (
          <p className="text-muted text-sm">Изменение статуса недоступно</p>
        )}
      </Widget>
    </div>
  );
}
