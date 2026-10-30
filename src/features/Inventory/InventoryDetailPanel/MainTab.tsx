'use client';

import { Button, Chip, Spinner, Tabs } from '@heroui/react';

import { cn, formatDate, formatDateTimeHumanized } from '@/lib/utils';
import type { InventoryItem, InventoryItemStatus } from '@/types/features/inventory';

import { InventoryStatusChip } from '../components/InventoryStatusChip';
import { INVENTORY_STATUS_CHOICES } from '../constants';
import { useCategoryPath } from '../hooks/useCategoryPath';
import { formatInventoryPrice, formatUserFull, getInventoryStatusButtonClass } from '../utils';
import { DETAIL_PANEL_CLASS, InfoRow, SectionWidget } from './DetailShared';

type MainTabProps = {
  detail: InventoryItem;
  actionLoading: boolean;
  isDeleting?: boolean;
  onStatusChange: (status: InventoryItemStatus) => void;
  onEdit: () => void;
  onDelete?: () => void;
};

export function MainTab({
  detail,
  actionLoading,
  isDeleting = false,
  onStatusChange,
  onEdit,
  onDelete,
}: MainTabProps) {
  const categoryPath = useCategoryPath();

  return (
    <Tabs.Panel id="main" className={DETAIL_PANEL_CLASS}>
      <div className="border-border bg-default/30 shrink-0 rounded-xl border p-3">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Изменить статус</p>
          <div className="flex flex-wrap gap-2">
            {INVENTORY_STATUS_CHOICES.map((choice) => {
              const isActive = detail.status === choice.value;
              return (
                <Button
                  key={choice.value}
                  size="sm"
                  variant={isActive ? 'primary' : 'tertiary'}
                  className={cn(isActive && getInventoryStatusButtonClass(choice.value))}
                  isDisabled={actionLoading}
                  onPress={() => onStatusChange(choice.value)}
                >
                  {choice.label}
                </Button>
              );
            })}
          </div>
          <p className="text-muted text-xs">
            Списание — обычная смена статуса: позиция остаётся в базе вместе с историей,
            владелец при этом не снимается.
          </p>
        </div>
      </div>

      <SectionWidget
        title="Карточка"
        rows={[
          { label: 'Инвентарный номер', value: detail.inventoryNumber ?? 'б/н' },
          { label: 'Серийный номер', value: detail.serialNumber ?? '—' },
          {
            label: 'Категория',
            value: detail.category ? (
              categoryPath(detail.category)
            ) : (
              <Chip size="sm" color="warning" variant="soft">
                <Chip.Label>Без категории</Chip.Label>
              </Chip>
            ),
          },
          {
            label: 'Организация',
            value: detail.organization
              ? (detail.organization.path ?? detail.organization.name)
              : (
                <Chip size="sm" color="warning" variant="soft">
                  <Chip.Label>Без организации</Chip.Label>
                </Chip>
              ),
          },
          {
            label: 'Статус',
            value: <InventoryStatusChip status={detail.status} />,
          },
          { label: 'Владелец', value: formatUserFull(detail.assignedTo) },
          { label: 'Цена', value: formatInventoryPrice(detail.price) },
          {
            label: 'Дата приобретения',
            value: detail.purchasedAt ? formatDate(detail.purchasedAt) : '—',
          },
          // Номер и дату видит любой, кто видит позицию, — сам документ с файлами
          // открывается только админу организации, в разделе «Документы (УПД)».
          { label: 'Документ поступления', value: detail.upd?.label ?? '—' },
        ]}
      />

      {detail.description ? (
        <SectionWidget title="Описание" rows={[{ label: 'Текст', value: detail.description }]} />
      ) : null}

      <div className="flex shrink-0 flex-wrap gap-2">
        {onDelete ? (
          <Button
            variant="danger"
            size="sm"
            isPending={isDeleting}
            isDisabled={actionLoading}
            onPress={onDelete}
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                Удалить
              </>
            )}
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" onPress={onEdit}>
          Редактировать
        </Button>
      </div>

      <div className="shrink-0">
        <InfoRow label="Создана" value={formatDateTimeHumanized(detail.createdAt)} />
        <InfoRow label="Обновлена" value={formatDateTimeHumanized(detail.updatedAt)} />
      </div>
    </Tabs.Panel>
  );
}
