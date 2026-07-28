'use client';

import { Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, Table, TextArea, TextField } from '@heroui/react';
import { useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { TableCommon } from '@/components/TableCommon';
import { formatDateHumanized, formatDateTime } from '@/lib/utils';
import { selectInventoryDevices } from '@/redux/inventory/inventoryDevicesSlice';
import {
  createInventoryDeviceRepair,
  deleteInventoryDeviceRepair,
  updateInventoryDeviceRepair,
} from '@/redux/inventory/inventoryDevicesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryDevice,
  InventoryDeviceRepair,
  InventoryDeviceRepairInput,
} from '@/types/features/inventory';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

type RepairFormState = {
  repairDate: string;
  description: string;
  cost: string;
  performedBy: string;
};

const EMPTY_FORM: RepairFormState = {
  repairDate: todayIsoDate(),
  description: '',
  cost: '',
  performedBy: '',
};

export type DeviceRepairsTabProps = {
  device: InventoryDevice;
};

/** Вкладка «Ремонты»: таблица, добавление, правка, удаление с подтверждением. */
export function DeviceRepairsTab({ device }: DeviceRepairsTabProps) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const repairs = useAppSelector((state) => selectInventoryDevices(state).current.repairs);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryDeviceRepair | null>(null);
  const [form, setForm] = useState<RepairFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateForm = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (repair: InventoryDeviceRepair) => {
    setEditing(repair);
    setForm({
      repairDate: repair.repair_date ?? todayIsoDate(),
      description: repair.description,
      cost: repair.cost ?? '',
      performedBy: repair.performed_by ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (form.description.trim() === '') {
      setFormError('Опишите, что было сделано.');
      return;
    }
    if (form.repairDate === '') {
      setFormError('Укажите дату ремонта.');
      return;
    }
    setFormError(null);

    // Стоимость — decimal СТРОКОЙ: к number не приводим, чтобы не потерять копейки.
    const input: InventoryDeviceRepairInput = {
      repair_date: form.repairDate,
      description: form.description.trim(),
      cost: form.cost.trim() === '' ? null : form.cost.trim(),
      performed_by: form.performedBy.trim() === '' ? null : form.performedBy.trim(),
    };

    setSubmitting(true);
    try {
      if (editing) {
        await dispatch(updateInventoryDeviceRepair(editing.id, device.id, input));
      } else {
        await dispatch(createInventoryDeviceRepair(device.id, input));
      }
      setFormOpen(false);
      setEditing(null);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage) — форму оставляем открытой.
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (repair: InventoryDeviceRepair) => {
    const approved = await confirm({
      title: 'Удалить запись о ремонте?',
      message: 'Запись будет удалена без возможности восстановления.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!approved) {
      return;
    }
    try {
      await dispatch(deleteInventoryDeviceRepair(repair.id, device.id));
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    }
  };

  return (
    <div className="flex w-full flex-col gap-4">
      {repairs.length === 0 ? (
        <p className="text-muted text-sm">Ремонтов пока не было.</p>
      ) : (
        <TableCommon ariaLabel="Ремонты устройства" contentClassName="min-w-[720px]">
          <Table.Header>
            <Table.Column isRowHeader className="w-[12%]">
              Дата
            </Table.Column>
            <Table.Column className="w-[34%]">Описание</Table.Column>
            <Table.Column className="w-[12%]">Стоимость</Table.Column>
            <Table.Column className="w-[16%]">Исполнитель</Table.Column>
            <Table.Column className="w-[16%]">Кто внёс</Table.Column>
            <Table.Column className="w-[10%]">{''}</Table.Column>
          </Table.Header>
          <Table.Body>
            {repairs.map((repair, index) => (
              <Table.Row
                key={repair.id}
                id={String(repair.id)}
                className={index === repairs.length - 1 ? '[&_td]:border-b-0' : ''}
              >
                <Table.Cell className="align-top">
                  <span className="text-muted text-sm whitespace-nowrap">
                    {formatDateHumanized(repair.repair_date)}
                  </span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-sm">{repair.description}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-sm tabular-nums">{repair.cost ?? '—'}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-muted text-sm">{repair.performed_by ?? '—'}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-muted text-sm">
                    {repair.created_by?.fullName ?? '—'}
                  </span>
                  {repair.created_at ? (
                    <span className="text-muted block text-xs">
                      {formatDateTime(repair.created_at)}
                    </span>
                  ) : null}
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="flex items-center gap-1">
                    <Button
                      isIconOnly
                      aria-label="Изменить ремонт"
                      size="sm"
                      variant="ghost"
                      onPress={() => openEditForm(repair)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      isIconOnly
                      aria-label="Удалить ремонт"
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleDelete(repair)}
                    >
                      <TrashBin className="text-danger size-4" />
                    </Button>
                  </span>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </TableCommon>
      )}

      {formOpen ? (
        <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
          <legend className="text-muted px-1 text-xs font-semibold uppercase tracking-wide">
            {editing ? 'Правка ремонта' : 'Новый ремонт'}
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TextField className="w-full" name="repair-date">
              <Label>Дата ремонта *</Label>
              <Input
                aria-label="Дата ремонта"
                disabled={submitting}
                type="date"
                value={form.repairDate}
                variant="secondary"
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, repairDate: event.target.value }))
                }
              />
            </TextField>
            <TextField className="w-full" name="repair-cost">
              <Label>Стоимость</Label>
              <Input
                aria-label="Стоимость"
                disabled={submitting}
                inputMode="decimal"
                placeholder="0.00"
                value={form.cost}
                variant="secondary"
                onChange={(event) => setForm((prev) => ({ ...prev, cost: event.target.value }))}
              />
            </TextField>
            <TextField className="w-full" name="repair-performed-by">
              <Label>Исполнитель</Label>
              <Input
                aria-label="Исполнитель"
                disabled={submitting}
                placeholder="Сервисная организация или ФИО"
                value={form.performedBy}
                variant="secondary"
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, performedBy: event.target.value }))
                }
              />
            </TextField>
          </div>
          <TextField className="w-full" name="repair-description">
            <Label>Описание *</Label>
            <TextArea
              aria-label="Описание ремонта"
              disabled={submitting}
              rows={2}
              value={form.description}
              variant="secondary"
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
            />
          </TextField>

          {formError ? (
            <p className="text-danger text-sm" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              isDisabled={submitting}
              type="button"
              variant="tertiary"
              onPress={() => setFormOpen(false)}
            >
              Отмена
            </Button>
            <Button
              isDisabled={submitting}
              type="button"
              variant="primary"
              onPress={() => void handleSubmit()}
            >
              {submitting ? <Spinner size="sm" color="accent" /> : null}
              {editing ? 'Сохранить' : 'Добавить'}
            </Button>
          </div>
        </fieldset>
      ) : (
        <div>
          <Button size="sm" variant="secondary" onPress={openCreateForm}>
            <Plus className="size-4" />
            Добавить ремонт
          </Button>
        </div>
      )}
    </div>
  );
}
