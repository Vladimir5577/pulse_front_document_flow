'use client';

import { ArrowRotateRight } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import type { VoicemailMailbox, VoicemailRow } from '@/types/features/voicemail';

import { fetchVoicemailMailboxes, fetchVoicemailMessages } from './api';
import { formatVoicemailCaller, toVoicemailRows, voicemailDownloadName } from './utils';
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
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrlsRef = useRef(new Map<string, string>());
  const visibleRowsRef = useRef<VoicemailRow[]>([]);

  const totalNew = mailboxes.reduce((sum, item) => sum + item.newCount, 0);
  const visibleRows = useMemo(
    () =>
      mailboxFilter === ALL_MAILBOXES
        ? rows
        : rows.filter((row) => row.mailbox === mailboxFilter),
    [mailboxFilter, rows],
  );
  visibleRowsRef.current = visibleRows;
  const currentRow = rows.find((row) => row.id === currentId) ?? null;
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

  useEffect(() => {
    const objectUrls = objectUrlsRef.current;
    return () => {
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.clear();
    };
  }, []);

  const playRow = useCallback(async (row: VoicemailRow) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (currentId === row.id) {
      if (audio.paused) {
        await audio.play();
      } else {
        audio.pause();
      }
      return;
    }

    setLoadingId(row.id);
    try {
      let src = objectUrlsRef.current.get(row.id);
      if (!src) {
        const blob = await fetchAuthedBlob(row.audioUrl);
        src = URL.createObjectURL(blob);
        objectUrlsRef.current.set(row.id, src);
      }
      audio.src = src;
      setCurrentId(row.id);
      await audio.play();
    } finally {
      setLoadingId(null);
    }
  }, [currentId]);

  const handleDownload = useCallback(async (row: VoicemailRow) => {
    setDownloadingId(row.id);
    try {
      await downloadAuthedFile(row.audioUrl, voicemailDownloadName(row));
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const handleEnded = useCallback(() => {
    const list = visibleRowsRef.current;
    const index = list.findIndex((row) => row.id === currentId);
    const next = index >= 0 ? list[index + 1] : undefined;
    if (next) {
      void playRow(next);
      return;
    }
    setIsPlaying(false);
  }, [currentId, playRow]);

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
        <Widget.Header className="flex h-auto flex-col gap-3 py-0 sm:flex-row sm:items-center sm:justify-between">
          <Widget.Description className="shrink-0">
            Новых записей: {totalNew}
            {truncated ? '. Показана только часть — подтверждение в API ещё не подключено' : ''}
          </Widget.Description>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <Select
              className="w-full sm:min-w-[240px] sm:max-w-[280px]"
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
            currentId={currentId}
            isPlaying={isPlaying}
            loadingId={loadingId}
            downloadingId={downloadingId}
            onPlay={(row) => void playRow(row)}
            onDownload={(row) => void handleDownload(row)}
          />
        </div>

        <div className="border-separator flex shrink-0 flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center">
          <div className="min-w-0 sm:w-56">
            <p className="truncate text-sm font-medium">
              {currentRow
                ? formatVoicemailCaller(currentRow.callerNumber, currentRow.callerName)
                : 'Выберите запись'}
            </p>
            <p className="text-muted truncate text-xs">
              {currentRow ? `${currentRow.mailboxName} · ${currentRow.mailbox}` : ' '}
            </p>
          </div>
          <audio
            ref={audioRef}
            className="min-w-0 w-full flex-1"
            controls
            preload="none"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={handleEnded}
          />
        </div>
      </Widget>
    </div>
  );
}
