'use client';

import type { Key } from '@heroui/react';
import { Checkbox, Label, ListBox, SearchField, Select } from '@heroui/react';
import { useEffect, useState } from 'react';

import { WAREHOUSE_SEARCH_DEBOUNCE_MS } from '@/features/Warehouse/constants';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setWarehouseFilters } from '@/redux/warehouse/warehouseSlice';

/**
 * Фильтры обхода. Ничего не грузят сами: кладут значения в стор, а перезапрос
 * делает экран (`index.tsx`) по изменению фильтров — иначе на каждый чих
 * уходило бы два запроса.
 */
export function WarehouseFilters() {
  const dispatch = useAppDispatch();
  const { filters, rooms } = useAppSelector((state) => state.warehouse);

  const [searchDraft, setSearchDraft] = useState(filters.search);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === filters.search) {
        return;
      }
      dispatch(setWarehouseFilters({ search: searchDraft }));
    }, WAREHOUSE_SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  return (
    <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <SearchField
        aria-label="Поиск по названию"
        className="w-full lg:max-w-md"
        value={searchDraft}
        variant="primary"
        onChange={setSearchDraft}
      >
        <SearchField.Group className="w-full">
          <SearchField.SearchIcon />
          <SearchField.Input className="w-full" placeholder="Поиск по названию…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end lg:w-auto">
        <Select
          aria-label="Кабинет"
          className="w-full sm:w-[220px]"
          placeholder="Все кабинеты"
          value={filters.room || null}
          onChange={(key: Key | null) =>
            dispatch(setWarehouseFilters({ room: key === null ? '' : String(key) }))
          }
        >
          <Label>Кабинет</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="— Все —">
                — Все —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {rooms.map((room) => (
                <ListBox.Item key={room} id={room} textValue={room}>
                  {room}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <div className="flex flex-col gap-2 sm:pb-2">
          <Checkbox
            className="text-foreground flex cursor-pointer items-center gap-2.5 text-sm"
            isSelected={filters.onlyUncounted}
            onChange={(value) => dispatch(setWarehouseFilters({ onlyUncounted: Boolean(value) }))}
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content className="flex items-center select-none">
              Что ещё не считали
            </Checkbox.Content>
          </Checkbox>

          <Checkbox
            className="text-foreground flex cursor-pointer items-center gap-2.5 text-sm"
            isSelected={filters.onlyDiff}
            onChange={(value) => dispatch(setWarehouseFilters({ onlyDiff: Boolean(value) }))}
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content className="flex items-center select-none">
              Только расхождения
            </Checkbox.Content>
          </Checkbox>
        </div>
      </div>
    </div>
  );
}
