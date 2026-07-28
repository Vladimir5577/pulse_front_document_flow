'use client';

import { Tabs } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { BasisTypesTab } from './BasisTypesTab';
import { CategoriesTab } from './CategoriesTab';
import { NomenclatureTab } from './NomenclatureTab';
import { RoomsTab } from './RoomsTab';
import { WarehousesTab } from './WarehousesTab';

const DICTIONARY_TABS = [
  { id: 'categories', label: 'Категории' },
  { id: 'nomenclature', label: 'Номенклатура' },
  { id: 'rooms', label: 'Кабинеты' },
  { id: 'warehouses', label: 'Склады' },
  { id: 'basisTypes', label: 'Типы оснований' },
] as const;

export default function InventoryDictionaries() {
  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Content className="bg-transparent p-4 shadow-none [box-shadow:none]">
          <Tabs className="w-full" defaultSelectedKey="categories" variant="secondary">
            <Tabs.ListContainer className="px-0">
              <Tabs.List aria-label="Справочники инвентаризации">
                {DICTIONARY_TABS.map((tab) => (
                  <Tabs.Tab key={tab.id} id={tab.id}>
                    {tab.label}
                    <Tabs.Indicator />
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs.ListContainer>

            <Tabs.Panel className="pt-5" id="categories">
              <CategoriesTab />
            </Tabs.Panel>
            <Tabs.Panel className="pt-5" id="nomenclature">
              <NomenclatureTab />
            </Tabs.Panel>
            <Tabs.Panel className="pt-5" id="rooms">
              <RoomsTab />
            </Tabs.Panel>
            <Tabs.Panel className="pt-5" id="warehouses">
              <WarehousesTab />
            </Tabs.Panel>
            <Tabs.Panel className="pt-5" id="basisTypes">
              <BasisTypesTab />
            </Tabs.Panel>
          </Tabs>
        </Widget.Content>
      </Widget>
    </div>
  );
}
