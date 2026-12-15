import type { StatusChipColor } from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';

export type DocumentTableKind =
  | 'incoming'
  | 'outgoing'
  | 'acknowledgment-inbox'
  | 'acknowledgment-admin';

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
  coverage?: DocumentPreviewCoverage | null;
  isLoadingDetails?: boolean;
};
