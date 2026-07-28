'use client';

import { Button, Tabs } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { cn, formatDateTimeHumanized } from '@/lib/utils';
import type { ContractApplicationDetail } from '@/types/features/contractApplications';

import { ContractApplicationStatusChip } from '../components/ContractApplicationStatusChip';
import { CONTRACT_APPLICATION_STATUS_CHOICES } from '../constants';
import { getContractApplicationStatusColor } from '../utils';
import { DETAIL_PANEL_CLASS, InfoRow } from './DetailShared';

const ACTIVE_STATUS_BUTTON_CLASS = {
  accent: 'bg-accent text-white hover:bg-accent',
  warning: 'bg-warning text-white hover:bg-warning',
  success: 'bg-success text-white hover:bg-success',
  danger: 'bg-danger text-white hover:bg-danger',
  default: 'bg-foreground text-white hover:bg-foreground',
} as const;

type MainTabProps = {
  detail: ContractApplicationDetail;
  updateLoading: boolean;
  onStatusChange: (status: string) => void;
};

export function MainTab({
  detail,
  updateLoading,
  onStatusChange,
}: MainTabProps) {
  return (
    <Tabs.Panel id="main" className={DETAIL_PANEL_CLASS}>
      <div className="border-border bg-default/30 shrink-0 rounded-xl border p-3">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Изменить статус</p>
          <div className="flex flex-wrap gap-2">
            {CONTRACT_APPLICATION_STATUS_CHOICES.map((choice) => {
              const isActive = detail.status === choice.value;
              const color = getContractApplicationStatusColor(choice.value);
              return (
                <Button
                  key={choice.value}
                  size="sm"
                  variant={isActive ? 'primary' : 'tertiary'}
                  className={cn(isActive && ACTIVE_STATUS_BUTTON_CLASS[color])}
                  isDisabled={updateLoading}
                  onPress={() => onStatusChange(choice.value)}
                >
                  {choice.label}
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      <Widget className="w-full shrink-0 !overflow-visible">
        <Widget.Header>
          <Widget.Title>Статус заявки</Widget.Title>
        </Widget.Header>
        <Widget.Content className="!overflow-visible">
          <InfoRow label="Номер" value={detail.publicId} />
          <InfoRow
            label="Статус"
            value={
              <ContractApplicationStatusChip
                status={detail.status}
                statusLabel={detail.statusLabel}
              />
            }
          />
          <InfoRow
            label="Дата подачи"
            value={formatDateTimeHumanized(detail.createdAt)}
          />
          <InfoRow
            label="Обновлён"
            value={formatDateTimeHumanized(detail.updatedAt)}
          />
        </Widget.Content>
      </Widget>
    </Tabs.Panel>
  );
}
