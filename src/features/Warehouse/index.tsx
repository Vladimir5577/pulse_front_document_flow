'use client';

import { FileArrowUp } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Tabs } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useEffect } from 'react';

import { WAREHOUSE_TABS } from '@/features/Warehouse/constants';
import { HoldingDetailSheet } from '@/features/Warehouse/HoldingDetailSheet';
import { HoldingsTable } from '@/features/Warehouse/HoldingsTable';
import { LossesTable } from '@/features/Warehouse/LossesTable';
import { WarehouseFilters } from '@/features/Warehouse/WarehouseFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { warehouseTabChanged } from '@/redux/warehouse/warehouseSlice';
import {
  fetchWarehouseHoldings,
  fetchWarehouseLosses,
  fetchWarehouseRooms,
} from '@/redux/warehouse/warehouseThunk';
import type { WarehouseTabId } from '@/types/features/warehouse';

/** Экран инвентаризации: пересчёт по держателям и журнал потерь. */
export default function Warehouse() {
  const dispatch = useAppDispatch();
  const { tab, filters } = useAppSelector((state) => state.warehouse);
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);
  // ROLE_ADMIN проверяется отдельно: в токене он лежит сырым, иерархию
  // Symfony в JWT не разворачивает.
  const isInventoryAdmin =
    roles.includes('ROLE_INVENTORY_ADMIN') || roles.includes('ROLE_ADMIN');

  useEffect(() => {
    void dispatch(fetchWarehouseRooms()).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch; фильтр кабинетов останется пустым.
    });
  }, [dispatch]);

  // Единственная точка перезапроса: и вкладка, и фильтры ведут сюда, поэтому
  // на одно действие оператора уходит ровно один запрос.
  useEffect(() => {
    const request =
      tab === 'losses'
        ? dispatch(fetchWarehouseLosses({ offset: 0 }))
        : dispatch(fetchWarehouseHoldings({ offset: 0 }));

    void request.catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  }, [dispatch, tab, filters]);

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3">
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <Tabs
              className="min-w-0"
              selectedKey={tab}
              onSelectionChange={(key: Key) =>
                dispatch(warehouseTabChanged(String(key) as WarehouseTabId))
              }
            >
              <Tabs.ListContainer className="min-w-0 px-0">
                <Tabs.List aria-label="Разрезы инвентаризации" className="overflow-x-auto">
                  {WAREHOUSE_TABS.map((item) => (
                    <Tabs.Tab key={item.id} id={item.id} className="px-3 text-sm">
                      {item.label}
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  ))}
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>

            {/*
              Импорт — только администратору инвентаризации, как и на бэкенде
              (решение владельца 29.07.2026): одна перезаливка переписывает
              остатки всего предприятия. Раньше хватало права записи, то есть
              загрузить мог и МОЛ, и ссылка показывалась всем.
            */}
            {isInventoryAdmin ? (
              <Link
                className="text-accent flex items-center gap-1.5 text-sm font-medium hover:underline"
                href="/warehouse/import"
                prefetch={false}
              >
                <FileArrowUp className="size-4" />
                Импорт
              </Link>
            ) : null}
          </div>

          <WarehouseFilters />
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {tab === 'losses' ? <LossesTable /> : <HoldingsTable />}
        </Widget.Content>
      </Widget>

      <HoldingDetailSheet />
    </div>
  );
}
