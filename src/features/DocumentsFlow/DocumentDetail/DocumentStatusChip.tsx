'use client';

import { Chip } from '@heroui/react';

import {
  getDocumentStatusChipClassName,
  resolveDocumentStatusChipColor,
  toHeroUiChipColor,
} from './documentStatusColors';
import './documentStatusColors.css';

type DocumentStatusChipProps = {
  status?: string | null;
  statusLabel?: string | null;
};

export function DocumentStatusChip({ status, statusLabel }: DocumentStatusChipProps) {
  if (!statusLabel) {
    return <span className="text-muted text-sm">—</span>;
  }

  const color = resolveDocumentStatusChipColor(status, statusLabel);

  return (
    <Chip
      className={getDocumentStatusChipClassName(color)}
      color={toHeroUiChipColor(color)}
      size="sm"
      variant="soft"
    >
      {statusLabel}
    </Chip>
  );
}
