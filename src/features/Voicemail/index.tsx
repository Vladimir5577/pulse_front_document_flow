'use client';

import { ArrowRotateRight, BackwardStep, ForwardStep, Pause, Play } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import type { VoicemailMailbox, VoicemailRow } from '@/types/features/voicemail';

import { fetchVoicemailMailboxes, fetchVoicemailMessages } from './api';
import { formatVoicemailCaller, formatVoicemailDuration, toVoicemailRows, voicemailDownloadName } from './utils';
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
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrlsRef = useRef(new Map<string, string>());

  const totalNew = mailboxes.reduce((sum, item) => sum + item.newCount, 0);
  const visibleRows = useMemo(
    () =>
      mailboxFilter === ALL_MAILBOXES
        ? rows
        : rows.filter((row) => row.mailbox === mailboxFilter),
    [mailboxFilter, rows],
  );
  const currentRow = rows.find((row) => row.id === currentId) ?? null;
  const currentIndex = visibleRows.findIndex((row) => row.id === currentId);
  const prevRow = currentIndex > 0 ? visibleRows[currentIndex - 1] : undefined;
  const nextRow = currentIndex >= 0 ? visibleRows[currentIndex + 1] : undefined;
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
      setCurrentTime(0);
      setDuration(0);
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
          <div className="border-border bg-default/60 flex min-w-0 w-full flex-1 items-center gap-1 rounded-xl border px-1.5 py-1">
            <ButtonIcon
              label="Предыдущая запись"
              size="sm"
              variant="tertiary"
              isDisabled={!prevRow || loadingId !== null}
              onPress={() => prevRow && void playRow(prevRow)}
            >
              <BackwardStep className="size-4" />
            </ButtonIcon>
            <ButtonIcon
              label="Следующая запись"
              size="sm"
              variant="tertiary"
              isDisabled={!nextRow || loadingId !== null}
              onPress={() => nextRow && void playRow(nextRow)}
            >
              <ForwardStep className="size-4" />
            </ButtonIcon>
            <ButtonIcon
              label={isPlaying ? 'Пауза' : 'Слушать'}
              size="sm"
              variant="tertiary"
              isDisabled={!currentRow || loadingId !== null}
              isPending={loadingId !== null}
              onPress={() => currentRow && void playRow(currentRow)}
            >
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
            </ButtonIcon>
            <audio
              ref={audioRef}
              className="hidden"
              preload="none"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
              onDurationChange={(event) => setDuration(event.currentTarget.duration)}
              onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
            />
            <input
              type="range"
              min={0}
              max={Number.isFinite(duration) && duration > 0 ? duration : 0}
              step={0.1}
              value={Number.isFinite(currentTime) ? currentTime : 0}
              disabled={!currentRow || !Number.isFinite(duration) || duration <= 0}
              aria-label="Позиция записи"
              className="accent-accent min-w-0 h-1 flex-1 cursor-pointer disabled:cursor-default disabled:opacity-40"
              onChange={(event) => {
                const time = Number(event.target.value);
                const audio = audioRef.current;
                if (audio) audio.currentTime = time;
                setCurrentTime(time);
              }}
            />
            <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
              {formatVoicemailDuration(currentTime)}
              {' / '}
              {formatVoicemailDuration(
                Number.isFinite(duration) && duration > 0 ? duration : (currentRow?.durationSec ?? 0),
              )}
            </span>
          </div>
        </div>
      </Widget>
    </div>
  );
}
