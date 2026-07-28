'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Spinner, Tabs } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { HistoryPanel } from '@/features/Inventory/InventoryHistory/HistoryPanel';
import { INVENTORY_HISTORY_ENTITY } from '@/features/Inventory/inventoryApi';
import {
  clearInventoryDeviceCurrent,
  selectInventoryDevices,
} from '@/redux/inventory/inventoryDevicesSlice';
import {
  fetchInventoryCredentialViewLog,
  fetchInventoryDevice,
  fetchInventoryDeviceConsumption,
  fetchInventoryDeviceCredentials,
  fetchInventoryDeviceMovements,
  fetchInventoryDeviceRepairs,
  fetchInventoryDevices,
} from '@/redux/inventory/inventoryDevicesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { InventoryDevice } from '@/types/features/inventory';

import { DeviceCredentialsTab } from './DeviceCredentialsTab';
import { DeviceFormSheet } from './DeviceFormSheet';
import { DeviceMovementsTab } from './DeviceMovementsTab';
import { DevicePassportTab } from './DevicePassportTab';
import { DeviceRepairsTab } from './DeviceRepairsTab';
// Константы фичи живут в `index.tsx` — см. комментарий в DeviceFormSheet.
import { DEVICE_STATUS_CHIP_COLORS } from './index';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';

type DeviceTabId =
  | 'passport'
  | 'credentials'
  | 'repairs'
  | 'consumption'
  | 'movements'
  | 'history'
  | 'viewLog';

