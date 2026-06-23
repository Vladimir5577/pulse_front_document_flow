'use client';

import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

import {
  getDocumentStatusChipClassName,
  resolveDocumentStatusChipColor,
  toHeroUiChipColor,
} from './documentStatusColors';
import './documentStatusColors.css';

export type ParticipantUserStatus = {
  status?: string | null;
  statusLabel?: string | null;
};

type ParticipantUserChipProps = {
  user: DocumentUserBriefDto;
  status?: string | null;
  statusLabel?: string | null;
};

export function ParticipantUserChip({ user, status, statusLabel }: ParticipantUserChipProps) {
  const hasStatus = Boolean(statusLabel ?? status);
  const color = resolveDocumentStatusChipColor(status, statusLabel);

  return (
    <Chip
      className={cn('max-w-full', hasStatus ? getDocumentStatusChipClassName(color) : undefined)}
      color={hasStatus ? toHeroUiChipColor(color) : undefined}
      size="sm"
      title={statusLabel ?? undefined}
      variant={hasStatus ? 'soft' : 'secondary'}
    >
      {user.fullName}
      {user.profession ? ` · ${user.profession}` : ''}
    </Chip>
  );
}

export function buildParticipantStatusMap(
  rows: { user: DocumentUserBriefDto | null; status?: string | null; statusLabel?: string | null }[],
): Record<number, ParticipantUserStatus> {
  const map: Record<number, ParticipantUserStatus> = {};

  for (const row of rows) {
    if (!row.user) continue;
    map[row.user.id] = {
      status: row.status,
      statusLabel: row.statusLabel,
    };
  }

  return map;
}
