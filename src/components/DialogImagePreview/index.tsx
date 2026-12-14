'use client';

import { Modal, Spinner } from '@heroui/react';
import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type WheelEvent } from 'react';
import { fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import { HeaderButtons } from './HeaderButtons';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const ZOOM_STEP = 0.24;

type DialogImagePreviewProps = {
  filename: string;
  /** JWT-защищённый URL для просмотра (inline). Не нужен, если передан `blob`. */
  url?: string;
  /** Уже скачанный файл. Чат AI держит вложение в памяти, без URL. */
  blob?: Blob;
  /** JWT-защищённый URL для скачивания; по умолчанию = `url`. */
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Заголовок вместо имени файла. */
  heading?: ReactNode;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function DialogImagePreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
  onSaveToPersonal,
}: DialogImagePreviewProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scale, setScale] = useState(MIN_SCALE);
  const [isDragging, setIsDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    x: number;
    y: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const pendingScrollRef = useRef<{ scrollLeft: number; scrollTop: number } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setBlobUrl(null);
      setFailed(false);
      setLoading(false);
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

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string);

    void source
      .then((data) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(data);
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
    if (!isOpen) {
      setScale(MIN_SCALE);
      setIsDragging(false);
      dragStateRef.current = null;
      pendingScrollRef.current = null;
      viewportRef.current?.scrollTo(0, 0);
    }
  }, [blob, isOpen, url]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const pendingScroll = pendingScrollRef.current;
    if (!viewport || !pendingScroll) {
      return;
    }

    const maxScrollLeft = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);

    viewport.scrollLeft = Math.min(maxScrollLeft, Math.max(0, pendingScroll.scrollLeft));
    viewport.scrollTop = Math.min(maxScrollTop, Math.max(0, pendingScroll.scrollTop));
    pendingScrollRef.current = null;
  }, [scale]);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    const handleMouseMove = (event: globalThis.MouseEvent) => {
      const viewport = viewportRef.current;
      const drag = dragStateRef.current;
      if (!viewport || !drag) {
        return;
      }

      viewport.scrollLeft = drag.scrollLeft - (event.clientX - drag.x);
      viewport.scrollTop = drag.scrollTop - (event.clientY - drag.y);
    };

    const stopDragging = () => {
      dragStateRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', stopDragging);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', stopDragging);
    };
  }, [isDragging]);

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const delta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
    const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale + delta));
    if (nextScale === scale) {
      return;
    }

    const rect = viewport.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    const contentX = viewport.scrollLeft + offsetX;
    const contentY = viewport.scrollTop + offsetY;
    const scaleRatio = nextScale / scale;

    pendingScrollRef.current = {
      scrollLeft: contentX * scaleRatio - offsetX,
      scrollTop: contentY * scaleRatio - offsetY,
    };
    setScale(nextScale);
  };

  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || scale <= MIN_SCALE) {
      return;
    }

    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    event.preventDefault();
    dragStateRef.current = {
      x: event.clientX,
      y: event.clientY,
      scrollLeft: viewport.scrollLeft,
      scrollTop: viewport.scrollTop,
    };
    setIsDragging(true);
  };

  const canPan = scale > MIN_SCALE;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className={heading ? 'min-w-0 flex-1' : 'min-w-0 flex-1 truncate'}>{heading ?? filename}</Modal.Heading>
            <HeaderButtons
              actions={actions}
              blob={blob}
              blobUrl={blobUrl}
              downloadUrl={downloadUrl}
              filename={filename}
              onSaveToPersonal={onSaveToPersonal}
            />
          </Modal.Header>
          <Modal.Body className="flex min-h-0 flex-1 flex-col items-center justify-center">
            {loading ? (
              <Spinner color="accent" size="lg" />
            ) : failed ? (
              <p className="text-muted text-sm">Не удалось загрузить изображение</p>
            ) : blobUrl ? (
              <div
                ref={viewportRef}
                className={[
                  'min-h-0 w-full max-w-full flex-1 overflow-hidden',
                  canPan && (isDragging ? 'cursor-grabbing' : 'cursor-grab'),
                  isDragging && 'select-none',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onMouseDown={handleMouseDown}
                onWheel={handleWheel}
              >
                <div
                  className="relative mx-auto h-full min-h-full w-full"
                  style={{
                    width: `${scale * 100}%`,
                    height: `${scale * 100}%`,
                    minWidth: '100%',
                    minHeight: '100%',
                  }}
                >
                  <Image
                    fill
                    unoptimized
                    alt={filename}
                    className="pointer-events-none object-contain"
                    draggable={false}
                    sizes="(max-width: 1200px) 96vw, 1200px"
                    src={blobUrl}
                  />
                </div>
              </div>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
