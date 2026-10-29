'use client';

import { MusicNote, Pause, Play } from '@gravity-ui/icons';
import { Modal, Slider, Spinner } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import { HeaderButtons } from './HeaderButtons';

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

function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = String(total % 60).padStart(2, '0');
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${secs}`;
  return `${minutes}:${secs}`;
}

export function DialogAudioPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
}: DialogAudioPreviewProps) {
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

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className="min-w-0 truncate">{filename}</Modal.Heading>
            <HeaderButtons blob={blob} downloadUrl={downloadUrl} filename={filename} />
          </Modal.Header>
          <Modal.Body className="flex min-h-[160px] items-center justify-center max-sm:min-h-0 max-sm:flex-1">
            {loading ? (
              <Spinner color="accent" size="lg" />
            ) : failed ? (
              <p className="text-muted text-sm">Не удалось загрузить аудио</p>
            ) : blobUrl ? (
              <div className="flex w-full flex-col items-center gap-4">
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
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
