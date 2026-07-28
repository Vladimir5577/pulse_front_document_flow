'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import {
  createInventoryDevice,
  updateInventoryDevice,
} from '@/redux/inventory/inventoryDevicesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryDevice,
  InventoryDeviceInput,
  InventoryDeviceStatusValue,
  InventoryNomenclature,
} from '@/types/features/inventory';

import { NomenclaturePicker } from '../InventoryDocuments/NomenclaturePicker';
// Общие константы фичи живут в `index.tsx` (отдельный файл констант создавать нельзя);
// импорт используется только во время рендера, поэтому кольцевая зависимость безопасна.
import { DEVICE_STATUS_CHOICES } from './index';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[60vw] lg:max-w-[60vw]';

/** Пустую строку отдаём как `null` — так бэкенд очищает поле, а не хранит ''. */
function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export type DeviceFormSheetProps = {
  /** `null` — создание; иначе правка переданной карточки. */
  device: InventoryDevice | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Вызывается после успешного сохранения (id — для открытия карточки). */
  onSaved: (deviceId: number) => void;
};

/** Форма карточки устройства: создание (только ADMIN на бэке) и правка. */
export function DeviceFormSheet({ device, isOpen, onOpenChange, onSaved }: DeviceFormSheetProps) {
  const dispatch = useAppDispatch();
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isAdmin = roles.includes('ROLE_INVENTORY_ADMIN') || roles.includes('ROLE_ADMIN');

  const isEdit = device != null;

  const [name, setName] = useState('');
  const [nomenclature, setNomenclature] = useState<InventoryNomenclature | null>(null);
  const [inventoryNumber, setInventoryNumber] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [status, setStatus] = useState<InventoryDeviceStatusValue>('in_storage');
  const [manualLocation, setManualLocation] = useState('');
  const [note, setNote] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [hostname, setHostname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setName(device?.name ?? '');
    setNomenclature(device?.nomenclature ?? null);
    setInventoryNumber(device?.inventory_number ?? '');
    setSerialNumber(device?.serial_number ?? '');
    setStatus(device?.status.value ?? 'in_storage');
    setManualLocation(device?.manual_location ?? '');
    setNote(device?.note ?? '');
    setIpAddress(device?.ip_address ?? '');
    setMacAddress(device?.mac_address ?? '');
    setHostname(device?.hostname ?? '');
    setFormError(null);
  }, [device]);

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

  // Сетевые поля показываем, только когда они видны по роли: при создании их
  // заполняет администратор (создание — admin-only), при правке смотрим флаг карточки.
  // Без доступа поля ввода не рисуем вовсе, чтобы не провоцировать «дозаполнить» чужие данные.
  const networkEditable = device == null || device.network_visible;

  // Менять номенклатуру может только администратор; остальным показываем заблокированной.
  const nomenclatureDisabled = submitting || (isEdit && !isAdmin);

  const handleSubmit = async () => {
    if (name.trim() === '') {
      setFormError('Укажите название устройства.');
      return;
    }
    if (!isEdit && !nomenclature) {
      setFormError('Выберите номенклатуру — без неё карточку создать нельзя.');
      return;
    }
    setFormError(null);

    const input: InventoryDeviceInput = {
      name: name.trim(),
      inventory_number: nullable(inventoryNumber),
      serial_number: nullable(serialNumber),
      status,
      manual_location: nullable(manualLocation),
      note: nullable(note),
    };
    // Номенклатуру отправляем при создании и когда админ её поменял при правке.
    if (!isEdit) {
      input.nomenclature_id = nomenclature?.id;
    } else if (isAdmin && nomenclature && nomenclature.id !== device?.nomenclature?.id) {
      input.nomenclature_id = nomenclature.id;
    }
    if (networkEditable) {
      input.ip_address = nullable(ipAddress);
      input.mac_address = nullable(macAddress);
      input.hostname = nullable(hostname);
    }

    setSubmitting(true);
    try {
      const saved = isEdit
        ? await dispatch(updateInventoryDevice(device.id, input))
        : await dispatch(createInventoryDevice(input));

      toast.success(isEdit ? 'Карточка устройства сохранена' : 'Устройство создано');
      onOpenChange(false);
      onSaved(saved.id);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage) — форму оставляем открытой.
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = (key: Key | null) => {
    if (key != null) {
      setStatus(String(key) as InventoryDeviceStatusValue);
    }
  };

  return (
    <Sheet
      isDismissable={!submitting}
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (!submitting) {
          onOpenChange(open);
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={submitting}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  {isEdit ? `Правка: ${device.name}` : 'Новое устройство'}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="flex w-full flex-col gap-4">
                <TextField className="w-full" name="device-name">
                  <Label>Название *</Label>
                  <Input
                    aria-label="Название устройства"
                    disabled={submitting}
                    value={name}
                    variant="secondary"
                    onChange={(event) => setName(event.target.value)}
                  />
                </TextField>

                <div className="flex flex-col gap-1">
                  <span className="text-muted text-xs">
                    Номенклатура{isEdit ? '' : ' *'}
                  </span>
                  <NomenclaturePicker
                    disabled={nomenclatureDisabled}
                    selected={nomenclature}
                    onSelect={setNomenclature}
                  />
                  {isEdit && !isAdmin ? (
                    <p className="text-muted text-xs">
                      Менять номенклатуру может только администратор инвентаризации.
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField className="w-full" name="inventory-number">
                    <Label>Инвентарный №</Label>
                    <Input
                      aria-label="Инвентарный номер"
                      disabled={submitting}
                      value={inventoryNumber}
                      variant="secondary"
                      onChange={(event) => setInventoryNumber(event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full" name="serial-number">
                    <Label>Серийный №</Label>
                    <Input
                      aria-label="Серийный номер"
                      disabled={submitting}
                      value={serialNumber}
                      variant="secondary"
                      onChange={(event) => setSerialNumber(event.target.value)}
                    />
                  </TextField>
                </div>

                <Select
                  aria-label="Статус устройства"
                  className="w-full"
                  isDisabled={submitting}
                  value={status}
                  onChange={handleStatusChange}
                >
                  <Label>Статус</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {DEVICE_STATUS_CHOICES.map((choice) => (
                        <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                          {choice.label}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                <TextField className="w-full" name="manual-location">
                  <Label>Размещение (указано вручную)</Label>
                  <Input
                    aria-label="Размещение вручную"
                    disabled={submitting}
                    placeholder="Например: каб. 214, за стойкой"
                    value={manualLocation}
                    variant="secondary"
                    onChange={(event) => setManualLocation(event.target.value)}
                  />
                </TextField>
                <p className="text-muted -mt-3 text-xs">
                  Показывается, только когда по устройству ещё нет движений; дальше размещение
                  считается по журналу движений.
                </p>

                {networkEditable ? (
                  <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
                    <legend className="text-muted px-1 text-xs font-semibold uppercase tracking-wide">
                      Сеть
                    </legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <TextField className="w-full" name="ip-address">
                        <Label>IP-адрес</Label>
                        <Input
                          aria-label="IP-адрес"
                          disabled={submitting}
                          value={ipAddress}
                          variant="secondary"
                          onChange={(event) => setIpAddress(event.target.value)}
                        />
                      </TextField>
                      <TextField className="w-full" name="mac-address">
                        <Label>MAC-адрес</Label>
                        <Input
                          aria-label="MAC-адрес"
                          disabled={submitting}
                          value={macAddress}
                          variant="secondary"
                          onChange={(event) => setMacAddress(event.target.value)}
                        />
                      </TextField>
                      <TextField className="w-full" name="hostname">
                        <Label>Имя хоста</Label>
                        <Input
                          aria-label="Имя хоста"
                          disabled={submitting}
                          value={hostname}
                          variant="secondary"
                          onChange={(event) => setHostname(event.target.value)}
                        />
                      </TextField>
                    </div>
                  </fieldset>
                ) : null}

                <TextField className="w-full" name="note">
                  <Label>Примечание</Label>
                  <TextArea
                    aria-label="Примечание"
                    disabled={submitting}
                    rows={2}
                    value={note}
                    variant="secondary"
                    onChange={(event) => setNote(event.target.value)}
                  />
                </TextField>

                {formError ? (
                  <p className="text-danger text-sm" role="alert">
                    {formError}
                  </p>
                ) : null}
              </div>
            </Sheet.Body>

            <Sheet.Footer className="flex shrink-0 flex-col gap-2 border-t border-separator px-4 py-4 sm:flex-row sm:justify-end sm:px-6">
              <Button
                className="w-full sm:w-auto"
                isDisabled={submitting}
                type="button"
                variant="tertiary"
                onPress={() => onOpenChange(false)}
              >
                Отмена
              </Button>
              <Button
                className="w-full sm:w-auto"
                isDisabled={submitting}
                type="button"
                variant="primary"
                onPress={() => void handleSubmit()}
              >
                {submitting ? <Spinner size="sm" color="accent" /> : null}
                {isEdit ? 'Сохранить' : 'Создать устройство'}
              </Button>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
