'use client';

import { Chip } from '@heroui/react';

import {
  getDocumentStatusChipClassName,
  toHeroUiChipColor,
} from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import { cn, formatDateTimeHumanized } from '@/lib/utils';

import type {
  DocumentPreviewBadge,
  DocumentPreviewCoverage,
  DocumentPreviewData,
  DocumentPreviewField,
  DocumentPreviewFieldTone,
} from './types';

function fieldToneClass(tone?: DocumentPreviewFieldTone): string {
  if (tone === 'danger') return 'text-danger font-medium';
  if (tone === 'warning') return 'text-warning font-medium';
  if (tone === 'muted') return 'text-muted';
  return 'text-foreground';
}

export function DocumentPreviewBadges({ badges }: { badges: DocumentPreviewBadge[] }) {
  if (badges.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {badges.map((badge) => (
        <Chip
          key={badge.id}
          className={getDocumentStatusChipClassName(badge.color)}
          color={toHeroUiChipColor(badge.color)}
          size="sm"
          variant="soft"
        >
          {badge.label}
        </Chip>
      ))}
    </div>
  );
}

export function DocumentPreviewFields({
  fields,
  compact = false,
}: {
  fields: DocumentPreviewField[];
  compact?: boolean;
}) {
  if (fields.length === 0) return null;
  return (
    <dl
      className={
        compact
          ? 'bg-default/35 flex flex-col gap-2 rounded-xl p-2.5 text-xs'
          : 'bg-default/35 grid grid-cols-1 gap-x-4 gap-y-2.5 rounded-xl p-3.5 text-sm sm:grid-cols-2'
      }
    >
      {fields.map((field) => (
        <div key={field.label} className="min-w-0">
          <dt className={compact ? 'text-muted text-[11px]' : 'text-muted text-xs'}>
            {field.label}
          </dt>
          <dd className={cn('break-words', fieldToneClass(field.tone))}>{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DocumentPreviewComment({
  comment,
  compact = false,
}: {
  comment: NonNullable<DocumentPreviewData['comment']>;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'border-border bg-default/30 flex flex-col gap-1 rounded-xl border p-2.5 text-xs'
          : 'border-border bg-default/30 flex flex-col gap-1 rounded-xl border p-3 text-sm'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <span className={compact ? 'text-muted text-[11px] font-medium' : 'text-muted text-xs font-medium'}>
          {comment.label}
        </span>
        {comment.actedAt ? (
          <span className={compact ? 'text-muted text-[11px]' : 'text-muted text-xs'}>
            {formatDateTimeHumanized(comment.actedAt)}
          </span>
        ) : null}
      </div>
      <p
        className={cn(
          'text-foreground whitespace-pre-wrap break-words',
          compact && 'line-clamp-3',
        )}
      >
        {comment.text}
      </p>
    </div>
  );
}

export function DocumentPreviewCoverageCard({
  coverage,
  compact = false,
}: {
  coverage: DocumentPreviewCoverage;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'border-border bg-default/30 flex flex-col gap-1.5 rounded-xl border p-2.5 text-xs'
          : 'border-border bg-default/30 flex flex-col gap-2 rounded-xl border p-3.5 text-sm'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <span className={compact ? 'text-muted font-medium' : 'text-muted text-xs font-medium'}>
          Охват ознакомления
        </span>
        <span className="text-foreground font-semibold tabular-nums">
          {coverage.done} из {coverage.total} ({coverage.percent}%)
        </span>
      </div>
      <div className={cn('bg-default overflow-hidden rounded-full', compact ? 'h-1.5' : 'h-2')}>
        <div
          className="bg-accent h-full rounded-full transition-all"
          style={{ width: `${coverage.percent}%` }}
        />
      </div>
      <div
        className={
          compact
            ? 'text-muted flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums'
            : 'text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums'
        }
      >
        <span>Ознакомлены: {coverage.acknowledged}</span>
        {!compact || coverage.disagreed > 0 ? (
          <span className={compact ? 'text-danger' : undefined}>
            Не согласны: {coverage.disagreed}
          </span>
        ) : null}
        {!compact || coverage.later > 0 ? <span>Позже: {coverage.later}</span> : null}
        <span>Не отмечены: {coverage.pending}</span>
      </div>
    </div>
  );
}
