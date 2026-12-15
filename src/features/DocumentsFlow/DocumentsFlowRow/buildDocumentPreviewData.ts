import {
  ackAudienceLabel,
  ackCoveragePercent,
  ackLifecycle,
  ackStatusColor,
  ackStatusLabel,
} from '@/features/Acknowledgment/utils';
import {
  documentDeadlineClassName,
  formatDateTime,
  formatDocumentDeadline,
} from '@/features/DocumentsFlow/DocumentDetail/documentDetailUtils';
import { buildDocumentFilesIndex } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { resolveDocumentStatusChipColor } from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import { formatDocumentDate } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/documentsFlowGridUtils';
import { formatDateTimeHumanized } from '@/lib/utils';
import type { AckDocument } from '@/types/features/acknowledgment';
import type {
  DocumentAttachmentDto,
  DocumentCommentDto,
  DocumentListItemDto,
  DocumentRecipientRowDto,
  DocumentUserBriefDto,
  IncomingDocumentDetailResponse,
  IncomingDocumentListItemDto,
  OutgoingDocumentDetailResponse,
} from '@/types/features/documentsFlow';

import type {
  DocumentPreviewBadge,
  DocumentPreviewData,
  DocumentPreviewField,
  DocumentPreviewFieldTone,
  DocumentPreviewFile,
  DocumentPreviewParticipant,
} from './types';

type DocumentPreviewMode = 'hover' | 'modal';

function formatAuthor(user: DocumentUserBriefDto | null | undefined): string {
  if (!user?.fullName) return '—';
  return user.profession ? `${user.fullName} (${user.profession})` : user.fullName;
}

function deadlineFieldTone(
  deadline: string | null | undefined,
  status?: string | null,
): DocumentPreviewFieldTone {
  const cls = documentDeadlineClassName(deadline, status);
  if (cls.includes('text-danger')) return 'danger';
  if (cls.includes('text-warning')) return 'warning';
  return 'muted';
}

function mapParticipants(
  executors: DocumentRecipientRowDto[],
  recipients: DocumentRecipientRowDto[],
): DocumentPreviewParticipant[] {
  const mapList = (rows: DocumentRecipientRowDto[], roleLabel: string) =>
    rows.flatMap((row) =>
      row.user
        ? [{
          id: row.recipientId,
          name: row.user.fullName,
          profession: row.user.profession,
          roleLabel,
          status: row.status,
          statusLabel: row.statusLabel,
        }]
        : [],
    );

  return [...mapList(executors, 'Исполнитель'), ...mapList(recipients, 'Получатель')];
}

function mapDocumentFiles(
  files: DocumentAttachmentDto[],
  comments: DocumentCommentDto[],
): DocumentPreviewFile[] {
  return buildDocumentFilesIndex(files, comments).map((file) => ({
    key: file.key,
    id: file.id,
    name: file.filename,
    size: file.size,
  }));
}

function appendDocumentTimeFields(
  fields: DocumentPreviewField[],
  params: {
    deadline?: string | null;
    status?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
    mode: DocumentPreviewMode;
  },
) {
  if (params.mode === 'modal' || params.deadline) {
    fields.push({
      label: 'Срок выполнения',
      value: formatDocumentDeadline(params.deadline),
      tone: deadlineFieldTone(params.deadline, params.status),
    });
  }
  if (params.mode === 'modal') {
    fields.push({ label: 'Создан', value: formatDateTime(params.createdAt), tone: 'muted' });
  }
  fields.push({ label: 'Обновлён', value: formatDateTime(params.updatedAt), tone: 'muted' });
}

export function buildIncomingPreviewData(
  row: IncomingDocumentListItemDto,
  detail?: IncomingDocumentDetailResponse | null,
  mode: DocumentPreviewMode = 'modal',
): DocumentPreviewData {
  const matchedDetail =
    detail && row.document?.id != null && detail.document.id === row.document.id ? detail : null;
  const doc = matchedDetail?.document ?? row.document;

  const badges: DocumentPreviewBadge[] = [];
  if (mode === 'modal' && (row.recipientStatusLabel || row.recipientStatus)) {
    badges.push({
      id: 'recipient-status',
      label: row.recipientStatusLabel ?? row.recipientStatus ?? '—',
      color: resolveDocumentStatusChipColor(row.recipientStatus, row.recipientStatusLabel),
    });
  }
  if (row.role === 'executor') {
    badges.push({ id: 'role', label: 'Исполнитель', color: 'accent' });
  }

  const fields: DocumentPreviewField[] = [
    { label: 'Автор', value: formatAuthor(doc?.createdBy) },
    { label: 'Организация', value: doc?.organization?.path ?? doc?.organization?.name ?? '—' },
  ];
  appendDocumentTimeFields(fields, {
    deadline: doc?.deadline,
    status: row.recipientStatus ?? doc?.status,
    createdAt: doc?.createdAt,
    updatedAt: doc?.updatedAt,
    mode,
  });

  const files = matchedDetail
    ? mapDocumentFiles(matchedDetail.files ?? [], matchedDetail.comments ?? [])
    : undefined;

  return {
    id: doc?.id ?? row.recipientId,
    title: doc?.name ?? 'Документ недоступен',
    typeName: doc?.documentType?.name,
    subtitle: doc?.documentType?.name ?? null,
    badges,
    fields,
    description: doc?.description ?? null,
    participants: matchedDetail
      ? mapParticipants(matchedDetail.executors ?? [], matchedDetail.recipients ?? [])
      : undefined,
    files,
    filesCount: files?.length,
  };
}

