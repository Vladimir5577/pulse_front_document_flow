'use client';

import { ArrowDownToLine, Handset, Pause, Play } from '@gravity-ui/icons';
import { Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { formatDateTimeCompact, formatDateTimeHumanized } from '@/lib/utils';
import type { VoicemailRow } from '@/types/features/voicemail';

import { formatVoicemailCaller, formatVoicemailDuration } from './utils';

type ColumnId = 'play' | 'receivedAt' | 'caller' | 'mailbox' | 'duration' | 'download';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'play', name: '', className: 'w-[56px]' },
  { id: 'receivedAt', name: 'Когда', className: 'w-[150px]' },
  { id: 'caller', name: 'Звонящий', className: 'min-w-[180px]' },
  { id: 'mailbox', name: 'Ящик', className: 'min-w-[180px]' },
  { id: 'duration', name: 'Длительность', className: 'w-[120px]' },
  { id: 'download', name: '', className: 'w-[56px]' },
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
  currentId: string | null;
  isPlaying: boolean;
  loadingId: string | null;
  downloadingId: string | null;
  onPlay: (row: VoicemailRow) => void;
  onDownload: (row: VoicemailRow) => void;
};

export function VoicemailTable({
  rows,
  loading,
  currentId,
  isPlaying,
  loadingId,
  downloadingId,
  onPlay,
  onDownload,
}: VoicemailTableProps) {
  if (loading && rows.length === 0) {
    return <ListSkeleton />;
  }

  if (!loading && rows.length === 0) {
    return (
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <Handset className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Новых записей нет</EmptyState.Title>
          <EmptyState.Description>
            Новые обращения на голосовую почту появятся здесь. Архив API
            списком не отдаёт.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <Table variant="primary" className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]">
      <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
        <Table.Content aria-label="Голосовая почта" className="w-full min-w-[720px] table-fixed">
          <Table.Header
            className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
            columns={TABLE_COLUMNS}
          >
            {(column) => (
              <Table.Column
                id={column.id}
                className={column.className}
                isRowHeader={column.id === 'caller'}
                aria-label={
                  column.id === 'play'
                    ? 'Прослушать'
                    : column.id === 'download'
                      ? 'Скачать'
                      : undefined
                }
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {rows.map((row, index) => {
              const isCurrent = row.id === currentId;
              const caller = formatVoicemailCaller(row.callerNumber, row.callerName);
              return (
                <Table.Row
                  key={`${row.mailbox}-${row.id}`}
                  id={`${row.mailbox}-${row.id}`}
                  className={[
                    'cursor-pointer',
                    isCurrent ? '[&_td]:!bg-accent/15 hover:[&_td]:!bg-accent/20' : '',
                    index === rows.length - 1 ? '[&_td]:border-b-0' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onAction={() => onPlay(row)}
                >
                  <Table.Cell className="w-[56px]">
                    <ButtonIcon
                      label={isCurrent && isPlaying ? 'Пауза' : 'Слушать'}
                      size="sm"
                      variant={isCurrent ? 'primary' : 'secondary'}
                      isPending={loadingId === row.id}
                      onPress={() => onPlay(row)}
                    >
                      {isCurrent && isPlaying ? (
                        <Pause className="size-4" />
                      ) : (
                        <Play className="size-4" />
                      )}
                    </ButtonIcon>
                  </Table.Cell>
                  <Table.Cell className="w-[150px]">
                    <span
                      className="text-muted whitespace-nowrap text-xs"
                      title={formatDateTimeHumanized(row.receivedAt)}
                    >
                      {formatDateTimeCompact(row.receivedAt)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="min-w-[180px]">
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
                  <Table.Cell className="w-[120px]">
                    <span className="font-mono text-sm tabular-nums">
                      {formatVoicemailDuration(row.durationSec)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="w-[56px]">
                    <ButtonIcon
                      label="Скачать MP3"
                      size="sm"
                      variant="tertiary"
                      isPending={downloadingId === row.id}
                      onPress={() => onDownload(row)}
                    >
                      <ArrowDownToLine className="size-4" />
                    </ButtonIcon>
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
