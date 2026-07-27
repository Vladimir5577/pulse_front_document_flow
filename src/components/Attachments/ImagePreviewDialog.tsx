'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type WheelEvent } from 'react';
import type { BoardCardAttachment } from '@/types/features/projects';
import { useKanbanAttachmentBlobUrl } from './hooks/useKanbanAttachmentBlobUrl';
import { downloadKanbanAttachment } from './utils';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const ZOOM_STEP = 0.24;

type ImagePreviewDialogProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ImagePreviewDialog({
  cardId,
  attachment,
  isOpen,
  onOpenChange,
}: ImagePreviewDialogProps) {
  const { blobUrl, failed, loading } = useKanbanAttachmentBlobUrl(
    cardId,
    attachment.id,
    isOpen,
  );
  const [scale, setScale] = useState(MIN_SCALE);
  const [isDragging, setIsDragging] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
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
      setScale(MIN_SCALE);
      setIsDragging(false);
      dragStateRef.current = null;
      pendingScrollRef.current = null;
      viewportRef.current?.scrollTo(0, 0);
    }
  }, [isOpen, attachment.id]);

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

  const handlePrint = () => {
    if (!blobUrl) return;

    const win = window.open('', '_blank');
    if (!win) return;

    win.document.title = attachment.filename;
    win.document.body.style.margin = '0';

    const img = win.document.createElement('img');
    img.src = blobUrl;
    img.alt = attachment.filename;
    img.style.cssText =
      'display:block;max-width:100%;max-height:100vh;margin:auto;object-fit:contain';
    img.onload = () => {
      win.focus();
      win.print();
    };
    win.document.body.appendChild(img);
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadKanbanAttachment(cardId, attachment.id, attachment.filename);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className="min-w-0 truncate">{attachment.filename}</Modal.Heading>
            <div className="flex items-center gap-1">
              <Button isDisabled={isDownloading} size="sm" variant="outline" onPress={handleDownload}>
                {isDownloading ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
                Скачать
              </Button>
              <Button isDisabled={!blobUrl} className="ml-2" size="sm" variant="outline" onPress={handlePrint}>
                <Printer className="size-4" />
                Распечатать
              </Button>
            </div>
          </Modal.Header>
          <Modal.Body className="flex min-h-[240px] items-center justify-center max-sm:min-h-0 max-sm:flex-1 max-sm:items-stretch">
            {loading ? (
              <Spinner color="accent" size="lg" />
            ) : failed ? (
              <p className="text-muted text-sm">Не удалось загрузить изображение</p>
            ) : blobUrl ? (
              <div
                ref={viewportRef}
                className={[
                  'h-[80vh] w-full max-w-full overflow-hidden max-sm:h-full max-sm:min-h-0 max-sm:flex-1',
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
                    alt={attachment.filename}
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
