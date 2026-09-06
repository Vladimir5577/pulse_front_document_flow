'use client';

import { FunnelXmark, Handset, Play } from '@gravity-ui/icons';
import { Button, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { formatDateTimeCompact, formatDateTimeHumanized } from '@/lib/utils';
import type { VoicemailRow } from '@/types/features/voicemail';

import { formatVoicemailCaller, formatVoicemailDuration, formatVoicemailId, voicemailDownloadName } from './utils';
import { VoicemailStatusChip } from './VoicemailStatusChip';

type ColumnId = 'id' | 'caller' | 'mailbox' | 'receivedAt' | 'duration' | 'play';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'id', name: '№', className: 'w-[160px]' },
  { id: 'play', name: 'Прослушать', className: 'w-[112px]' },
  { id: 'caller', name: 'Телефон абонента', className: 'w-[160px]' },
  { id: 'mailbox', name: 'Ящик', className: 'w-full min-w-0' },
  { id: 'receivedAt', name: 'Когда звонили', className: 'w-[120px]' },
  { id: 'duration', name: 'Длит.', className: 'w-[72px]' },
];

function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <Skeleton className="h-4 w-28 rounded" />
          <Skeleton className="h-4 w-40 max-w-full flex-1 rounded" />
          <Skeleton className="hidden h-4 w-16 rounded sm:block" />
        </div>
      ))}
    </div>
  );
}

type VoicemailTableProps = {
  rows: VoicemailRow[];
  loading: boolean;
  hasFilters: boolean;
  /** Поиск просмотрел не всё: пустой результат ещё не значит «нет записей» (FE-23). */
  scanTruncated?: boolean;
  statusFilter: string;
  selectedId: number | null;
  onSelect: (row: VoicemailRow) => void;
  onResetFilters: () => void;
};

export function VoicemailTable({
  rows,
  loading,
  hasFilters,
  scanTruncated = false,
  statusFilter,
  selectedId,
  onSelect,
  onResetFilters,
}: VoicemailTableProps) {
  const [previewRow, setPreviewRow] = useState<VoicemailRow | null>(null);

  if (loading && rows.length === 0) {
    return <ListSkeleton />;
  }

  if (!loading && rows.length === 0) {
    return (
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            {hasFilters ? (
              <FunnelXmark className="size-6" />
            ) : (
              <Handset className="size-6" />
            )}
          </EmptyState.Media>
          <EmptyState.Title>
            {hasFilters
              ? 'Ничего не найдено'
              : statusFilter === 'new'
                ? 'Новых записей нет'
                : 'Обращений нет'}
          </EmptyState.Title>
          <EmptyState.Description>
            {hasFilters
              ? scanTruncated
                ? 'Среди последних просмотренных записей совпадений нет, а глубже поиск по номеру не смотрит. Сузьте период фильтрами «Дата от/до».'
                : 'По текущим фильтрам записей нет. Измените условия или сбросьте фильтры.'
              : statusFilter === 'new'
                ? 'Новые обращения появятся после ночной выгрузки с АТС. Архив — во вкладках «Все» и «Отработано».'
                : 'Обращения с АТС появятся здесь после ночной выгрузки.'}
          </EmptyState.Description>
        </EmptyState.Header>
        {hasFilters ? (
          <EmptyState.Content>
            <Button variant="secondary" size="sm" onPress={onResetFilters}>
              Сбросить фильтры
            </Button>
          </EmptyState.Content>
        ) : null}
      </EmptyState>
    );
  }

  return (
    <>
      <Table variant="primary" className="p-0 lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]">
        <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
          <Table.Content aria-label="Голосовая почта" className="w-full min-w-[680px] table-fixed">
            <Table.Header
              className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
              columns={TABLE_COLUMNS}
            >
              {(column) => (
                <Table.Column
                  id={column.id}
                  className={column.className}
                  isRowHeader={column.id === 'id'}
                >
                  {column.name}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {rows.map((row, index) => {
                const isSelected = row.id === selectedId;
                const caller = formatVoicemailCaller(row.callerNumber, row.callerName);
                return (
                  <Table.Row
                    key={row.id}
                    id={String(row.id)}
                    className={[
                      'cursor-pointer',
                      isSelected ? '[&_td]:!bg-accent/15 hover:[&_td]:!bg-accent/20' : '',
                      index === rows.length - 1 ? '[&_td]:border-b-0' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onAction={() => onSelect(row)}
                  >
                    <Table.Cell className="w-[160px]">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="text-foreground mr-1 font-mono font-bold"
                          title={row.recordId}
                        >
                          {formatVoicemailId(row.id)}
                        </span>
                        <VoicemailStatusChip status={row.status} />
                      </span>
                    </Table.Cell>
                    <Table.Cell className="w-[112px]">
                      {row.hasAudio ? (
                        <ButtonIcon
                          label="Прослушать"
                          size="sm"
                          variant="tertiary"
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => event.stopPropagation()}
                          onPress={() => setPreviewRow(row)}
                        >
                          <Play className="size-4" />
                        </ButtonIcon>
                      ) : null}
                    </Table.Cell>
                    <Table.Cell className="w-[140px]">
                      <span className="block truncate font-medium" title={caller}>
                        {caller}
                      </span>
                    </Table.Cell>
                    <Table.Cell className="w-full min-w-0">
                      <span className="text-foreground block truncate text-sm" title={row.mailbox}>
                        {row.mailboxName} ({row.mailbox})
                      </span>
                    </Table.Cell>
                    <Table.Cell className="w-[120px]">
                      <span
                        className="text-foreground whitespace-nowrap text-xs"
                        title={formatDateTimeHumanized(row.receivedAt)}
                      >
                        {formatDateTimeCompact(row.receivedAt)}
                      </span>
                    </Table.Cell>
                    <Table.Cell className="w-[72px]">
                      <span className="font-mono text-sm whitespace-nowrap tabular-nums">
                        {formatVoicemailDuration(row.durationSec)}
                      </span>
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      <DialogAudioPreview
        filename={previewRow ? voicemailDownloadName(previewRow) : ''}
        isOpen={previewRow != null}
        url={previewRow?.audioUrl ?? ''}
        onOpenChange={(open) => {
          if (!open) setPreviewRow(null);
        }}
      />
    </>
  );
}
