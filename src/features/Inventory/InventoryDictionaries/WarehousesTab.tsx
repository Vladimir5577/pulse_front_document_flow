'use client';

import { Input, Label, Table, TextField } from '@heroui/react';

import type { InventoryWarehouse } from '@/types/features/inventory';

import { DictionaryTab, type DictionaryTabConfig } from './DictionaryTab';

interface WarehouseDraft {
  name: string;
  departmentId: string;
  responsibleUserId: string;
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

      <TextField>
        <Label>Отдел (ID)</Label>
        <Input
          type="number"
          min={1}
          value={draft.departmentId}
          onChange={(event) => setDraft({ ...draft, departmentId: event.target.value })}
          placeholder="ID отдела"
        />
      </TextField>
      <p className="text-muted -mt-2 text-xs">
        Временный ввод ID отдела числом; полноценный выбор отдела появится в Фазе 2.
      </p>

      <TextField>
        <Label>Ответственный МОЛ (ID пользователя)</Label>
        <Input
          type="number"
          min={1}
          value={draft.responsibleUserId}
          onChange={(event) => setDraft({ ...draft, responsibleUserId: event.target.value })}
          placeholder="ID пользователя"
        />
      </TextField>
      <p className="text-muted -mt-2 text-xs">
        Временный ввод ID пользователя числом; полноценный выбор сотрудника появится в Фазе 2.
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
  createDraft: () => ({ name: '', departmentId: '', responsibleUserId: '', note: '' }),
  draftFromItem: (item) => ({
    name: item.name,
    departmentId: item.department ? String(item.department.id) : '',
    responsibleUserId: item.responsible ? String(item.responsible.id) : '',
    note: item.note ?? '',
  }),
  toPayload: (draft) => ({
    name: draft.name.trim(),
    department_id: draft.departmentId ? Number(draft.departmentId) : null,
    responsible_user_id: draft.responsibleUserId ? Number(draft.responsibleUserId) : null,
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
