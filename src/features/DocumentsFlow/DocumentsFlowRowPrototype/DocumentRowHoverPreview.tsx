'use client';

import { ArrowUpRightFromSquare, Copy, Eye } from '@gravity-ui/icons';
import { Button, Chip, Separator, Spinner, Surface } from '@heroui/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  getDocumentStatusChipClassName,
  resolveDocumentStatusChipColor,
  toHeroUiChipColor,
} from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import { DocumentTypeIcon } from '@/features/DocumentsFlow/DocumentTypeIcon';
import { cn, formatDateTimeHumanized, formatFileSize } from '@/lib/utils';

import type {
  DocumentPreviewData,
  DocumentPreviewFieldTone,
  DocumentsFlowPrototypeVariant,
} from './prototypeTypes';

const VIEWPORT_PADDING = 12;
const ANCHOR_GAP = 8;

type DocumentRowHoverPreviewProps = {
  data: DocumentPreviewData | null;
  anchorRect: DOMRect | null;
  pointer: { x: number; y: number } | null;
  variant: DocumentsFlowPrototypeVariant;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onOpenQuickPreview?: () => void;
  onOpenPanel?: () => void;
  onCopyId?: () => void;
};

function fieldToneClass(tone?: DocumentPreviewFieldTone): string {
  switch (tone) {
    case 'danger':
      return 'text-danger font-medium';
    case 'warning':
      return 'text-warning font-medium';
    case 'success':
      return 'text-success font-medium';
    case 'muted':
      return 'text-muted';
    default:
      return 'text-foreground';
  }
}

