'use client';

import type { Key } from '@heroui/react';
import { Input, Label, Tabs, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useState } from 'react';

import { selectInventoryReports, setInventoryReportsFilters } from '@/redux/inventory/inventoryReportsSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { ConsumptionReport } from './ConsumptionReport';
import { MovementsReport } from './MovementsReport';
import { StockByDepartmentReport } from './StockByDepartmentReport';

type ReportTabId = 'stockByDepartment' | 'movements' | 'consumption';

/**
 * Экран отчётов инвентаризации.
 *
 * Ленивая загрузка вкладок достаётся бесплатно: HeroUI Tabs (react-aria)
 * монтирует только выбранную панель, поэтому каждый отчёт грузит свои данные
 * при монтировании — то есть при первом открытии вкладки.
 *
 * Период — общий для «Движений» и «Расхода материалов» и живёт в слайсе:
 * панели перемонтируются при переключении вкладок, а выбранные даты терять нельзя.
 */
export default function InventoryReports() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => selectInventoryReports(state).filters);

  const [selectedTab, setSelectedTab] = useState<ReportTabId>('stockByDepartment');

  const handleTabChange = useCallback((key: Key) => {
    setSelectedTab(String(key) as ReportTabId);
  }, []);

  const hasPeriod = selectedTab !== 'stockByDepartment';

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3">
          {hasPeriod ? (
            <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-xl">
              <TextField className="w-full" name="report-date-from">
                <Label>Период: с</Label>
                <Input
                  aria-label="Дата с"
                  type="date"
                  value={filters.from}
                  variant="secondary"
                  onChange={(event) =>
                    dispatch(setInventoryReportsFilters({ from: event.target.value }))
                  }
                />
              </TextField>

              <TextField className="w-full" name="report-date-to">
                <Label>Период: по</Label>
                <Input
                  aria-label="Дата по"
                  type="date"
                  value={filters.to}
                  variant="secondary"
                  onChange={(event) =>
                    dispatch(setInventoryReportsFilters({ to: event.target.value }))
                  }
                />
              </TextField>
            </div>
          ) : (
            // У среза остатков периода нет по определению — подписываем это явно,
            // чтобы человек не искал поля дат и не ждал отчёт «за месяц».
            <p className="text-muted text-sm">
              Срез остатков на текущий момент — период не задаётся.
            </p>
          )}
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          <Tabs
            className="w-full"
            selectedKey={selectedTab}
            variant="secondary"
            onSelectionChange={handleTabChange}
          >
            <Tabs.ListContainer className="px-3">
              <Tabs.List aria-label="Отчёты инвентаризации">
                <Tabs.Tab id="stockByDepartment">
                  Остатки по подразделениям
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id="movements">
                  Движения
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id="consumption">
                  Расход материалов
                  <Tabs.Indicator />
                </Tabs.Tab>
              </Tabs.List>
            </Tabs.ListContainer>

            <Tabs.Panel className="p-3" id="stockByDepartment">
              <StockByDepartmentReport />
            </Tabs.Panel>
            <Tabs.Panel className="p-3" id="movements">
              <MovementsReport />
            </Tabs.Panel>
            <Tabs.Panel className="p-3" id="consumption">
              <ConsumptionReport />
            </Tabs.Panel>
          </Tabs>
        </Widget.Content>
      </Widget>
    </div>
  );
}
