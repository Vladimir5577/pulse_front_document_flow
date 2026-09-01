'use client';

import { ArrowRotateRight } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { DialogCreateTask } from '@/components/DialogCreateTask';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { downloadAuthedFile } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import type {
  VoicemailMailbox,
  VoicemailPatchPayload,
  VoicemailRow,
} from '@/types/features/voicemail';

import {
  fetchVoicemailMailboxes,
  fetchVoicemailMessages,
  patchVoicemailMessage,
} from './api';
import {
  ALL_VOICEMAIL_MAILBOXES,
  ALL_VOICEMAIL_STATUSES,
  DEFAULT_VOICEMAIL_PAGE_SIZE,
  VOICEMAIL_STATUS_CHOICES,
} from './constants';
import {
  buildVoicemailTaskText,
  formatVoicemailCaller,
  formatVoicemailId,
  formatVoicemailUserName,
  toVoicemailRow,
  voicemailDownloadName,
} from './utils';
import { VoicemailProcessDialog } from './VoicemailProcessDialog';
import { VoicemailTable } from './VoicemailTable';

const STATUS_TABS = [
  { value: ALL_VOICEMAIL_STATUSES, label: 'Все' },
  ...VOICEMAIL_STATUS_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
  })),
] as const;

export default function Voicemail() {
  const user = useAppSelector((state) => state.auth.user);
  const userRoles = user?.roles ?? [];
  const canView =
    userRoles.includes('ROLE_CITIZEN_APPEAL') ||
    userRoles.includes('ROLE_ANALYTIC') ||
    userRoles.includes('ROLE_ADMIN');

  const [mailboxes, setMailboxes] = useState<VoicemailMailbox[]>([]);
  const [rows, setRows] = useState<VoicemailRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('new');
  const [mailboxFilter, setMailboxFilter] = useState(ALL_VOICEMAIL_MAILBOXES);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewRow, setPreviewRow] = useState<VoicemailRow | null>(null);
  const [processRow, setProcessRow] = useState<VoicemailRow | null>(null);
  const [createTaskRow, setCreateTaskRow] = useState<VoicemailRow | null>(null);

  const hasFilters =
    mailboxFilter !== ALL_VOICEMAIL_MAILBOXES || Boolean(dateFrom) || Boolean(dateTo);
  const mailboxLabel =
    mailboxFilter === ALL_VOICEMAIL_MAILBOXES
      ? 'Все ящики'
      : (() => {
          const item = mailboxes.find((mailbox) => mailbox.mailbox === mailboxFilter);
          return item ? `${item.name} · ${item.mailbox}` : mailboxFilter;
        })();

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summary, pack] = await Promise.all([
        fetchVoicemailMailboxes(),
        fetchVoicemailMessages(page, {
          status: statusFilter === ALL_VOICEMAIL_STATUSES ? undefined : statusFilter,
          mailbox: mailboxFilter === ALL_VOICEMAIL_MAILBOXES ? undefined : mailboxFilter,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        }, DEFAULT_VOICEMAIL_PAGE_SIZE),
      ]);
      setMailboxes(summary.items);
      setRows(pack.items.map(toVoicemailRow));
      setTotal(pack.pagination.total);
      setPages(pack.pagination.pages);
      if (
        page > 1 &&
        pack.items.length === 0 &&
        pack.pagination.pages > 0 &&
        pack.pagination.pages !== page
      ) {
        setPage(pack.pagination.pages);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить голосовую почту');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, mailboxFilter, page, statusFilter]);

  useEffect(() => {
    if (!canView) return;
    void loadList();
  }, [canView, loadList]);

  const resetFilters = useCallback(() => {
    setStatusFilter('new');
    setMailboxFilter(ALL_VOICEMAIL_MAILBOXES);
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((key: Key) => {
    setStatusFilter(String(key));
    setPage(1);
  }, []);

  const handleDownload = useCallback(async (row: VoicemailRow) => {
    if (!row.hasAudio) return;
    setDownloadingId(row.id);
    try {
      await downloadAuthedFile(row.audioUrl, voicemailDownloadName(row));
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const handleSaveProcess = useCallback(
    async (payload: VoicemailPatchPayload) => {
      if (!processRow) return;
      const updatedByName = formatVoicemailUserName(user);
      setSaving(true);
      try {
        const updated = await patchVoicemailMessage(processRow.id, {
          ...payload,
          ...(updatedByName ? { updatedByName } : {}),
        });
        const nextRow = toVoicemailRow(updated);
        setRows((current) =>
          current.map((row) => (row.id === nextRow.id ? nextRow : row)),
        );
        setProcessRow(null);
        toast.success('Обращение обновлено');
        void loadList();
      } catch {
        // apiFetch toast
      } finally {
        setSaving(false);
      }
    },
    [loadList, processRow, user],
  );

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра голосовой почты.
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden px-2 pt-3 pb-0 md:px-6">
      <Widget className="flex w-full min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        <Widget.Header className="flex h-auto flex-col gap-3 py-0 pl-0">
          <div className="flex w-full flex-wrap items-end gap-2">
            <Select
              className="min-w-0 flex-1 sm:min-w-[260px] sm:max-w-[320px] sm:flex-none"
              value={mailboxFilter}
              onChange={(value: Key | null) => {
                if (value == null) return;
                setMailboxFilter(String(value));
                setPage(1);
              }}
              aria-label="Ящик голосовой почты"
            >
              <Label>Ящик</Label>
              <Select.Trigger>
                <Select.Value>{mailboxLabel}</Select.Value>
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover className="rounded-xl">
                <ListBox>
                  <ListBox.Item id={ALL_VOICEMAIL_MAILBOXES} textValue="Все ящики">
                    Все ящики
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {mailboxes.map((item) => (
                    <ListBox.Item
                      key={item.mailbox}
                      id={item.mailbox}
                      textValue={`${item.name} ${item.mailbox}`}
                    >
                      {item.name}
                      <span className="text-muted ms-1 font-mono text-xs">{item.mailbox}</span>
                      {item.total > 0 ? ` · ${item.total}` : ''}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <div className="flex min-w-[160px] flex-1 flex-col gap-1.5 sm:max-w-[200px] sm:flex-none">
              <Label>Дата от</Label>
              <DocumentsFlowDateFilter
                aria-label="Дата от"
                value={dateFrom}
                onChange={(value) => {
                  setDateFrom(value);
                  setPage(1);
                }}
              />
            </div>
            <div className="flex min-w-[160px] flex-1 flex-col gap-1.5 sm:max-w-[200px] sm:flex-none">
              <Label>Дата до</Label>
              <DocumentsFlowDateFilter
                aria-label="Дата до"
                value={dateTo}
                onChange={(value) => {
                  setDateTo(value);
                  setPage(1);
                }}
              />
            </div>
            <ButtonIcon
              label="Обновить список"
              size="md"
              variant="secondary"
              isPending={loading}
              onPress={() => void loadList()}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
            <Widget.Description className="shrink-0 sm:ms-auto sm:text-end">
              Всего: {total}
            </Widget.Description>
          </div>
          <Segment
            aria-label="Фильтр по статусу"
            className="w-full"
            selectedKey={statusFilter}
            size="sm"
            onSelectionChange={handleStatusChange}
          >
            {STATUS_TABS.map((tab) => (
              <Segment.Item key={tab.value} className="min-w-fit flex-1" id={tab.value}>
                {tab.label}
              </Segment.Item>
            ))}
          </Segment>
        </Widget.Header>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
          <VoicemailTable
            rows={rows}
            loading={loading}
            hasFilters={hasFilters}
            statusFilter={statusFilter}
            currentId={previewRow?.id ?? processRow?.id ?? null}
            downloadingId={downloadingId}
            onPlay={setPreviewRow}
            onDownload={(row) => void handleDownload(row)}
            onProcess={setProcessRow}
            onCreateTask={setCreateTaskRow}
            onResetFilters={resetFilters}
          />
        </div>

        {pages > 1 ? (
          <Pagination
            currentPage={page}
            totalPages={pages}
            totalItems={total}
            itemsPerPage={DEFAULT_VOICEMAIL_PAGE_SIZE}
            isLoading={loading}
            onPageChange={setPage}
          />
        ) : null}
      </Widget>
      {previewRow?.hasAudio ? (
        <DialogAudioPreview
          filename={voicemailDownloadName(previewRow)}
          url={previewRow.audioUrl}
          downloadUrl={previewRow.audioUrl}
          isOpen
          onOpenChange={(open) => {
            if (!open) setPreviewRow(null);
          }}
        />
      ) : null}
      <VoicemailProcessDialog
        row={processRow}
        isOpen={processRow != null}
        saving={saving}
        onOpenChange={(open) => {
          if (!open) setProcessRow(null);
        }}
        onSave={handleSaveProcess}
      />
      {createTaskRow ? (
        <DialogCreateTask
          isOpen
          onOpenChange={(open) => {
            if (!open) setCreateTaskRow(null);
          }}
          defaultTitle={`Голосовое обращение ${formatVoicemailId(createTaskRow.id)} · ${formatVoicemailCaller(createTaskRow.callerNumber, createTaskRow.callerName)}`}
          defaultDescription={buildVoicemailTaskText(createTaskRow)}
          sourceFiles={
            createTaskRow.hasAudio
              ? [
                  {
                    url: createTaskRow.audioUrl,
                    downloadUrl: createTaskRow.audioUrl,
                    originalName: voicemailDownloadName(createTaskRow),
                    mimeType: 'audio/mpeg',
                  },
                ]
              : []
          }
          sourceFilesLabel="Добавить запись голосового обращения"
          sourceFilesPreview={
            createTaskRow.hasAudio ? (
              <div className="border-border bg-default flex items-center gap-3 rounded-xl border p-2">
                <span className="bg-violet-500 flex size-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase">
                  mp3
                </span>
                <span className="text-foreground min-w-0 truncate text-sm font-medium">
                  {voicemailDownloadName(createTaskRow)}
                </span>
              </div>
            ) : undefined
          }
        />
      ) : null}
    </div>
  );
}
