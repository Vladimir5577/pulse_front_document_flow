'use client';

import { CircleCheck, Pencil } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import type { AnalyticsReportStatus } from '@/types/features/analyticsReports';

interface ReportStatusChipProps {
  status: AnalyticsReportStatus;
  size?: 'sm' | 'md' | 'lg';
}

export function ReportStatusChip({ status, size = 'sm' }: ReportStatusChipProps) {
  if (status === 'confirmed') {
    return (
      <Chip size={size} color="success" variant="soft" className="shrink-0 whitespace-nowrap">
        <CircleCheck className="size-3.5 shrink-0" />
        <Chip.Label>Подтверждён</Chip.Label>
      </Chip>
    );
  }

  return (
    <Chip size={size} color="accent" variant="soft" className="shrink-0 whitespace-nowrap">
      <Pencil className="size-3.5 shrink-0" />
      <Chip.Label>Черновик</Chip.Label>
    </Chip>
  );
}