export type DeviceDetailSheetProps = {
  deviceId: number | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Карточка устройства со вкладками; данные вкладок грузятся лениво при первом открытии. */
export function DeviceDetailSheet({ deviceId, isOpen, onOpenChange }: DeviceDetailSheetProps) {
  const dispatch = useAppDispatch();
  const { device, loading, error } = useAppSelector(
    (state) => selectInventoryDevices(state).current,
  );
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isAdmin = roles.includes('ROLE_INVENTORY_ADMIN') || roles.includes('ROLE_ADMIN');

  const [selectedTab, setSelectedTab] = useState<DeviceTabId>('passport');
  // Какие вкладки уже грузились для текущей карточки — повторно не дёргаем API.
  const [loadedTabs, setLoadedTabs] = useState<ReadonlySet<DeviceTabId>>(new Set(['passport']));
  const [isEditOpen, setIsEditOpen] = useState(false);

  useEffect(() => {
    if (isOpen && deviceId != null) {
      setSelectedTab('passport');
      setLoadedTabs(new Set(['passport']));
      void dispatch(fetchInventoryDevice(deviceId)).catch(() => {
        // Ошибка уже показана toast-ом в apiFetch.
      });
    }
    if (!isOpen) {
      dispatch(clearInventoryDeviceCurrent());
    }
  }, [dispatch, deviceId, isOpen]);

  const loadTab = useCallback(
    (tab: DeviceTabId) => {
      if (deviceId == null || loadedTabs.has(tab)) {
        return;
      }
      setLoadedTabs((prev) => new Set(prev).add(tab));
      switch (tab) {
        case 'credentials':
          // Список доступов отдаётся только администратору — остальным не ходим в API.
          if (isAdmin) {
            void dispatch(fetchInventoryDeviceCredentials(deviceId)).catch(() => {});
          }
          break;
        case 'repairs':
          void dispatch(fetchInventoryDeviceRepairs(deviceId)).catch(() => {});
          break;
        case 'consumption':
          void dispatch(fetchInventoryDeviceConsumption(deviceId)).catch(() => {});
          break;
        case 'movements':
          void dispatch(fetchInventoryDeviceMovements(deviceId)).catch(() => {});
          break;
        case 'viewLog':
          // Именно по этому устройству: без device_id вкладка показывала бы просмотры
          // по всем устройствам сразу.
          void dispatch(fetchInventoryCredentialViewLog({ deviceId })).catch(() => {});
          break;
        default:
          break;
      }
    },
    [dispatch, deviceId, isAdmin, loadedTabs],
  );

  const handleTabChange = useCallback(
    (key: Key) => {
      const tab = String(key) as DeviceTabId;
      setSelectedTab(tab);
      loadTab(tab);
    },
    [loadTab],
  );

  const handleEditSaved = useCallback(
    (_savedId: number) => {
      // Карточку в стейте уже обновил updateInventoryDevice; реестр перечитываем,
      // потому что правка могла поменять колонки списка (статус, номенклатуру).
      void dispatch(fetchInventoryDevices());
    },
    [dispatch],
  );

  const handleDeleted = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const renderTabs = (current: InventoryDevice) => (
    <Tabs
      className="w-full"
      selectedKey={selectedTab}
      variant="secondary"
      onSelectionChange={handleTabChange}
    >
      <Tabs.ListContainer className="px-0">
        <Tabs.List aria-label="Разделы карточки устройства">
          <Tabs.Tab id="passport">
            Паспорт
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="credentials">
            Доступы
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="repairs">
            Ремонты
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="consumption">
            Расход материалов
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="movements">
            Движения
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="history">
            Журнал изменений
            <Tabs.Indicator />
          </Tabs.Tab>
          {isAdmin ? (
            <Tabs.Tab id="viewLog">
              Журнал доступов
              <Tabs.Indicator />
            </Tabs.Tab>
          ) : null}
        </Tabs.List>
      </Tabs.ListContainer>

      <Tabs.Panel className="pt-5" id="passport">
        <DevicePassportTab
          device={current}
          isAdmin={isAdmin}
          onDeleted={handleDeleted}
          onEdit={() => setIsEditOpen(true)}
        />
      </Tabs.Panel>
      <Tabs.Panel className="pt-5" id="credentials">
        <DeviceCredentialsTab
          device={current}
          isActive={selectedTab === 'credentials'}
          isAdmin={isAdmin}
        />
      </Tabs.Panel>
      <Tabs.Panel className="pt-5" id="repairs">
        <DeviceRepairsTab device={current} />
      </Tabs.Panel>
      <Tabs.Panel className="pt-5" id="consumption">
        <DeviceMovementsTab device={current} mode="consumption" />
      </Tabs.Panel>
      <Tabs.Panel className="pt-5" id="movements">
        <DeviceMovementsTab device={current} mode="movements" />
      </Tabs.Panel>
      <Tabs.Panel className="pt-5" id="history">
        {/* Панель грузит журнал сама; вкладки размонтируются, поэтому запрос уйдёт
            при первом открытии и не будет висеть в фоне. */}
        <HistoryPanel entityId={current.id} entityType={INVENTORY_HISTORY_ENTITY.DEVICE} />
      </Tabs.Panel>
      {isAdmin ? (
        <Tabs.Panel className="pt-5" id="viewLog">
          <DeviceViewLogTab />
        </Tabs.Panel>
      ) : null}
    </Tabs>
  );

  return (
    <>
      <Sheet isOpen={isOpen} placement="right" onOpenChange={onOpenChange}>
        <Sheet.Backdrop variant="blur">
          <Sheet.Content className={SHEET_CONTENT_CLASS}>
            <Sheet.Dialog className="flex h-full min-h-0 flex-col">
              <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
                <div className="flex w-full flex-nowrap items-center gap-2">
                  <Button
                    isIconOnly
                    aria-label="Закрыть"
                    className="shrink-0"
                    variant="ghost"
                    onPress={() => onOpenChange(false)}
                  >
                    <Xmark className="size-4" />
                  </Button>
                  <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                    {device ? device.name : 'Устройство'}
                  </Sheet.Heading>
                  {device ? (
                    <Chip
                      color={DEVICE_STATUS_CHIP_COLORS[device.status.value]}
                      size="sm"
                      variant="soft"
                    >
                      {device.status.label}
                    </Chip>
                  ) : null}
                </div>
              </Sheet.Header>

              <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                {loading && !device ? (
                  <div className="flex justify-center py-16">
                    <Spinner size="lg" color="accent" />
                  </div>
                ) : null}
                {!loading && error ? (
                  <p className="text-danger text-sm">Не удалось загрузить устройство: {error}</p>
                ) : null}
                {device ? renderTabs(device) : null}
              </Sheet.Body>
            </Sheet.Dialog>
          </Sheet.Content>
        </Sheet.Backdrop>
      </Sheet>

      <DeviceFormSheet
        device={device}
        isOpen={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSaved={handleEditSaved}
      />
    </>
  );
}

/** Журнал просмотров кредов — маленькая таблица, отдельного файла не требует. */
function DeviceViewLogTab() {
  const viewLog = useAppSelector((state) => selectInventoryDevices(state).current.viewLog);

  if (viewLog.length === 0) {
    return <p className="text-muted text-sm">Просмотров доступов пока не было.</p>;
  }

  return (
    <ul className="border-border divide-border divide-y rounded-xl border">
      {viewLog.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-0.5 px-3 py-2">
          <span className="text-foreground text-sm">
            {entry.credential_title} · {entry.device_name}
          </span>
          <span className="text-muted text-xs">
            {entry.user?.fullName ?? '—'}
            {entry.created_at ? ` · ${new Date(entry.created_at).toLocaleString('ru-RU')}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}
