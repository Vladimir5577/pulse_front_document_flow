'use client';

import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select, Tabs } from '@heroui/react';
import { useCallback, useState } from 'react';

import { useAppSelector } from '@/redux/hooks';
import type { InventoryItem } from '@/types/features/inventory';

import { InventoryOrganizationPickerModal } from '../components/InventoryOrganizationPickerModal';
import { InventoryPickerField } from '../components/InventoryPickerField';
import { InventoryUpdPickerModal } from '../components/InventoryUpdPickerModal';
import { InventoryUserPickerModal } from '../components/InventoryUserPickerModal';
import { INVENTORY_NO_CATEGORY } from '../constants';
import { findOrganizationPath } from '../organizationTree';
import { formatUserFull } from '../utils';
import { DETAIL_PANEL_CLASS } from './DetailShared';

type AssignmentTabProps = {
  detail: InventoryItem;
  actionLoading: boolean;
  onAssign: (userId: number) => void;
  onUnassign: () => void;
  onMove: (organizationId: number) => void;
  onCategoryChange: (categoryId: number | null) => void;
  onUpdChange: (updId: number | null) => void;
};

/**
 * Операции над позицией. Перенос и смена категории на бэкенде доступны только
 * админу организации — ответственный за категорию получит отказ, поэтому блок
 * подписан явно, чтобы отказ не выглядел ошибкой интерфейса.
 */
export function AssignmentTab({
  detail,
  actionLoading,
  onAssign,
  onUnassign,
  onMove,
  onCategoryChange,
  onUpdChange,
}: AssignmentTabProps) {
  const { organizations, categories } = useAppSelector((state) => state.inventory);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedUserName, setSelectedUserName] = useState<string | null>(null);
  const [moveOrganizationId, setMoveOrganizationId] = useState('');
  const [isUserPickerOpen, setUserPickerOpen] = useState(false);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [isUpdPickerOpen, setUpdPickerOpen] = useState(false);

  const handleAssign = useCallback(() => {
    if (!selectedUserId) return;
    onAssign(Number(selectedUserId));
    setSelectedUserId('');
    setSelectedUserName(null);
  }, [onAssign, selectedUserId]);

  const handleMove = useCallback(() => {
    if (!moveOrganizationId) return;
    onMove(Number(moveOrganizationId));
    setMoveOrganizationId('');
  }, [moveOrganizationId, onMove]);

  return (
    <Tabs.Panel id="assignment" className={DETAIL_PANEL_CLASS}>
      <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
        <div>
          <p className="text-sm font-medium">Владелец</p>
          <p className="text-muted text-xs">
            Дерево открывается на организации позиции. Список показывает сотрудников
            выбранного узла — по клику на головную организацию людей из филиалов
            в нём не будет. Назначить можно сотрудника организации позиции или её
            департаментов.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <InventoryPickerField
              label="Назначить на"
              value={selectedUserName}
              placeholder="Сотрудник не выбран"
              disabled={actionLoading}
              onOpen={() => setUserPickerOpen(true)}
            />
          </div>

          <div className="flex shrink-0 gap-2">
            <Button
              variant="primary"
              size="sm"
              isDisabled={!selectedUserId || actionLoading}
              onPress={handleAssign}
            >
              Назначить
            </Button>
            <Button
              variant="secondary"
              size="sm"
              isDisabled={!detail.assignedTo || actionLoading}
              onPress={onUnassign}
            >
              Снять
            </Button>
          </div>
        </div>
      </div>

      <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
        <div>
          <p className="text-sm font-medium">Категория и организация</p>
          <p className="text-muted text-xs">
            Доступно администратору организации. При переносе он должен быть админом
            и там, и там.
          </p>
        </div>

        <Select
          className="w-full"
          value={detail.category ? String(detail.category.id) : INVENTORY_NO_CATEGORY}
          isDisabled={actionLoading}
          onChange={(next: Key | null) => {
            const value = next ? String(next) : INVENTORY_NO_CATEGORY;
            onCategoryChange(value === INVENTORY_NO_CATEGORY ? null : Number(value));
          }}
          aria-label="Категория"
        >
          <Label>Категория</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id={INVENTORY_NO_CATEGORY} textValue="Без категории">
                Без категории
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {categories
                .filter((category) => category.isActive || category.id === detail.category?.id)
                .map((category) => (
                  <ListBox.Item
                    key={category.id}
                    id={String(category.id)}
                    textValue={category.name}
                  >
                    {category.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <InventoryPickerField
              label="Перенести в"
              value={
                moveOrganizationId ? findOrganizationPath(organizations, moveOrganizationId) : null
              }
              placeholder="Организация не выбрана"
              disabled={actionLoading}
              onOpen={() => setOrgPickerOpen(true)}
            />
          </div>

          <Button
            className="shrink-0"
            variant="secondary"
            size="sm"
            isDisabled={!moveOrganizationId || actionLoading}
            onPress={handleMove}
          >
            Перенести
          </Button>
        </div>
      </div>

      <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
        <div>
          <p className="text-sm font-medium">Документ поступления</p>
          <p className="text-muted text-xs">
            По какому УПД приехала позиция. Документ должен относиться к её организации
            или к вышестоящей.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <InventoryPickerField
              label="Документ"
              value={detail.upd?.label ?? null}
              placeholder="Без документа"
              disabled={actionLoading}
              onOpen={() => setUpdPickerOpen(true)}
            />
          </div>

          <Button
            className="shrink-0"
            variant="secondary"
            size="sm"
            isDisabled={!detail.upd || actionLoading}
            onPress={() => onUpdChange(null)}
          >
            Отвязать
          </Button>
        </div>
      </div>

      <InventoryUserPickerModal
        title="Кому передать позицию"
        isOpen={isUserPickerOpen}
        value={selectedUserId}
        defaultOrganizationId={detail.organization.id}
        onApply={(userId, user) => {
          setSelectedUserId(userId);
          setSelectedUserName(user ? formatUserFull(user) : null);
        }}
        onOpenChange={setUserPickerOpen}
      />

      <InventoryOrganizationPickerModal
        title="Куда перенести позицию"
        isOpen={isOrgPickerOpen}
        value={moveOrganizationId}
        onApply={setMoveOrganizationId}
        onOpenChange={setOrgPickerOpen}
      />

      <InventoryUpdPickerModal
        isOpen={isUpdPickerOpen}
        value={detail.upd ? String(detail.upd.id) : ''}
        onApply={(updId) => onUpdChange(updId ? Number(updId) : null)}
        onOpenChange={setUpdPickerOpen}
      />
    </Tabs.Panel>
  );
}