export function DocumentRowHoverPreview({
  data,
  anchorRect,
  pointer,
  variant,
  onPointerEnter,
  onPointerLeave,
  onOpenQuickPreview,
  onOpenPanel,
  onCopyId,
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
    if (!data || !anchorRect || !cardRef.current) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const rect = cardRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const preferredX = pointer ? pointer.x - Math.min(rect.width * 0.25, 100) : anchorRect.left + 24;
    const maxLeft = Math.max(VIEWPORT_PADDING, vw - rect.width - VIEWPORT_PADDING);
    const left = Math.min(Math.max(VIEWPORT_PADDING, preferredX), maxLeft);

    const belowTop = anchorRect.bottom + ANCHOR_GAP;
    const aboveTop = anchorRect.top - rect.height - ANCHOR_GAP;
    let top = belowTop;
    if (belowTop + rect.height > vh - VIEWPORT_PADDING && aboveTop >= VIEWPORT_PADDING) {
      top = aboveTop;
    } else if (belowTop + rect.height > vh - VIEWPORT_PADDING) {
      top = Math.max(VIEWPORT_PADDING, vh - rect.height - VIEWPORT_PADDING);
    }

    setCoords({ left: Math.round(left), top: Math.round(top), ready: true });
  }, [anchorRect, data, pointer, variant]);

  if (!mounted || !data || !anchorRect) {
    return null;
  }

  const isCompact = variant === 'C';
  const isTriage = variant === 'B';
  const visibleParticipants = data.participants?.slice(0, 4) ?? [];
  const hiddenParticipantsCount = Math.max(0, (data.participants?.length ?? 0) - visibleParticipants.length);
  const visibleFiles = data.files?.slice(0, 3) ?? [];
  const hiddenFilesCount = Math.max(0, (data.files?.length ?? 0) - visibleFiles.length);

  return createPortal(
    <div
      ref={cardRef}
      role="region"
      aria-label={`Предпросмотр документа #${data.id}`}
      className={cn(
        'pointer-events-auto fixed z-[35] transition-opacity duration-150',
        isCompact ? 'w-[min(25rem,calc(100vw-24px))]' : 'w-[min(30rem,calc(100vw-24px))]',
        coords.ready ? 'opacity-100' : 'opacity-0',
      )}
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
      }}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
    >
      <Surface
        variant="default"
        className="border-border bg-surface/98 flex max-h-[min(76vh,36rem)] flex-col overflow-hidden rounded-2xl border shadow-xl backdrop-blur-md"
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
              <h4 className="text-foreground mt-0.5 line-clamp-2 text-sm font-semibold leading-snug break-words">
                {data.title}
              </h4>
            </div>
          </div>

          {data.badges.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {data.badges.map((badge) => {
                const color = badge.color ?? resolveDocumentStatusChipColor(badge.status, badge.label);
                return (
                  <Chip
                    key={badge.id}
                    className={getDocumentStatusChipClassName(color)}
                    color={toHeroUiChipColor(color)}
                    size="sm"
                    variant="soft"
                  >
                    {badge.label}
                  </Chip>
                );
              })}
            </div>
          ) : null}

          {!isCompact && data.fields.length > 0 ? (
            <dl className="bg-default/35 grid grid-cols-1 gap-x-3 gap-y-1.5 rounded-xl p-2.5 text-xs sm:grid-cols-2">
              {data.fields.map((field) => (
                <div key={field.label} className="min-w-0">
                  <dt className="text-muted text-[11px]">{field.label}</dt>
                  <dd className={cn('truncate', fieldToneClass(field.tone))} title={field.value}>
                    {field.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {data.description ? (
            <div className="flex flex-col gap-0.5">
              <span className="text-muted text-[11px] font-medium">Описание</span>
              <p
                className={cn(
                  'text-foreground whitespace-pre-wrap break-words text-xs leading-relaxed',
                  isCompact ? 'line-clamp-3' : 'line-clamp-4',
                )}
              >
                {data.description}
              </p>
            </div>
          ) : null}

          {data.comment ? (
            <div className="border-border bg-default/30 flex flex-col gap-1 rounded-xl border p-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-[11px] font-medium">{data.comment.label}</span>
                {data.comment.actedAt ? (
                  <span className="text-muted text-[11px]">
                    {formatDateTimeHumanized(data.comment.actedAt)}
                  </span>
                ) : null}
              </div>
              <p className="text-foreground line-clamp-3 whitespace-pre-wrap break-words">
                {data.comment.text}
              </p>
            </div>
          ) : null}

          {data.coverage ? (
            <div className="border-border bg-default/30 flex flex-col gap-1.5 rounded-xl border p-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted font-medium">Охват ознакомления</span>
                <span className="text-foreground font-semibold tabular-nums">
                  {data.coverage.done} из {data.coverage.total} ({data.coverage.percent}%)
                </span>
              </div>
              <div className="bg-default h-1.5 overflow-hidden rounded-full">
                <div
                  className="bg-accent h-full rounded-full transition-all"
                  style={{ width: `${data.coverage.percent}%` }}
                />
              </div>
              <div className="text-muted flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums">
                <span>Ознакомлены: {data.coverage.acknowledged}</span>
                {data.coverage.disagreed > 0 ? (
                  <span className="text-danger">Не согласны: {data.coverage.disagreed}</span>
                ) : null}
                {data.coverage.later > 0 ? <span>Позже: {data.coverage.later}</span> : null}
                <span>Не отмечены: {data.coverage.pending}</span>
              </div>
            </div>
          ) : null}

          {data.isLoadingDetails ? (
            <div className="text-muted flex items-center gap-2 text-xs">
              <Spinner size="sm" color="accent" />
              <span>Загружаем сводку участников и файлов…</span>
            </div>
          ) : null}

          {visibleParticipants.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="text-muted text-[11px] font-medium">
                Участники ({data.participants?.length ?? 0})
              </span>
              <div className="flex flex-wrap gap-1">
                {visibleParticipants.map((person) => (
                  <Chip key={person.id} size="sm" variant="soft" color="default">
                    <span className="max-w-[13rem] truncate">
                      {person.name}
                      {person.statusLabel ? ` · ${person.statusLabel}` : ''}
                    </span>
                  </Chip>
                ))}
                {hiddenParticipantsCount > 0 ? (
                  <Chip size="sm" variant="soft" color="accent">
                    +{hiddenParticipantsCount}
                  </Chip>
                ) : null}
              </div>
            </div>
          ) : null}

          {visibleFiles.length > 0 || (data.commentsCount ?? 0) > 0 ? (
            <div className="flex flex-col gap-1">
              <div className="text-muted flex items-center justify-between text-[11px] font-medium">
                <span>Вложения ({data.filesCount ?? data.files?.length ?? 0})</span>
                {typeof data.commentsCount === 'number' && data.commentsCount > 0 ? (
                  <span>Комментариев: {data.commentsCount}</span>
                ) : null}
              </div>
              {visibleFiles.length > 0 ? (
                <ul className="flex flex-col gap-0.5 text-xs">
                  {visibleFiles.map((file) => (
                    <li
                      key={file.key ?? file.id}
                      className="text-foreground flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{file.name}</span>
                      {file.size != null ? (
                        <span className="text-muted shrink-0 text-[11px] tabular-nums">
                          {formatFileSize(file.size)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                  {hiddenFilesCount > 0 ? (
                    <li className="text-muted text-[11px]">и ещё {hiddenFilesCount} файл.</li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          ) : null}

          {data.warningNote ? (
            <p className="text-muted text-[11px] leading-snug">{data.warningNote}</p>
          ) : null}
        </div>

        <Separator />

        <div className="bg-default/20 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
          <span className="text-muted text-[11px]">ПКМ по строке — контекстное меню</span>
          {isTriage ? (
            <div className="flex flex-wrap items-center gap-1">
              {onOpenQuickPreview ? (
                <Button size="sm" variant="secondary" className="h-7 px-2 text-xs" onPress={onOpenQuickPreview}>
                  <Eye className="size-3.5" />
                  Карточка
                </Button>
              ) : null}
              {onOpenPanel ? (
                <Button size="sm" variant="primary" className="h-7 px-2 text-xs" onPress={onOpenPanel}>
                  <ArrowUpRightFromSquare className="size-3.5" />
                  Панель
                </Button>
              ) : null}
              {onCopyId ? (
                <Button
                  aria-label="Копировать номер и название"
                  size="sm"
                  variant="ghost"
                  className="size-7 min-w-7 p-0"
                  onPress={onCopyId}
                >
                  <Copy className="size-3.5" />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
