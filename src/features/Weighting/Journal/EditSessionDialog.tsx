'use client';

import { Button, Input, Label, ListBox, Modal, Select, Spinner, TextField } from '@heroui/react';
import type { Key } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingSession } from '@/types/features/weighing';

import { useDictionaryOptions, type DictionaryOption } from '../Operator/useDictionaryOptions';
import { updateWeighingSession } from './sessionApi';

interface EditSessionDialogProps {
  session: WeighingSession | null;
  onClose: () => void;
  onSaved: (session: WeighingSession) => void;
}

interface EditForm {
  transportNumber: string;
  trailerNumber: string;
  driverName: string;
  cargoId: string;
  counterpartyId: string;
  carrierId: string;
  storageId: string;
  operationTypeId: string;
  firstWeightKg: string;
  secondWeightKg: string;
  firstMeasuredAt: string;
  secondMeasuredAt: string;
}

function toLocalInput(value: string | null): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function idValue(value: number | null): string {
  return value === null ? '0' : String(value);
}

function DictionarySelect({
  label,
  value,
  options,
  loading,
  onChange,
}: {
  label: string;
  value: string;
  options: DictionaryOption[];
  loading: boolean;
  onChange: (next: string) => void;
}) {
  return (
    <Select
      aria-label={label}
      className="w-full"
      value={value}
      onChange={(next: Key | null) => onChange(next ? String(next) : '0')}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id="0" textValue="—">
            —
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
      {loading ? <span className="text-muted text-[11px]">Загрузка…</span> : null}
    </Select>
  );
}

export function EditSessionDialog({ session, onClose, onSaved }: EditSessionDialogProps) {
  const [form, setForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);

  const cargo = useDictionaryOptions('cargo');
  const counterparty = useDictionaryOptions('counterparty');
  const carrier = useDictionaryOptions('carrier');
  const storage = useDictionaryOptions('storage');
  const operationType = useDictionaryOptions('operationType');

  useEffect(() => {
    if (!session) {
      setForm(null);
      return;
    }
    setForm({
      transportNumber: session.transportNumber,
      trailerNumber: session.trailerNumber,
      driverName: session.driverName,
      cargoId: idValue(session.cargoId),
      counterpartyId: idValue(session.counterpartyId),
      carrierId: idValue(session.carrierId),
      storageId: idValue(session.storageId),
      operationTypeId: idValue(session.operationTypeId),
      firstWeightKg: String(session.firstWeightKg),
      secondWeightKg: session.secondWeightKg === null ? '' : String(session.secondWeightKg),
      firstMeasuredAt: toLocalInput(session.firstMeasuredAt),
      secondMeasuredAt: toLocalInput(session.secondMeasuredAt),
    });
  }, [session]);

  const update = (key: keyof EditForm, value: string) => {
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
  };

  const handleSave = async () => {
    if (!session || !form) {
      return;
    }
    if (!form.transportNumber.trim()) {
      toast.error('Укажите номер транспортного средства');
      return;
    }

    const firstWeight = Number(form.firstWeightKg.replace(',', '.'));
    const secondWeight = form.secondWeightKg
      ? Number(form.secondWeightKg.replace(',', '.'))
      : null;

    if (!Number.isFinite(firstWeight)) {
      toast.error('Некорректный вес первого взвешивания');
      return;
    }
    if (session.status === 'closed' && (secondWeight === null || !Number.isFinite(secondWeight))) {
      toast.error('Укажите вес второго взвешивания');
      return;
    }
    if (session.status === 'closed' && !form.secondMeasuredAt) {
      toast.error('Укажите дату второго взвешивания');
      return;
    }
    if (!form.firstMeasuredAt) {
      toast.error('Укажите дату первого взвешивания');
      return;
    }

    setSaving(true);
    try {
      const saved = await updateWeighingSession(session.id, {
        transportNumber: form.transportNumber.trim(),
        trailerNumber: form.trailerNumber.trim(),
        driverName: form.driverName.trim(),
        cargoId: Number(form.cargoId) || null,
        counterpartyId: Number(form.counterpartyId) || null,
        carrierId: Number(form.carrierId) || null,
        storageId: Number(form.storageId) || null,
        operationTypeId: Number(form.operationTypeId) || null,
        firstWeightKg: firstWeight,
        secondWeightKg: session.status === 'closed' ? secondWeight : null,
        firstMeasuredAt: new Date(form.firstMeasuredAt).toISOString(),
        secondMeasuredAt:
          session.status === 'closed' && form.secondMeasuredAt
            ? new Date(form.secondMeasuredAt).toISOString()
            : null,
      });
      toast.success('Рейс обновлён');
      onSaved(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить рейс');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={session !== null}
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
                Редактирование рейса
                {session ? (
                  <span className="text-muted ml-2 text-sm font-normal">№{session.id}</span>
                ) : null}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {!form ? (
                <div className="flex justify-center py-10">
                  <Spinner color="accent" />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField className="w-full">
                    <Label>Транспорт *</Label>
                    <Input
                      fullWidth
                      value={form.transportNumber}
                      onChange={(event) => update('transportNumber', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Прицеп</Label>
                    <Input
                      fullWidth
                      value={form.trailerNumber}
                      onChange={(event) => update('trailerNumber', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Водитель</Label>
                    <Input
                      fullWidth
                      value={form.driverName}
                      onChange={(event) => update('driverName', event.target.value)}
                    />
                  </TextField>
                  <DictionarySelect
                    label="Тип операции"
                    loading={operationType.loading}
                    options={operationType.options}
                    value={form.operationTypeId}
                    onChange={(next) => update('operationTypeId', next)}
                  />
                  <DictionarySelect
                    label="Груз"
                    loading={cargo.loading}
                    options={cargo.options}
                    value={form.cargoId}
                    onChange={(next) => update('cargoId', next)}
                  />
                  <DictionarySelect
                    label="Контрагент"
                    loading={counterparty.loading}
                    options={counterparty.options}
                    value={form.counterpartyId}
                    onChange={(next) => update('counterpartyId', next)}
                  />
                  <DictionarySelect
                    label="Перевозчик"
                    loading={carrier.loading}
                    options={carrier.options}
                    value={form.carrierId}
                    onChange={(next) => update('carrierId', next)}
                  />
                  <DictionarySelect
                    label="Склад"
                    loading={storage.loading}
                    options={storage.options}
                    value={form.storageId}
                    onChange={(next) => update('storageId', next)}
                  />

                  <TextField className="w-full">
                    <Label>Вес 1-го взвешивания, кг</Label>
                    <Input
                      fullWidth
                      inputMode="decimal"
                      value={form.firstWeightKg}
                      onChange={(event) => update('firstWeightKg', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Вес 2-го взвешивания, кг</Label>
                    <Input
                      fullWidth
                      disabled={session?.status !== 'closed'}
                      inputMode="decimal"
                      value={form.secondWeightKg}
                      onChange={(event) => update('secondWeightKg', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Дата и время 1-го</Label>
                    <Input
                      fullWidth
                      type="datetime-local"
                      value={form.firstMeasuredAt}
                      onChange={(event) => update('firstMeasuredAt', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Дата и время 2-го</Label>
                    <Input
                      fullWidth
                      type="datetime-local"
                      disabled={session?.status !== 'closed'}
                      value={form.secondMeasuredAt}
                      onChange={(event) => update('secondMeasuredAt', event.target.value)}
                    />
                  </TextField>
                </div>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button isDisabled={!form || saving} onPress={() => void handleSave()}>
                {saving ? <Spinner color="current" size="sm" /> : null}
                Сохранить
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
