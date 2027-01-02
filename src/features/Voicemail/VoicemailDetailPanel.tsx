'use client';

import { ArrowDownToLine, ArrowLeft, CircleCheck, CircleXmark, Clock, Pause, Play, Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, IconChevronRight, Slider, TextArea, TextField } from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useEffect, useRef, useState } from 'react';

import { ButtonCopy } from '@/components/ButtonCopy';
import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import { DialogCreateTask } from '@/components/DialogCreateTask';
import { toast } from '@/components/Toast';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { voicemailPlayed } from '@/redux/voicemail/voicemailSlice';
import { patchVoicemailMessage } from '@/redux/voicemail/voicemailThunk';
import type {
  VoicemailPatchPayload,
  VoicemailRow,
  VoicemailStatus,
  VoicemailUserRef,
} from '@/types/features/voicemail';

import { VOICEMAIL_STATUS_CHOICES } from './constants';
import { VoicemailListenersDialog } from './VoicemailListenersDialog';
import {
  buildVoicemailTaskText,
  buildVoicemailTaskTitle,
  formatVoicemailCaller,
  formatVoicemailDuration,
  formatVoicemailId,
  voicemailDownloadName,
} from './utils';

const STATUS_ACTIONS = VOICEMAIL_STATUS_CHOICES.filter((choice) => choice.value !== 'new');

const STATUS_ICON = {
  in_progress: Clock,
  spam: CircleXmark,
  done: CircleCheck,
} as const;

function formatAuthorship(by: VoicemailUserRef | null, at: string | null): string | null {
  if (!by && !at) return null;
  return `Изменил(а) ${by?.name ?? '—'}${at ? ` · ${formatDateTimeHumanized(at)}` : ''}`;
}

function formatPlayCount(count: number): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'прослушивание'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'прослушивания'
        : 'прослушиваний';
  return `${n} ${word}`;
}

const STATUS_SEGMENT_CLASS = {
  in_progress:
    'data-[selected=true]:text-warning-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-warning',
  spam: 'data-[selected=true]:text-background [&[data-selected=true]_[data-slot=segment-indicator]]:bg-foreground',
  done: 'data-[selected=true]:text-success-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-success',
} as const;

type VoicemailDetailPanelProps = {
  row: VoicemailRow;
  /** Узкий экран: карточка вместо списка, кнопка возвращает к нему. */
  onBack?: () => void;
  /** Широкий экран: шеврон закрывает правую панель. */
  onClose?: () => void;
};

