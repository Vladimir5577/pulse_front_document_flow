'use client';

import { MusicNote, Pause, Play } from '@gravity-ui/icons';
import { Slider, Spinner } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import {
  PreviewModalShell,
  type PreviewBodyProps,
} from '@/components/DialogFilesPreviewer/PreviewModalShell';
import { fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';

function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = String(total % 60).padStart(2, '0');
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${secs}`;
  return `${minutes}:${secs}`;
}

export function AudioPreviewBody({
  url,
  blob,
  isOpen,
  onPrintReady,
}: PreviewBodyProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const seekingRef = useRef(false);

  useEffect(() => {
    onPrintReady(null);
  }, [onPrintReady]);

  useEffect(() => {
    if (!isOpen) {
      setBlobUrl(null);
      setFailed(false);
      setLoading(false);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    if (!blob && (!url || !accessToken)) {
      setBlobUrl(null);
      setFailed(true);
      setLoading(false);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    setBlobUrl(null);
    setFailed(false);
    setLoading(true);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string);

    void source
      .then((data) => {
        if (cancelled) return;
        const audioBlob = data.type.startsWith('audio/')
          ? data
          : new Blob([data], { type: 'audio/mpeg' });
        objectUrl = URL.createObjectURL(audioBlob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [accessToken, blob, isOpen, url]);

  useEffect(() => {
    if (!blobUrl) return;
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
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      await audio.play();
    } else {
      audio.pause();
    }
  };

  if (loading) return <Spinner color="accent" size="lg" />;
  if (failed) return <p className="text-muted text-sm">Не удалось загрузить аудио</p>;
  if (!blobUrl) return null;

  return (
    <div className="flex w-full max-w-lg flex-col items-center gap-4">
      <div className="bg-accent/10 text-accent flex size-14 items-center justify-center rounded-full">
        <MusicNote className="size-7" />
      </div>
      <div className="border-border bg-default/60 flex w-full items-center gap-2 rounded-xl border px-2 py-2">
        <ButtonIcon
          label={isPlaying ? 'Пауза' : 'Слушать'}
          size="sm"
          variant="tertiary"
          onPress={() => void togglePlay()}
        >
          {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
        </ButtonIcon>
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
        <Slider
          aria-label="Позиция записи"
          className="min-w-0 flex-1"
          isDisabled={durationSafe <= 0}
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
        <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
          {formatTime(currentTime)} / {formatTime(durationSafe)}
        </span>
      </div>
    </div>
  );
}

type DialogAudioPreviewProps = {
  filename: string;
  /** JWT-защищённый URL для просмотра (inline). Не нужен, если передан `blob`. */
  url?: string;
  /** Уже выбранный файл, ещё не загруженный на сервер. */
  blob?: Blob;
  /** JWT-защищённый URL для скачивания; по умолчанию = `url`. */
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

const NOOP = () => undefined;

export function DialogAudioPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
}: DialogAudioPreviewProps) {
  return (
    <PreviewModalShell
      blob={blob}
      bodyClassName="min-h-[160px] items-center justify-center max-sm:min-h-0 max-sm:flex-1"
      dialogHeightClass=""
      dialogMaxWidthClass="sm:max-w-lg"
      downloadUrl={downloadUrl}
      filename={filename}
      hidePrint
      isOpen={isOpen}
      isPrintDisabled
      onOpenChange={onOpenChange}
      onPrint={NOOP}
    >
      <AudioPreviewBody
        blob={blob}
        filename={filename}
        isOpen={isOpen}
        url={url}
        onPrintReady={NOOP}
      />
    </PreviewModalShell>
  );
}
