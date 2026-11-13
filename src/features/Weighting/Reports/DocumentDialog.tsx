'use client';

import { Button, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import type { WeighingDocumentKind } from '@/types/features/weighing';

import {
  buildReportUrl,
  fetchSessionDocument,
  saveSessionDocument,
  type WeighingSessionDocument,
} from './reportsApi';

export interface DocumentPreviewRequest {
  url: string;
  filename: string;
  title: string;
}

interface DocumentDialogProps {
  sessionId: number | null;
  kind: WeighingDocumentKind | null;
  onClose: () => void;
  onPreview: (request: DocumentPreviewRequest) => void;
}

interface DocumentField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date';
}

const TTN_FIELDS: DocumentField[] = [
  { key: 'ttnNumber', label: '№ ТТН' },
  { key: 'dogovor', label: 'Договор' },
  { key: 'putevka', label: 'Путевой лист / путёвка' },
  { key: 'customerOrganization', label: 'Заказчик (владелец)' },
  { key: 'shipperOrganization', label: 'Грузоотправитель' },
  { key: 'consigneeOrganization', label: 'Грузополучатель' },
  { key: 'payerOrganization', label: 'Плательщик' },
  { key: 'carrierOrganization', label: 'Перевозчик' },
  { key: 'loadPoint', label: 'Пункт погрузки' },
  { key: 'uploadPoint', label: 'Пункт разгрузки' },
  { key: 'cargoReleaseName', label: 'Груз отпустил (ФИО)' },
  { key: 'accountantName', label: 'Главный бухгалтер' },
  { key: 'cargoPickUpName', label: 'Груз принял (ФИО)' },
  { key: 'priceCargo', label: 'Цена груза, руб./т', type: 'number' },
  { key: 'priceTransportation', label: 'Стоимость перевозки, руб.', type: 'number' },
  { key: 'distance', label: 'Расстояние, км', type: 'number' },
];

const TORG12_FIELDS: DocumentField[] = [
  { key: 'name', label: '№ документа' },
  { key: 'date', label: 'Дата', type: 'date' },
  { key: 'providerOrgName', label: 'Поставщик' },
  { key: 'consigneeOrgName', label: 'Грузополучатель' },
  { key: 'structName', label: 'Структурное подразделение' },
  { key: 'foundation', label: 'Основание' },
  { key: 'nds', label: 'НДС, %', type: 'number' },
  { key: 'cargoReleaseName', label: 'Отпуск груза разрешил (ФИО)' },
  { key: 'accountantName', label: 'Главный бухгалтер' },
  { key: 'cargoPickUpName', label: 'Груз принял (ФИО)' },
  { key: 'consigneeName', label: 'Груз получил (ФИО)' },
  { key: 'proxyName', label: 'Доверенность №' },
  { key: 'proxyDate', label: 'Доверенность от', type: 'date' },
  { key: 'proxyGivenBy', label: 'Доверенность выдана' },
];

const INVOICE_FIELDS: DocumentField[] = [
  { key: 'name', label: '№ документа' },
  { key: 'date', label: 'Дата', type: 'date' },
  { key: 'nds', label: 'НДС, %', type: 'number' },
  { key: 'documentName', label: 'Платёжно-расчётный документ' },
  { key: 'chiefName', label: 'Руководитель' },
  { key: 'accountantName', label: 'Главный бухгалтер' },
  { key: 'businessmanName', label: 'Индивидуальный предприниматель' },
  { key: 'regIpCertificate', label: 'Свидетельство ИП' },
];

const KIND_TITLE: Record<WeighingDocumentKind, string> = {
  ttn: 'Реквизиты ТТН',
  torg12: 'Реквизиты ТОРГ-12',
  invoice: 'Реквизиты счёта-фактуры',
};

function fieldsFor(kind: WeighingDocumentKind | null): DocumentField[] {
  if (kind === 'torg12') {
    return TORG12_FIELDS;
  }
  if (kind === 'invoice') {
    return INVOICE_FIELDS;
  }
  return TTN_FIELDS;
}

function toForm(document: WeighingSessionDocument, fields: DocumentField[]): Record<string, string> {
  const values: Record<string, string> = {};
  const source = document as unknown as Record<string, unknown>;
  for (const field of fields) {
    const value = source[field.key];
    values[field.key] = value === null || value === undefined ? '' : String(value);
  }
  return values;
}

export function DocumentDialog({ sessionId, kind, onClose, onPreview }: DocumentDialogProps) {
  const [document, setDocument] = useState<WeighingSessionDocument | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = sessionId !== null && kind !== null;
  const fields = fieldsFor(kind);

  useEffect(() => {
    if (!open || sessionId === null || kind === null) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setDocument(null);

    fetchSessionDocument(sessionId, kind)
      .then((payload) => {
        if (cancelled) {
          return;
        }
        setDocument(payload);
        setForm(toForm(payload, fieldsFor(kind)));
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return;
        }
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить реквизиты');
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, sessionId, kind]);

  const setField = (key: string, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handlePreview = () => {
    if (sessionId === null || kind === null) {
      return;
    }

    onPreview({
      url: buildReportUrl(kind, { sessionId }),
      filename: `${kind}-${sessionId}.html`,
      title: `${KIND_TITLE[kind]} · рейс №${sessionId}`,
    });
    onClose();
  };

  const handleSave = async () => {
    if (sessionId === null || kind === null || document === null) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const payload: Record<string, unknown> = { ...document };
      for (const field of fields) {
        const value = form[field.key] ?? '';
        payload[field.key] = field.type === 'number' ? Number(value || 0) : value;
      }

      await saveSessionDocument(sessionId, kind, payload);
      handlePreview();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить реквизиты');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-3xl">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>
                {kind ? KIND_TITLE[kind] : 'Реквизиты документа'}
                {sessionId !== null ? (
                  <span className="text-muted ml-2 text-sm font-normal">рейс №{sessionId}</span>
                ) : null}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {loading ? (
                <div className="flex justify-center py-10">
                  <Spinner color="accent" />
                </div>
              ) : error ? (
                <p className="text-danger text-sm">{error}</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {fields.map((field) => (
                    <TextField key={field.key} className="w-full">
                      <Label>{field.label}</Label>
                      <Input
                        fullWidth
                        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                        value={form[field.key] ?? ''}
                        onChange={(event) => setField(field.key, event.target.value)}
                      />
                    </TextField>
                  ))}
                </div>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button
                isDisabled={loading || sessionId === null || kind === null}
                variant="secondary"
                onPress={() => handlePreview()}
              >
                Открыть бланк
              </Button>
              <Button isDisabled={loading || saving || document === null} onPress={() => void handleSave()}>
                {saving ? <Spinner color="current" size="sm" /> : null}
                Сохранить и открыть
              </Button>
              <Button variant="tertiary" onPress={onClose}>
                Отмена
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
