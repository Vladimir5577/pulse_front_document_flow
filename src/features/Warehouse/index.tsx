'use client';

import { FileArrowUp } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Tabs } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useEffect } from 'react';

import { WAREHOUSE_TABS, WAREHOUSE_WALK_TABS } from '@/features/Warehouse/constants';
import { HoldingDetailSheet } from '@/features/Warehouse/HoldingDetailSheet';
import { HoldingsTable } from '@/features/Warehouse/HoldingsTable';
import { ItemsTable } from '@/features/Warehouse/ItemsTable';
import { LossesTable } from '@/features/Warehouse/LossesTable';
import { SummaryTable } from '@/features/Warehouse/SummaryTable';
import { ToRotateTable } from '@/features/Warehouse/ToRotateTable';
import { WarehouseFilters } from '@/features/Warehouse/WarehouseFilters';
import { WarehousesTable } from '@/features/Warehouse/WarehousesTable';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { warehouseTabChanged } from '@/redux/warehouse/warehouseSlice';
import {
  fetchWarehouseHoldings,
  fetchWarehouseLosses,
  fetchWarehouseRooms,
} from '@/redux/warehouse/warehouseThunk';
import type { WarehouseTabId } from '@/types/features/warehouse';

/**
 * Экран инвентаризации: пересчёт по держателям и журнал потерь, а рядом сводка,
 * ротация доступов и справочники позиций и складов.
 */
export default function Warehouse() {
  const dispatch = useAppDispatch();
  const { tab, filters } = useAppSelector((state) => state.warehouse);
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);
  // ROLE_ADMIN проверяется отдельно: в токене он лежит сырым, иерархию
  // Symfony в JWT не разворачивает.
  const isInventoryAdmin =
    roles.includes('ROLE_INVENTORY_ADMIN') || roles.includes('ROLE_ADMIN');

  /**
   * Вкладка обхода. От этого зависит и перезапрос, и ряд фильтров: у остальных
   * вкладок свои ручки и свои условия отбора.
   */
  const isWalkTab = WAREHOUSE_WALK_TABS.includes(tab);

  const visibleTabs = WAREHOUSE_TABS.filter((item) => !item.adminOnly || isInventoryAdmin);

  useEffect(() => {
    void dispatch(fetchWarehouseRooms()).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch; фильтр кабинетов останется пустым.
    });
  }, [dispatch]);

  // Единственная точка перезапроса обхода: и вкладка, и фильтры ведут сюда,
  // поэтому на одно действие оператора уходит ровно один запрос.
  useEffect(() => {
    // Сводка, ротация, каталог и склады ходят каждый в свою ручку и грузятся при
    // монтировании своей панели. Без этого выхода их открытие тянуло бы ещё и
    // `GET /holdings`, ответ которого на экране никто бы не увидел.
    if (!isWalkTab) {
      return;
    }

    const request =
      tab === 'losses'
        ? dispatch(fetchWarehouseLosses({ offset: 0 }))
        : dispatch(fetchWarehouseHoldings({ offset: 0 }));

    void request.catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  }, [dispatch, isWalkTab, tab, filters]);

  const renderTable = () => {
    switch (tab) {
      case 'losses':
        return <LossesTable />;
      case 'summary':
        return <SummaryTable />;
      case 'toRotate':
        // Гейт продублирован намеренно: вкладку без прав не выбрать, но если
        // роли приедут позже её выбора, отчёт успел бы уйти на бэкенд и вернуть
        // 403 красным тостом. Пустая панель честнее ложной тревоги.
        return isInventoryAdmin ? <ToRotateTable /> : null;
      case 'items':
        return <ItemsTable />;
      case 'storages':
        return <WarehousesTable />;
      // person / department / warehouse — три разреза одной таблицы: они
      // отличаются только `holder_type`, который thunk берёт из
      // WAREHOUSE_TAB_HOLDER_TYPE.
      // ⚠ Новая вкладка без своей ветки попадёт сюда и молча покажет обход.
      default:
        return <HoldingsTable />;
    }
  };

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
                <Tabs.List aria-label="Разделы инвентаризации" className="overflow-x-auto">
                  {visibleTabs.map((item) => (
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

          {/*
            Фильтры обхода пишут в общий `state.warehouse.filters`, а он
            относится только к холдингам и потерям. На остальных вкладках это
            был бы второй, ни на что не влияющий ряд полей рядом с их
            собственным — поэтому здесь его нет.
          */}
          {isWalkTab ? <WarehouseFilters /> : null}
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderTable()}
        </Widget.Content>
      </Widget>

      <HoldingDetailSheet />
    </div>
  );
}