export function VoicemailDetailPanel({
  row,
  onBack,
  onClose,
}: VoicemailDetailPanelProps) {
  const dispatch = useAppDispatch();
  const isAdmin = useAppSelector((state) => state.auth.user?.roles.includes('ROLE_ADMIN') ?? false);
  const saving = useAppSelector((state) => state.voicemail.saving);
  const [adminComment, setAdminComment] = useState(row.adminComment ?? '');
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [playsOpen, setPlaysOpen] = useState(false);

  useEffect(() => {
    setAdminComment(row.adminComment ?? '');
  }, [row.id, row.adminComment]);

  const caller = formatVoicemailCaller(row.callerNumber, row.callerName);
  const trimmedComment = adminComment.trim();
  const commentChanged = trimmedComment !== (row.adminComment?.trim() ?? '');
  const filename = voicemailDownloadName(row);
  const statusAuthorship = formatAuthorship(row.statusBy, row.statusAt);
  const commentAuthorship = formatAuthorship(row.commentBy, row.commentAt);

  const handlePatch = async (payload: VoicemailPatchPayload) => {
    const ok = await dispatch(patchVoicemailMessage(row.id, payload));
    if (ok) toast.success(payload.status ? 'Статус обновлён' : 'Комментарий сохранён');
  };

  const handleStatusChange = async (status: string) => {
    if (row.status === status) return;
    await handlePatch({ status: status as VoicemailStatus });
  };

  const handleSaveComment = async () => {
    if (!commentChanged) return;
    await handlePatch({ adminComment: trimmedComment });
  };

  const handlePlayed = () => {
    dispatch(voicemailPlayed(row.id));
  };

  const handleDownload = async () => {
    if (!row.hasAudio) return;
    setDownloading(true);
    try {
      await downloadAuthedFile(row.audioUrl, filename);
      handlePlayed();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="app-scrollbar flex min-h-0 w-full flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-4">
        <div className="flex shrink-0 items-start gap-2">
          {onBack ? (
            <ButtonIcon label="Вернуться к списку" size="sm" variant="ghost" onPress={onBack}>
              <ArrowLeft className="size-5" />
            </ButtonIcon>
          ) : onClose ? (
            <ButtonIcon
              className="shrink-0"
              label="Скрыть панель обращения"
              size="sm"
              variant="tertiary"
              onPress={onClose}
            >
              <IconChevronRight className="size-4" />
            </ButtonIcon>
          ) : null}
          <div className="ms-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
            <ButtonCopy
              className="shrink-0"
              textToCopy={buildVoicemailTaskText(row)}
              successMessage="Содержимое обращения скопировано"
            >
              Скопировать все
            </ButtonCopy>
            <Button size="sm" variant="primary" onPress={() => setCreateTaskOpen(true)}>
              <Plus className="size-4" />
              Создать задачу
            </Button>
          </div>
          <DialogCreateTask
            isOpen={createTaskOpen}
            onOpenChange={setCreateTaskOpen}
            defaultTitle={buildVoicemailTaskTitle(row)}
            defaultDescription={buildVoicemailTaskText(row)}
            sourceFiles={
              row.hasAudio
                ? [
                  {
                    url: row.audioUrl,
                    downloadUrl: row.audioUrl,
                    originalName: filename,
                    mimeType: 'audio/mpeg',
                  },
                ]
                : []
            }
            sourceFilesLabel="Добавить запись голосового обращения"
            sourceFilesPreview={
              row.hasAudio ? (
                <div className="border-border bg-default flex items-center gap-3 rounded-xl border p-2">
                  <span className="bg-accent flex size-11 shrink-0 items-center justify-center rounded-lg text-2xs font-semibold text-accent-foreground uppercase">
                    mp3
                  </span>
                  <span className="text-foreground min-w-0 truncate text-sm font-medium">
                    {filename}
                  </span>
                </div>
              ) : undefined
            }
          />
        </div>

        <div className="border-border bg-default/60 shrink-0 rounded-xl border p-3">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex min-w-0 items-center gap-1">
                <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
                  Голосовое обращение {formatVoicemailId(row.id)}
                </h1>
                <ButtonCopy
                  className="text-muted ml-1 shrink-0"
                  label="Скопировать номер обращения"
                  successMessage="Номер обращения скопирован"
                  textToCopy={`Голосовое обращение ${formatVoicemailId(row.id)}`}
                />
              </div>
              <p className="text-muted text-xs leading-snug break-words sm:text-sm">
                {row.callerNumber.trim() ? (
                  <a
                    className="hover:text-accent hover:underline"
                    href={`tel:${row.callerNumber.trim()}`}
                    title="Звонящий"
                  >
                    {caller}
                  </a>
                ) : (
                  <span title="Звонящий">{caller}</span>
                )}
                {' · '}
                <span title="Ящик">
                  {row.mailboxName} · {row.mailbox}
                </span>
                {' · '}
                <span title="Дата поступления">{formatDateTimeHumanized(row.receivedAt)}</span>
                {' · '}
                <span title="Длительность">{formatVoicemailDuration(row.durationSec)}</span>
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Изменить статус</p>
              {statusAuthorship ? (
                <p className="text-muted text-xs">{statusAuthorship}</p>
              ) : null}
              <Segment
                aria-label="Изменить статус обращения"
                className="w-full min-w-0"
                isDisabled={saving}
                selectedKey={row.status === 'new' ? null : row.status}
                onSelectionChange={(key: Key) => {
                  void handleStatusChange(String(key));
                }}
              >
                {STATUS_ACTIONS.map((choice) => {
                  const Icon = STATUS_ICON[choice.value];
                  return (
                    <Segment.Item
                      key={choice.value}
                      className={`min-w-0 flex-1 ${STATUS_SEGMENT_CLASS[choice.value]}`}
                      id={choice.value}
                    >
                      <Icon className="hidden size-4 shrink-0 sm:block" />
                      <span className="truncate">{choice.label}</span>
                    </Segment.Item>
                  );
                })}
              </Segment>
            </div>
          </div>
        </div>

        <Widget className="w-full shrink-0">
          <Widget.Header className="flex h-auto flex-row items-center justify-between">
            <Widget.Title>Запись</Widget.Title>
            {row.hasAudio ? (
              <Button
                size="sm"
                variant="tertiary"
                isPending={downloading}
                onPress={() => void handleDownload()}
              >
                <ArrowDownToLine className="size-4" />
                Скачать
              </Button>
            ) : null}
          </Widget.Header>
          <Widget.Content className="flex flex-col gap-2">
            {row.hasAudio ? (
              <VoicemailAudioPlayer
                durationSec={row.durationSec}
                url={row.audioUrl}
                onPlayed={handlePlayed}
              />
            ) : (
              <p className="text-danger text-sm" role="alert">
                {row.audioError || 'Записи нет'}
              </p>
            )}
            {isAdmin ? (
              <ButtonLink
                className="self-start"
                aria-label="Кто слушал запись"
                onPress={() => setPlaysOpen(true)}
              >
                {formatPlayCount(row.playCount)}
              </ButtonLink>
            ) : null}
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Комментарий администратора</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-3">
            {commentAuthorship ? (
              <p className="text-muted text-xs">{commentAuthorship}</p>
            ) : null}
            <TextField aria-label="Комментарий администратора">
              <TextArea
                rows={5}
                value={adminComment}
                onChange={(event) => setAdminComment(event.target.value)}
                placeholder="Что сделали по обращению"
              />
            </TextField>
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                isPending={saving}
                isDisabled={!commentChanged}
                onPress={() => void handleSaveComment()}
              >
                Сохранить комментарий
              </Button>
            </div>
          </Widget.Content>
        </Widget>
      </div>
      {isAdmin ? (
        <VoicemailListenersDialog
          isOpen={playsOpen}
          messageId={row.id}
          onOpenChange={setPlaysOpen}
        />
      ) : null}
    </>
  );
}

function VoicemailAudioPlayer({
  durationSec,
  url,
  onPlayed,
}: {
  durationSec: number;
  url: string;
  onPlayed?: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSec);
  const audioRef = useRef<HTMLAudioElement>(null);
  const seekingRef = useRef(false);
  const blobUrlRef = useRef<string | null>(null);
  const playAfterLoadRef = useRef(false);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!blobUrl || !playAfterLoadRef.current) return;
    playAfterLoadRef.current = false;
    void audioRef.current?.play().catch(() => undefined);
  }, [blobUrl]);

  const durationSafe = Number.isFinite(duration) && duration > 0 ? duration : 0;

  const seekTo = (value: number | number[]) => {
    const time = Array.isArray(value) ? value[0] : value;
    const audio = audioRef.current;
    if (audio) audio.currentTime = time;
    setCurrentTime(time);
  };

  const togglePlay = async () => {
    if (loading) return;
    const audio = audioRef.current;
    if (audio) {
      if (audio.paused) await audio.play();
      else audio.pause();
      return;
    }

    playAfterLoadRef.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const blob = await fetchAuthedBlob(url);
      const audioBlob = blob.type.startsWith('audio/')
        ? blob
        : new Blob([blob], { type: 'audio/mpeg' });
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const objectUrl = URL.createObjectURL(audioBlob);
      blobUrlRef.current = objectUrl;
      setBlobUrl(objectUrl);
      onPlayed?.();
    } catch {
      playAfterLoadRef.current = false;
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border-border bg-default/60 flex w-full items-center gap-2 rounded-xl border px-2 py-2">
      <ButtonIcon
        label={isPlaying ? 'Пауза' : 'Слушать'}
        size="sm"
        variant="tertiary"
        isPending={loading}
        onPress={() => void togglePlay()}
      >
        {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
      </ButtonIcon>
      {blobUrl ? (
        <audio
          ref={audioRef}
          className="hidden"
          src={blobUrl}
          onDurationChange={(event) => {
            const next = event.currentTarget.duration;
            if (Number.isFinite(next) && next > 0) setDuration(next);
          }}
          onEnded={() => setIsPlaying(false)}
          onLoadedMetadata={(event) => {
            const next = event.currentTarget.duration;
            if (Number.isFinite(next) && next > 0) setDuration(next);
          }}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
          onTimeUpdate={(event) => {
            if (!seekingRef.current) setCurrentTime(event.currentTarget.currentTime);
          }}
        />
      ) : null}
      {failed ? (
        <p className="text-muted flex-1 text-sm" role="alert">
          Не удалось загрузить аудио
        </p>
      ) : (
        <Slider
          aria-label="Позиция записи"
          className="min-w-0 flex-1"
          isDisabled={!blobUrl || durationSafe <= 0}
          maxValue={durationSafe || 1}
          minValue={0}
          step={0.1}
          value={Number.isFinite(currentTime) ? currentTime : 0}
          onChange={(value) => {
            seekingRef.current = true;
            seekTo(value);
          }}
          onChangeEnd={() => {
            seekingRef.current = false;
          }}
        >
          <Slider.Track>
            <Slider.Fill />
            <Slider.Thumb />
          </Slider.Track>
        </Slider>
      )}
      <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
        {formatVoicemailDuration(currentTime)} / {formatVoicemailDuration(durationSafe)}
      </span>
    </div>
  );
}
