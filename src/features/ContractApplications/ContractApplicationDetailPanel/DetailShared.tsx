'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';

import type { DetailRow } from '../utils';

export const DETAIL_TAB_CLASS =
  'min-w-0 flex-1 px-2 text-xs sm:px-3 @[620px]:text-sm';
export const DETAIL_PANEL_CLASS =
  'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3';

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(100px,160px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground min-w-0 max-w-full break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
        {value}
      </span>
    </div>
  );
}

export function RowsBlock({ rows }: { rows: DetailRow[] }) {
  return (
    <>
      {rows.map((row) => (
        <InfoRow key={row.label} label={row.label} value={row.value} />
      ))}
    </>
  );
}

export function SectionWidget({
  title,
  rows,
}: {
  title: string;
  rows: DetailRow[];
}) {
  if (rows.length === 0) return null;
  return (
    <Widget className="w-full shrink-0 !overflow-visible">
      <Widget.Header>
        <Widget.Title>{title}</Widget.Title>
      </Widget.Header>
      <Widget.Content className="!overflow-visible">
        <RowsBlock rows={rows} />
      </Widget.Content>
    </Widget>
  );
}

export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <ButtonIcon
      className="-ml-2 mt-0.5 shrink-0"
      label="Вернуться к списку"
      size="sm"
      variant="ghost"
      onPress={onBack}
    >
      <ArrowLeft className="size-5" />
    </ButtonIcon>
  );
}
