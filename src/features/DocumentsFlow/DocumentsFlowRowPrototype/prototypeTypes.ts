import type { ComponentType } from 'react';

import type { StatusChipColor } from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';

export type DocumentTableKind =
  | 'incoming'
  | 'outgoing'
  | 'acknowledgment-inbox'
  | 'acknowledgment-admin'
  | 'acknowledgment-categories';

export type DocumentPreviewBadge = {
  id: string;
  label: string;
  status?: string | null;
  color?: StatusChipColor;
};

export type DocumentPreviewFieldTone = 'default' | 'muted' | 'danger' | 'warning' | 'success';

export type DocumentPreviewField = {
  label: string;
  value: string;
  tone?: DocumentPreviewFieldTone;
};

export type DocumentPreviewParticipant = {
  id: number;
  name: string;
  profession?: string | null;
  roleLabel: string;
  status?: string | null;
  statusLabel?: string | null;
};

export type DocumentPreviewFile = {
  key?: string;
  id: number;
  name: string;
  size?: number | null;
};

export type DocumentPreviewCoverage = {
  done: number;
  total: number;
  percent: number;
  acknowledged: number;
  disagreed: number;
  later: number;
  pending: number;
  audience?: string | null;
};

export type DocumentPreviewData = {
  id: number;
  kind: DocumentTableKind;
  title: string;
  typeName?: string | null;
  subtitle?: string | null;
  badges: DocumentPreviewBadge[];
  fields: DocumentPreviewField[];
  description?: string | null;
  comment?: {
    label: string;
    text: string;
    actedAt?: string | null;
  } | null;
  participants?: DocumentPreviewParticipant[];
  files?: DocumentPreviewFile[];
  filesCount?: number;
  commentsCount?: number;
  coverage?: DocumentPreviewCoverage | null;
  isLoadingDetails?: boolean;
  warningNote?: string | null;
};

export type DocumentContextMenuSection = 'primary' | 'domain' | 'secondary' | 'danger';

export type DocumentContextMenuAction = {
  id: string;
  label: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  variant?: 'default' | 'danger';
  disabled?: boolean;
  section?: DocumentContextMenuSection;
  onSelect: () => void | Promise<void>;
};

export type DocumentContextMenuChip = {
  id: string;
  label: string;
  color: StatusChipColor;
  isActive?: boolean;
  disabled?: boolean;
  onSelect: () => void | Promise<void>;
};

export type DocumentContextMenuChipGroup = {
  id: string;
  label: string;
  items: DocumentContextMenuChip[];
};
