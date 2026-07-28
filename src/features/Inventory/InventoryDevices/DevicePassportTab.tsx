'use client';

import { CircleInfo, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';

import { useConfirm } from '@/components/Dialog';
import { formatDateHumanized, formatDateTime } from '@/lib/utils';
import { deleteInventoryDevice } from '@/redux/inventory/inventoryDevicesThunk';
import { useAppDispatch } from '@/redux/hooks';
import type { InventoryDevice } from '@/types/features/inventory';

function Requisite({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-foreground text-sm">{value}</span>
    </div>
  );
}

/**
 * Размещение — вычисляемое, не хранимое: показываем по источнику.
 * `manual_location` — только пометка на случай отсутствия движений, выдавать её
 * за фактическое размещение, когда журнал уже есть, нельзя.
 */
function LocationBlock({ device }: { device: InventoryDevice }) {
  const location = device.location;

  if (!location || location.source === 'unknown') {
    return (
      <section className="flex flex-col gap-2">
        <h3 className="text-foreground text-sm font-semibold">Размещение</h3>
        <p className="text-muted text-sm">Размещение не определено.</p>
      </section>
    );
  }

  if (location.source === 'manual') {
    return (
      <section className="flex flex-col gap-2">
        <h3 className="text-foreground text-sm font-semibold">Размещение</h3>
        <p className="text-foreground text-sm">{device.manual_location ?? '—'}</p>
        <p className="text-muted text-xs">
          Указано вручную — движений по устройству ещё не было.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-foreground text-sm font-semibold">Размещение</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Requisite
          label="Держатель"
          value={
            location.holder
              ? `${location.holder.name}${location.holder.type === 'warehouse' ? ' (склад)' : ''}`
              : '—'
          }
        />
        <Requisite label="Кабинет" value={location.room?.name ?? '—'} />
        <Requisite
          label="По движению от"
          value={location.operation_date ? formatDateHumanized(location.operation_date) : '—'}
        />
      </div>
    </section>
  );
}

/**
 * Сетевые поля режутся по ролям: `null` при `network_visible === false` означает
 * «нет доступа», а не «не заполнено». Прочерк тут вводит в заблуждение, поэтому
 * вместо полей — одна честная строка.
 */
function NetworkBlock({ device }: { device: InventoryDevice }) {
  if (!device.network_visible) {
    return (
      <section className="flex flex-col gap-2">
        <h3 className="text-foreground text-sm font-semibold">Сеть</h3>
        <p className="text-muted flex items-start gap-2 text-sm">
          <CircleInfo className="mt-0.5 size-4 shrink-0" />
          Сетевые данные доступны администратору и МОЛу своего контура.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-foreground text-sm font-semibold">Сеть</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Requisite label="IP-адрес" value={device.ip_address ?? '—'} />
        <Requisite label="MAC-адрес" value={device.mac_address ?? '—'} />
        <Requisite label="Имя хоста" value={device.hostname ?? '—'} />
      </div>
    </section>
  );
}

export type DevicePassportTabProps = {
  device: InventoryDevice;
  isAdmin: boolean;
  onEdit: () => void;
  onDeleted: () => void;
};

/** Вкладка «Паспорт»: реквизиты, размещение, сеть, действия с карточкой. */
export function DevicePassportTab({ device, isAdmin, onEdit, onDeleted }: DevicePassportTabProps) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();

  const handleDelete = async () => {
    const approved = await confirm({
      title: 'Удалить устройство?',
      message:
        'Карточка будет удалена (мягкое удаление). Журнал просмотров доступов сохранится для аудита.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!approved) {
      return;
    }
    try {
      await dispatch(deleteInventoryDevice(device.id));
      onDeleted();
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Requisite label="Название" value={device.name} />
        <Requisite label="Номенклатура" value={device.nomenclature?.name ?? '—'} />
        <Requisite label="Статус" value={device.status.label} />
        <Requisite label="Инвентарный №" value={device.inventory_number ?? '—'} />
        <Requisite label="Серийный №" value={device.serial_number ?? '—'} />
        <Requisite label="Создана" value={formatDateTime(device.created_at)} />
        <Requisite label="Обновлена" value={formatDateTime(device.updated_at)} />
      </section>

      {device.note ? <p className="text-muted text-sm">Примечание: {device.note}</p> : null}

      <LocationBlock device={device} />
      <NetworkBlock device={device} />

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {isAdmin ? (
          <Button type="button" variant="tertiary" onPress={() => void handleDelete()}>
            <TrashBin className="size-4" />
            Удалить
          </Button>
        ) : null}
        <Button type="button" variant="primary" onPress={onEdit}>
          <Pencil className="size-4" />
          Редактировать
        </Button>
      </div>
    </div>
  );
}
