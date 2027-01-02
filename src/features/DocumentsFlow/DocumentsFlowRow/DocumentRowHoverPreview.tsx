'use client';

import { Separator, Surface } from '@heroui/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { DocumentTypeIcon } from '@/features/DocumentsFlow/DocumentTypeIcon';
import { cn, formatFileSize } from '@/lib/utils';

import {
  DocumentPreviewBadges,
  DocumentPreviewComment,
  DocumentPreviewCoverageCard,
  DocumentPreviewFields,
} from './DocumentPreviewParts';
import type { DocumentPreviewData } from './types';

const VIEWPORT_PADDING = 12;
const ANCHOR_GAP = 8;

type DocumentRowHoverPreviewProps = {
  data: DocumentPreviewData | null;
  anchorRect: DOMRect | null;
  pointer: { x: number; y: number } | null;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
};

export function DocumentRowHoverPreview({
  data,
  anchorRect,
  pointer,
  onPointerEnter,
  onPointerLeave,
}: DocumentRowHoverPreviewProps) {
  const [mounted, setMounted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: 0,
    top: 0,
    ready: false,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!data || !anchorRect || !el) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const rect = el.getBoundingClientRect();
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
    const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight);

    const preferredX = pointer ? pointer.x - Math.min(rect.width * 0.25, 100) : anchorRect.left + 24;
    const maxLeft = Math.max(VIEWPORT_PADDING, vw - rect.width - VIEWPORT_PADDING);
    const nextLeft = Math.round(Math.min(Math.max(VIEWPORT_PADDING, preferredX), maxLeft));

    const belowTop = anchorRect.bottom + ANCHOR_GAP;
    const aboveTop = anchorRect.top - rect.height - ANCHOR_GAP;
    let rawTop = belowTop;
    if (belowTop + rect.height > vh - VIEWPORT_PADDING && aboveTop >= VIEWPORT_PADDING) {
      rawTop = aboveTop;
    } else if (belowTop + rect.height > vh - VIEWPORT_PADDING) {
      rawTop = Math.max(VIEWPORT_PADDING, vh - rect.height - VIEWPORT_PADDING);
    }
    const nextTop = Math.round(rawTop);

    setCoords((prev) =>
      prev.ready && prev.left === nextLeft && prev.top === nextTop
        ? prev
        : { left: nextLeft, top: nextTop, ready: true },
    );
  }, [anchorRect, data, mounted, pointer]);

  if (!mounted || !data || !anchorRect) {
    return null;
  }

  const visibleFiles = data.files?.slice(0, 3) ?? [];
  const hiddenFilesCount = Math.max(0, (data.files?.length ?? 0) - visibleFiles.length);

  return createPortal(
    <div
      ref={cardRef}
      data-hover-preview-card="true"
      role="region"
      aria-label={`Предпросмотр документа #${data.id}`}
      className={cn(
        'pointer-events-auto fixed z-[35] w-[min(26rem,calc(100vw-24px))] transition-opacity duration-150',
        coords.ready ? 'opacity-100' : 'opacity-0',
      )}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
    >
      <Surface
        variant="default"
        className="border-border bg-overlay/98 text-overlay-foreground flex max-h-[min(76vh,36rem)] flex-col overflow-hidden rounded-2xl border shadow-overlay backdrop-blur-md"
      >
        <div className="flex flex-col gap-2.5 overflow-y-auto p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="bg-default/60 mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
              <DocumentTypeIcon typeName={data.typeName} className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted text-xs font-medium tabular-nums">#{data.id}</span>
                {data.subtitle ? (
                  <span className="text-muted truncate text-xs">· {data.subtitle}</span>
                ) : null}
              </div>
              <h4 className="text-foreground mt-0.5 line-clamp-3 text-sm font-semibold leading-snug break-words">
                {data.title}
              </h4>
            </div>
          </div>

          <DocumentPreviewBadges badges={data.badges} />
          <DocumentPreviewFields compact fields={data.fields} />

          {data.description ? (
            <div className="flex flex-col gap-0.5">
              <span className="text-muted text-2xs font-medium">Описание</span>
              <p className="text-foreground line-clamp-4 whitespace-pre-wrap break-words text-xs leading-relaxed">
                {data.description}
              </p>
            </div>
          ) : null}

          {data.comment ? <DocumentPreviewComment compact comment={data.comment} /> : null}
          {data.coverage ? <DocumentPreviewCoverageCard compact coverage={data.coverage} /> : null}

          {visibleFiles.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="text-muted text-2xs font-medium">
                Вложения ({data.filesCount ?? data.files?.length ?? 0})
              </span>
              <ul className="flex flex-col gap-0.5 text-xs">
                {visibleFiles.map((file) => (
                  <li
                    key={file.key ?? file.id}
                    className="text-foreground flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{file.name}</span>
                    {file.size != null ? (
                      <span className="text-muted shrink-0 text-2xs tabular-nums">
                        {formatFileSize(file.size)}
                      </span>
                    ) : null}
                  </li>
                ))}
                {hiddenFilesCount > 0 ? (
                  <li className="text-muted text-2xs">и ещё {hiddenFilesCount} файл.</li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </div>

        <Separator />

        <div className="bg-default/20 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
          <span className="text-muted text-2xs">ПКМ по строке — контекстное меню</span>
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
