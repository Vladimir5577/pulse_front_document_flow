'use client';

import { ArrowDownToLine, FunnelXmark, Handset, Pencil, Play, Plus } from '@gravity-ui/icons';
import { Button, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';

import { formatDateTimeHumanized, formatDayMonthTimeHumanized } from '@/lib/utils';
import type { VoicemailRow } from '@/types/features/voicemail';

import { formatVoicemailCaller, formatVoicemailDuration, formatVoicemailId } from './utils';
import { VoicemailStatusChip } from './VoicemailStatusChip';

type ColumnId =
  | 'id'
  | 'receivedAt'
  | 'caller'
  | 'mailbox'
  | 'duration'
  | 'status'
  | 'comment'
  | 'updatedBy'
  | 'actions';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'id', name: 'ID', className: 'w-[80px]' },
  { id: 'receivedAt', name: 'Когда', className: 'w-[140px]' },
  { id: 'caller', name: 'Звонящий', className: 'min-w-[160px]' },
  { id: 'mailbox', name: 'Ящик', className: 'min-w-[180px]' },
  { id: 'duration', name: 'Длительность', className: 'w-[110px]' },
  { id: 'status', name: 'Статус', className: 'w-[150px]' },
  { id: 'comment', name: 'Комментарий', className: 'min-w-[180px]' },
  { id: 'updatedBy', name: 'Кто менял', className: 'min-w-[160px]' },
  { id: 'actions', name: '', className: 'w-[460px]' },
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
  statusFilter: string;
  currentId: number | null;
  downloadingId: number | null;
  onPlay: (row: VoicemailRow) => void;
  onDownload: (row: VoicemailRow) => void;
  onProcess: (row: VoicemailRow) => void;
  onCreateTask: (row: VoicemailRow) => void;
  onResetFilters: () => void;
};

export function VoicemailTable({
  rows,
  loading,
  hasFilters,
  statusFilter,
  currentId,
  downloadingId,
  onPlay,
  onDownload,
  onProcess,
  onCreateTask,
  onResetFilters,
}: VoicemailTableProps) {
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
              ? 'По текущим фильтрам записей нет. Измените условия или сбросьте фильтры.'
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
    <Table variant="primary" className="p-0 lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]">
      <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
        <Table.Content aria-label="Голосовая почта" className="w-full min-w-[1480px] table-fixed">
          <Table.Header
            className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
            columns={TABLE_COLUMNS}
          >
            {(column) => (
              <Table.Column
                id={column.id}
                className={column.className}
                isRowHeader={column.id === 'caller'}
                aria-label={column.id === 'actions' ? 'Действия' : undefined}
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {rows.map((row, index) => {
              const isCurrent = row.id === currentId;
              const caller = formatVoicemailCaller(row.callerNumber, row.callerName);
              const comment = row.adminComment?.trim() ?? '';
              return (
                <Table.Row
                  key={row.id}
                  id={String(row.id)}
                  className={[
                    'cursor-pointer',
                    isCurrent ? '[&_td]:!bg-accent/15 hover:[&_td]:!bg-accent/20' : '',
                    index === rows.length - 1 ? '[&_td]:border-b-0' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onAction={() => {
                    if (row.hasAudio) onPlay(row);
                    else onProcess(row);
                  }}
                >
                  <Table.Cell className="w-[80px]">
                    <span className="font-mono text-sm tabular-nums" title={row.recordId}>
                      {formatVoicemailId(row.id)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="w-[140px]">
                    <span
                      className="text-muted whitespace-nowrap text-xs"
                      title={formatDateTimeHumanized(row.receivedAt)}
                    >
                      {formatDayMonthTimeHumanized(row.receivedAt)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="min-w-[160px]">
                    <span className="block truncate font-medium" title={caller}>
                      {caller}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="min-w-[180px]">
                    <span className="text-muted block truncate text-sm" title={row.mailbox}>
                      {row.mailboxName}
                      <span className="text-muted/80 ms-1 font-mono text-xs">{row.mailbox}</span>
                    </span>
                  </Table.Cell>
                  <Table.Cell className="w-[110px]">
                    <span className="font-mono text-sm tabular-nums">
                      {formatVoicemailDuration(row.durationSec)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="w-[150px]">
                    <VoicemailStatusChip status={row.status} />
                  </Table.Cell>
                  <Table.Cell className="min-w-[180px]">
                    <span className="text-muted block truncate text-sm" title={comment || undefined}>
                      {comment || '—'}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="min-w-[160px]">
                    <span
                      className="text-muted block truncate text-sm"
                      title={row.updatedBy?.name || undefined}
                    >
                      {row.updatedBy?.name || '—'}
                    </span>
                    {row.updatedAt ? (
                      <span
                        className="text-muted/80 block truncate text-xs"
                        title={formatDateTimeHumanized(row.updatedAt)}
                      >
                        {formatDayMonthTimeHumanized(row.updatedAt)}
                      </span>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell className="w-[460px]">
                    <div
                      className="flex items-center justify-end gap-1"
                      onClick={(event) => event.stopPropagation()}
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      {row.hasAudio ? (
                        <>
                          <Button size="sm" variant="tertiary" onPress={() => onPlay(row)}>
                            <Play className="size-4" />
                            Воспр.
                          </Button>
                          <Button
                            size="sm"
                            variant="tertiary"
                            isPending={downloadingId === row.id}
                            onPress={() => onDownload(row)}
                          >
                            <ArrowDownToLine className="size-4" />
                            Скачать
                          </Button>
                        </>
                      ) : (
                        <span className="text-muted px-2 text-xs" title={row.audioError}>
                          Нет записи
                        </span>
                      )}
                      <Button size="sm" variant="tertiary" onPress={() => onProcess(row)}>
                        <Pencil className="size-4" />
                        Обработать
                      </Button>
                      <Button size="sm" variant="primary" onPress={() => onCreateTask(row)}>
                        <Plus className="size-4" />
                        Создать задачу
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
