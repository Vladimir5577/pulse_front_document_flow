'use client';

import { Button, Tabs } from '@heroui/react';
import { useState } from 'react';

import { OrganizationAssignDialog } from '@/features/Organizations/modals/OrganizationAssignDialog';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import type { InventoryItem } from '@/types/features/inventory';

import { InventoryPickerField } from '../components/InventoryPickerField';
import { useCategoryPath } from '../hooks/useCategoryPath';
import { InventoryNomenclaturePickerModal } from '../modals/InventoryNomenclaturePickerModal';
import { InventoryUpdPickerModal } from '../modals/InventoryUpdPickerModal';
import { formatUserFull } from '../utils';
import { DETAIL_PANEL_CLASS } from './DetailShared';

type AssignmentTabProps = {
  detail: InventoryItem;
  actionLoading: boolean;
  onAssign: (userId: number) => Promise<void>;
  onUnassign: () => void;
  onMove: (organizationId: number) => void;
  onNomenclatureChange: (nomenclatureId: number) => void;
  onUpdChange: (updId: number | null) => void;
};

/**
 * Операции над позицией. Перенос и смена вида на бэкенде доступны только
 * админу организации — ответственный за категорию получит отказ, поэтому блок
 * подписан явно, чтобы отказ не выглядел ошибкой интерфейса.
 */
export function AssignmentTab({
  detail,
  actionLoading,
  onAssign,
  onUnassign,
  onMove,
  onNomenclatureChange,
  onUpdChange,
}: AssignmentTabProps) {
  const categoryPath = useCategoryPath();
  const [isUserPickerOpen, setUserPickerOpen] = useState(false);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [isNomenclaturePickerOpen, setNomenclaturePickerOpen] = useState(false);
  const [isUpdPickerOpen, setUpdPickerOpen] = useState(false);

  const organizationPath = detail.organization
    ? (detail.organization.path ?? detail.organization.name)
    : 'без организации';

  return (
    <Tabs.Panel id="assignment" className={DETAIL_PANEL_CLASS}>
      <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
        <div>
          <p className="text-sm font-medium">Владелец</p>
          <p className="text-muted text-xs">
            {detail.assignedTo
              ? `Сейчас: ${formatUserFull(detail.assignedTo)}. Клик по сотруднику в списке сразу закрепляет позицию.`
              : 'Клик по сотруднику в списке сразу закрепляет позицию.'}
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            variant="primary"
            size="sm"
            isDisabled={actionLoading}
            onPress={() => setUserPickerOpen(true)}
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

      <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
        <div>
          <p className="text-sm font-medium">Организация</p>
          <p className="text-muted text-xs">
            Сейчас: {organizationPath}. Клик по организации в списке сразу переносит позицию.
            Нужны права админа и в текущей, и в целевой.
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            variant="primary"
            size="sm"
            isDisabled={actionLoading}
            onPress={() => setOrgPickerOpen(true)}
          >
            Перенести
          </Button>
        </div>
      </div>

      <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
        <div>
          <p className="text-sm font-medium">Вид имущества</p>
          <p className="text-muted text-xs">
            Наименование и категория приходят с вида. Доступно администратору организации.
          </p>
        </div>

        <InventoryPickerField
          label="Вид имущества"
          value={detail.nomenclature.name}
          disabled={actionLoading}
          onOpen={() => setNomenclaturePickerOpen(true)}
        />

        <p className="text-muted text-xs">
          Категория: {categoryPath(detail.category) ?? 'без категории'}
        </p>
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

      <UserAssignDialog
        title="Кому передать позицию"
        description="Клик по сотруднику сразу закрепляет позицию за ним."
        errorMessage="Не удалось назначить владельца"
        isOpen={isUserPickerOpen}
        onAssign={async (user) => {
          await onAssign(user.id);
        }}
        onOpenChange={setUserPickerOpen}
      />

      <OrganizationAssignDialog
        title="Куда перенести позицию"
        description="Клик по организации сразу переносит позицию."
        isOpen={isOrgPickerOpen}
        onAssign={(org) => {
          if (!org) return;
          onMove(org.id);
        }}
        onOpenChange={setOrgPickerOpen}
      />

      <InventoryNomenclaturePickerModal
        isOpen={isNomenclaturePickerOpen}
        value={String(detail.nomenclature.id)}
        valueLabel={detail.nomenclature.name}
        onApply={(nomenclatureId) => {
          if (!nomenclatureId) return;
          onNomenclatureChange(Number(nomenclatureId));
        }}
        onOpenChange={setNomenclaturePickerOpen}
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