export function buildOutgoingPreviewData(
  row: DocumentListItemDto,
  detail?: OutgoingDocumentDetailResponse | null,
  isLoadingDetails = false,
  mode: DocumentPreviewMode = 'modal',
): DocumentPreviewData {
  const matchedDetail = detail && detail.document.id === row.id ? detail : null;
  const doc = matchedDetail?.document ?? row;

  const statusValue = !doc.isPublished ? 'DRAFT' : doc.status;
  const statusLabel = !doc.isPublished
    ? doc.status === 'DRAFT'
      ? (doc.statusLabel ?? 'Черновик')
      : 'Не отправлен'
    : (doc.statusLabel ?? '—');

  const badges: DocumentPreviewBadge[] = [];
  if (mode === 'modal') {
    badges.push({
      id: 'status',
      label: statusLabel,
      color: resolveDocumentStatusChipColor(statusValue, statusLabel),
    });
  }
  if (!doc.isPublished) {
    badges.push({ id: 'visibility', label: 'Не опубликован', color: 'warning' });
  }

  const fields: DocumentPreviewField[] = [
    { label: 'Организация', value: doc.organization?.path ?? doc.organization?.name ?? '—' },
  ];
  appendDocumentTimeFields(fields, {
    deadline: doc.deadline,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    mode,
  });

  const files = matchedDetail
    ? mapDocumentFiles(matchedDetail.files ?? [], matchedDetail.comments ?? [])
    : undefined;

  return {
    id: doc.id,
    title: doc.name,
    typeName: doc.documentType?.name,
    subtitle: doc.documentType?.name ?? null,
    badges,
    fields,
    description: doc.description ?? null,
    participants: matchedDetail
      ? mapParticipants(matchedDetail.executors ?? [], matchedDetail.recipients ?? [])
      : undefined,
    files,
    filesCount: files?.length,
    isLoadingDetails: !matchedDetail && isLoadingDetails,
  };
}

function buildAckPreviewBase(
  row: AckDocument,
  detail: AckDocument | null | undefined,
  isLoadingDetails: boolean,
  subtitlePrefix: string,
  subtitleFallback: string,
) {
  const matchedDetail = detail && detail.id === row.id ? detail : null;
  const doc = matchedDetail ? { ...row, ...matchedDetail } : row;
  const life = ackLifecycle(doc);
  const files = doc.files ?? [];
  const filesCount = files.length > 0 ? files.length : (doc.filesCount ?? 0);

  const badges: DocumentPreviewBadge[] = [
    { id: 'lifecycle', label: life.label, color: life.color },
  ];
  if (doc.isOverdue) {
    badges.push({ id: 'overdue', label: 'Просрочен', color: 'danger' });
  }

  const fields: DocumentPreviewField[] = [
    { label: 'Категория', value: doc.category?.name ?? '—' },
    { label: 'Аудитория', value: ackAudienceLabel(doc.audience) },
    {
      label: 'Срок',
      value: doc.deadline ? formatDocumentDate(doc.deadline) : 'без срока',
      tone: doc.isOverdue ? 'danger' : 'muted',
    },
    {
      label: 'Опубликован',
      value: doc.publishedAt ? formatDateTimeHumanized(doc.publishedAt) : '—',
      tone: 'muted',
    },
    {
      label: 'Файлы',
      value: filesCount > 0 ? `${filesCount} файл.` : 'Нет файлов',
    },
  ];

  const base: DocumentPreviewData = {
    id: doc.id,
    title: doc.title,
    typeName: doc.category?.name,
    subtitle: doc.category?.name ? `${subtitlePrefix} · ${doc.category.name}` : subtitleFallback,
    badges,
    fields,
    description: doc.description ?? null,
    files: files.map((file, index) => ({
      key: `ack-${file.id}-${index}`,
      id: file.id,
      name: file.name,
      size: file.size,
    })),
    filesCount,
    isLoadingDetails: !matchedDetail && isLoadingDetails,
  };

  return { doc, base };
}

export function buildAckInboxPreviewData(
  row: AckDocument,
  detail?: AckDocument | null,
  isLoadingDetails = false,
): DocumentPreviewData {
  const { doc, base } = buildAckPreviewBase(
    row,
    detail,
    isLoadingDetails,
    'Ознакомление',
    'Ознакомление',
  );
  base.badges.unshift({
    id: 'my-status',
    label: doc.myStatusLabel ?? ackStatusLabel(doc.myStatus),
    color: ackStatusColor(doc.myStatus),
  });
  base.fields.push({
    label: 'Дата отметки',
    value: doc.myActedAt ? formatDateTimeHumanized(doc.myActedAt) : '—',
    tone: 'muted',
  });
  base.comment = doc.myComment
    ? { label: 'Ваш комментарий', text: doc.myComment, actedAt: doc.myActedAt }
    : null;
  return base;
}

export function buildAckAdminPreviewData(
  row: AckDocument,
  detail?: AckDocument | null,
  isLoadingDetails = false,
): DocumentPreviewData {
  const { doc, base } = buildAckPreviewBase(
    row,
    detail,
    isLoadingDetails,
    'Реестр',
    'Реестр ознакомления',
  );
  if (doc.archivedAt) {
    base.fields.push({
      label: 'В архиве с',
      value: formatDateTimeHumanized(doc.archivedAt),
      tone: 'muted',
    });
  }
  const stats = doc.stats;
  base.coverage =
    stats && !doc.isDraft && doc.publishedAt
      ? {
        done: stats.done,
        total: stats.total,
        percent: ackCoveragePercent(stats.done, stats.total),
        acknowledged: stats.acknowledged,
        disagreed: stats.disagreed,
        later: stats.later,
        pending: stats.pending,
      }
      : null;
  return base;
}
