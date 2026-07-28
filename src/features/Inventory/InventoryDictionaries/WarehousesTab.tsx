'use client';

import { Input, Label, Table, TextField } from '@heroui/react';

import { OrgUserPicker, type OrgUserPickerValue } from '@/components/OrgUserPicker';
import type { InventoryWarehouse } from '@/types/features/inventory';

import { DictionaryTab, type DictionaryTabConfig } from './DictionaryTab';

interface WarehouseDraft {
  name: string;
  department: OrgUserPickerValue | null;
  responsible: OrgUserPickerValue | null;
  note: string;
}

function renderCells(item: InventoryWarehouse) {
  return (
    <>
      <Table.Cell className="align-top">
        <span className="text-sm font-medium">{item.name}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.department?.name ?? '—'}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.responsible?.fullName ?? '—'}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.note?.trim() || '—'}</span>
      </Table.Cell>
    </>
  );
}

function renderForm(draft: WarehouseDraft, setDraft: (draft: WarehouseDraft) => void) {
  return (
    <>
      <TextField>
        <Label>Название</Label>
        <Input
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          placeholder="Например: Склад хозотдела"
        />
      </TextField>

      <OrgUserPicker
        label="Отдел"
        mode="department"
        value={draft.department}
        onChange={(department) => setDraft({ ...draft, department })}
      />

      <OrgUserPicker
        mode="warehouse-responsible"
        value={draft.responsible}
        onChange={(responsible) => setDraft({ ...draft, responsible })}
      />
      <p className="text-muted -mt-1 text-xs">
        Роль МОЛа выдаётся отдельно в админке ролей: без неё указание ответственного здесь
        доступ к модулю не откроет.
      </p>

      <TextField>
        <Label>Примечание</Label>
        <Input
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </TextField>
    </>
  );
}

const config: DictionaryTabConfig<InventoryWarehouse, WarehouseDraft> = {
  dictionary: 'warehouses',
  title: 'Склады',
  addLabel: 'Добавить склад',
  searchPlaceholder: 'Поиск по складам…',
  emptyTitle: 'Складов пока нет',
  columns: [
    { id: 'name', name: 'Название', className: 'min-w-[180px] w-[30%]' },
    { id: 'department', name: 'Отдел', className: 'w-[22%]' },
    { id: 'responsible', name: 'Ответственный (МОЛ)', className: 'w-[22%]' },
    { id: 'note', name: 'Примечание', className: 'w-[26%]' },
  ],
  createDraft: () => ({ name: '', department: null, responsible: null, note: '' }),
  draftFromItem: (item) => ({
    name: item.name,
    department: item.department ? { id: item.department.id, name: item.department.name } : null,
    responsible: item.responsible
      ? { id: item.responsible.id, name: item.responsible.fullName }
      : null,
    note: item.note ?? '',
  }),
  toPayload: (draft) => ({
    name: draft.name.trim(),
    department_id: draft.department?.id ?? null,
    responsible_user_id: draft.responsible?.id ?? null,
    note: draft.note.trim() || null,
  }),
  isDraftValid: (draft) => draft.name.trim().length > 0,
  renderCells,
  renderForm,
  getItemName: (item) => item.name,
};

export function WarehousesTab() {
  return <DictionaryTab config={config} />;
}
