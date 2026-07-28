'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';

import { OrgUserPicker } from '@/components/OrgUserPicker';
import type { InventoryRoom, InventoryWarehouse } from '@/types/features/inventory';

import type { DocumentSideDraft } from './documentDraft';

type DocumentSideFieldsProps = {
  /** Подпись стороны: «Откуда» / «Куда». */
  title: string;
  value: DocumentSideDraft;
  warehouses: InventoryWarehouse[];
  rooms: InventoryRoom[];
  disabled?: boolean;
  onChange: (side: DocumentSideDraft) => void;
};

function keyToString(key: Key | null): string {
  return key == null ? '' : String(key);
}

/** Редактор одной стороны строки: держатель (сотрудник ИЛИ склад) + кабинет + управляющий склад. */
export function DocumentSideFields({
  title,
  value,
  warehouses,
  rooms,
  disabled = false,
  onChange,
}: DocumentSideFieldsProps) {
  return (
    <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
      <legend className="text-muted px-1 text-xs font-semibold uppercase tracking-wide">
        {title}
      </legend>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          aria-label={`${title}: тип держателя`}
          className="w-full"
          isDisabled={disabled}
          value={value.holderKind}
          onChange={(key) => {
            const holderKind = keyToString(key) === 'employee' ? 'employee' : 'warehouse';
            onChange({ ...value, holderKind, userId: '', warehouseId: '' });
          }}
        >
          <Label>Держатель</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="warehouse" textValue="Склад отдела">
                Склад отдела
                <ListBox.ItemIndicator />
              </ListBox.Item>
              <ListBox.Item id="employee" textValue="Сотрудник">
                Сотрудник
                <ListBox.ItemIndicator />
              </ListBox.Item>
            </ListBox>
          </Select.Popover>
        </Select>

        {value.holderKind === 'warehouse' ? (
          <Select
            aria-label={`${title}: склад`}
            className="w-full"
            isDisabled={disabled}
            placeholder="Выберите склад"
            value={value.warehouseId || null}
            onChange={(key) => onChange({ ...value, warehouseId: keyToString(key) })}
          >
            <Label>Склад</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {warehouses.map((warehouse) => (
                  <ListBox.Item
                    key={warehouse.id}
                    id={String(warehouse.id)}
                    textValue={warehouse.name}
                  >
                    {warehouse.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        ) : (
          <OrgUserPicker
            isDisabled={disabled}
            label="Сотрудник"
            mode="user"
            value={
              value.userId === ''
                ? null
                : { id: Number(value.userId), name: value.userName || `Сотрудник #${value.userId}` }
            }
            onChange={(picked) =>
              onChange({
                ...value,
                userId: picked === null ? '' : String(picked.id),
                userName: picked?.name ?? '',
              })
            }
          />
        )}

        <Select
          aria-label={`${title}: кабинет`}
          className="w-full"
          isDisabled={disabled}
          placeholder="Без кабинета"
          value={value.roomId || null}
          onChange={(key) => onChange({ ...value, roomId: keyToString(key) })}
        >
          <Label>Кабинет</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="— Не указан —">
                — Не указан —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {rooms.map((room) => (
                <ListBox.Item key={room.id} id={String(room.id)} textValue={room.name}>
                  {room.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <Select
          aria-label={`${title}: управляющий склад`}
          className="w-full"
          isDisabled={disabled}
          placeholder="Без управляющего склада"
          value={value.managingWarehouseId || null}
          onChange={(key) => onChange({ ...value, managingWarehouseId: keyToString(key) })}
        >
          <Label>Управляющий склад (контур МОЛа)</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="— Не указан —">
                — Не указан —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {warehouses.map((warehouse) => (
                <ListBox.Item
                  key={warehouse.id}
                  id={String(warehouse.id)}
                  textValue={warehouse.name}
                >
                  {warehouse.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
    </fieldset>
  );
}
