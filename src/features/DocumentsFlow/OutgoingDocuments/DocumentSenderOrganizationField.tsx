'use client';

import type { Key } from '@heroui/react';
import { Input, Label, ListBox, Select, TextField } from '@heroui/react';

import type { OrganizationListItem } from '@/types/features/organizations';

export type DocumentSenderOrganizationFieldProps = {
  isAdmin: boolean;
  loading?: boolean;
  disabled?: boolean;
  organizationLabel: string;
  organizations: OrganizationListItem[];
  selectedOrgKey: Key | null;
  onOrganizationChange: (key: Key | null) => void;
};

export function DocumentSenderOrganizationField({
  isAdmin,
  loading = false,
  disabled = false,
  organizationLabel,
  organizations,
  selectedOrgKey,
  onOrganizationChange,
}: DocumentSenderOrganizationFieldProps) {
  if (isAdmin) {
    return (
      <Select
        aria-label="Организация отправитель"
        className="w-full"
        isDisabled={loading || disabled}
        placeholder="Организация отправитель"
        value={selectedOrgKey}
        onChange={onOrganizationChange}
      >
        <Label>Организация отправитель</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {organizations.map((org) => (
              <ListBox.Item key={org.id} id={String(org.id)} textValue={org.name}>
                {org.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
    );
  }

  return (
    <TextField className="w-full" name="sender-organization">
      <Label>Организация отправитель</Label>
      <Input
        readOnly
        value={loading ? 'Загрузка…' : organizationLabel || 'Сторонняя'}
        variant="secondary"
      />
    </TextField>
  );
}
