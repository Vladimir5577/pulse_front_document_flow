'use client';

import { ArrowRotateRight } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { DialogCreateTask } from '@/components/DialogCreateTask';
import { downloadAuthedFile } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import type { VoicemailMailbox, VoicemailRow } from '@/types/features/voicemail';

import { fetchVoicemailMailboxes, fetchVoicemailMessages } from './api';
import {
  buildVoicemailTaskText,
  formatVoicemailCaller,
  formatVoicemailId,
  toVoicemailRows,
  voicemailDownloadName,
} from './utils';
import { VoicemailTable } from './VoicemailTable';

const ALL_MAILBOXES = 'all';

export default function Voicemail() {
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView =
    userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const [mailboxes, setMailboxes] = useState<VoicemailMailbox[]>([]);
  const [rows, setRows] = useState<VoicemailRow[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [mailboxFilter, setMailboxFilter] = useState(ALL_MAILBOXES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewRow, setPreviewRow] = useState<VoicemailRow | null>(null);
  const [createTaskRow, setCreateTaskRow] = useState<VoicemailRow | null>(null);

  const totalNew = mailboxes.reduce((sum, item) => sum + item.newCount, 0);
  const visibleRows = useMemo(
    () =>
      mailboxFilter === ALL_MAILBOXES
        ? rows
        : rows.filter((row) => row.mailbox === mailboxFilter),
    [mailboxFilter, rows],
  );
  const mailboxLabel =
    mailboxFilter === ALL_MAILBOXES
      ? 'Все ящики'
      : mailboxes.find((item) => item.mailbox === mailboxFilter)?.name ?? mailboxFilter;

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await fetchVoicemailMailboxes();
      const inbox = summary.items.filter((item) => item.newCount > 0);
      const packs = await Promise.all(inbox.map((item) => fetchVoicemailMessages(item.mailbox)));
      setMailboxes(summary.items);
      setRows(toVoicemailRows(packs.flatMap((pack) => pack.items), summary.items));
      setTruncated(packs.some((pack) => pack.truncated));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить голосовую почту');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canView) return;
    void loadInbox();
  }, [canView, loadInbox]);

  const handleDownload = useCallback(async (row: VoicemailRow) => {
    setDownloadingId(row.id);
    try {
      await downloadAuthedFile(row.audioUrl, voicemailDownloadName(row));
    } finally {
      setDownloadingId(null);
    }
  }, []);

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
        <Widget.Header className="flex h-auto flex-col gap-3 py-0 pl-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Select
              className="min-w-0 flex-1 sm:min-w-[240px] sm:max-w-[280px] sm:flex-none"
              value={mailboxFilter}
              onChange={(value: Key | null) => {
                if (value == null) return;
                setMailboxFilter(String(value));
              }}
              aria-label="Ящик голосовой почты"
            >
              <Label className="sr-only">Ящик</Label>
              <Select.Trigger>
                <Select.Value>{mailboxLabel}</Select.Value>
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover className="rounded-xl">
                <ListBox>
                  <ListBox.Item id={ALL_MAILBOXES} textValue="Все ящики">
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
                      {item.newCount > 0 ? ` · ${item.newCount}` : ''}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <ButtonIcon
              label="Обновить список"
              size="md"
              variant="secondary"
              isPending={loading}
              onPress={() => void loadInbox()}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
          </div>
          <Widget.Description className="shrink-0 sm:text-end">
            Новых записей: {totalNew}
            {truncated ? '. Показана только часть — подтверждение в API ещё не подключено' : ''}
          </Widget.Description>
        </Widget.Header>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
          <VoicemailTable
            rows={visibleRows}
            loading={loading}
            currentId={previewRow?.id ?? null}
            downloadingId={downloadingId}
            onPlay={setPreviewRow}
            onDownload={(row) => void handleDownload(row)}
            onCreateTask={setCreateTaskRow}
          />
        </div>
      </Widget>
      {previewRow ? (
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
      {createTaskRow ? (
        <DialogCreateTask
          isOpen
          onOpenChange={(open) => {
            if (!open) setCreateTaskRow(null);
          }}
          defaultTitle={`Голосовое обращение ${formatVoicemailId(createTaskRow.id)} · ${formatVoicemailCaller(createTaskRow.callerNumber, createTaskRow.callerName)}`}
          defaultDescription={buildVoicemailTaskText(createTaskRow)}
          sourceFiles={[
            {
              url: createTaskRow.audioUrl,
              downloadUrl: createTaskRow.audioUrl,
              originalName: voicemailDownloadName(createTaskRow),
              mimeType: 'audio/mpeg',
            },
          ]}
          sourceFilesLabel="Добавить запись голосового обращения"
          sourceFilesPreview={
            <div className="border-border bg-default flex items-center gap-3 rounded-xl border p-2">
              <span className="bg-violet-500 flex size-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase">
                mp3
              </span>
              <span className="text-foreground min-w-0 truncate text-sm font-medium">
                {voicemailDownloadName(createTaskRow)}
              </span>
            </div>
          }
        />
      ) : null}
    </div>
  );
}
