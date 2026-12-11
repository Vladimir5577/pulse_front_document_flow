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
  DocumentPreviewFieldTone,
  DocumentPreviewParticipant,
} from './prototypeTypes';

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
  const mapRow = (row: DocumentRecipientRowDto, roleLabel: string): DocumentPreviewParticipant | null => {
    if (!row.user) return null;
    return {
      id: row.recipientId,
      name: row.user.fullName,
      profession: row.user.profession,
      roleLabel,
      status: row.status,
      statusLabel: row.statusLabel,
    };
  };

  return [
    ...executors
      .map((row) => mapRow(row, 'Исполнитель'))
      .filter((item): item is DocumentPreviewParticipant => item !== null),
    ...recipients
      .map((row) => mapRow(row, 'Получатель'))
      .filter((item): item is DocumentPreviewParticipant => item !== null),
  ];
}

export function buildIncomingPreviewData(
  row: IncomingDocumentListItemDto,
  detail?: IncomingDocumentDetailResponse | null,
): DocumentPreviewData {
  const matchedDetail =
    detail && row.document?.id != null && detail.document.id === row.document.id ? detail : null;
  const doc = matchedDetail?.document ?? row.document;
  const docId = doc?.id ?? row.recipientId;

  const badges: DocumentPreviewBadge[] = [];
  if (row.recipientStatusLabel || row.recipientStatus) {
    badges.push({
      id: 'recipient-status',
      label: row.recipientStatusLabel ?? row.recipientStatus ?? '—',
      status: row.recipientStatus,
      color: resolveDocumentStatusChipColor(row.recipientStatus, row.recipientStatusLabel),
    });
  }
  if (
    doc?.statusLabel &&
    doc.statusLabel.toLowerCase() !== (row.recipientStatusLabel ?? '').toLowerCase()
  ) {
    badges.push({
      id: 'doc-status',
      label: `Документ: ${doc.statusLabel}`,
      status: doc.status,
      color: resolveDocumentStatusChipColor(doc.status, doc.statusLabel),
    });
  }
  badges.push({
    id: 'role',
    label: row.role === 'executor' ? 'Вы: Исполнитель' : 'Вы: Получатель',
    color: row.role === 'executor' ? 'accent' : 'default',
  });

  const indexedFiles = matchedDetail
    ? buildDocumentFilesIndex(matchedDetail.files ?? [], matchedDetail.comments ?? [])
    : [];

  return {
    id: docId,
    kind: 'incoming',
    title: doc?.name ?? 'Документ недоступен',
    typeName: doc?.documentType?.name,
    subtitle: doc?.documentType?.name ? `Входящий · ${doc.documentType.name}` : 'Входящий документ',
    badges,
    fields: [
      { label: 'Автор', value: formatAuthor(doc?.createdBy) },
      { label: 'Организация', value: doc?.organization?.path ?? doc?.organization?.name ?? '—' },
      { label: 'Тип документа', value: doc?.documentType?.name ?? '—' },
      {
        label: 'Срок выполнения',
        value: formatDocumentDeadline(doc?.deadline),
        tone: deadlineFieldTone(doc?.deadline, row.recipientStatus ?? doc?.status),
      },
      { label: 'Создан', value: formatDateTime(doc?.createdAt), tone: 'muted' },
      { label: 'Обновлён', value: formatDateTime(doc?.updatedAt), tone: 'muted' },
    ],
    description: doc?.description ?? null,
    participants: matchedDetail
      ? mapParticipants(matchedDetail.executors ?? [], matchedDetail.recipients ?? [])
      : undefined,
    files: matchedDetail
      ? indexedFiles.map((file) => ({
        key: file.key,
        id: file.id,
        name: file.filename,
        size: file.size,
      }))
      : undefined,
    filesCount: matchedDetail ? indexedFiles.length : undefined,
    commentsCount: matchedDetail ? (matchedDetail.comments?.length ?? 0) : undefined,
    warningNote: matchedDetail
      ? null
      : 'Участники и файлы не подгружаются при наведении, чтобы не отметить документ «Просмотрен».',
  };
}

export function buildOutgoingPreviewData(
  row: DocumentListItemDto,
  detail?: OutgoingDocumentDetailResponse | null,
  isLoadingDetails = false,
): DocumentPreviewData {
  const matchedDetail = detail && detail.document.id === row.id ? detail : null;
  const doc = matchedDetail?.document ?? row;

  const statusValue = !doc.isPublished ? 'DRAFT' : doc.status;
  const statusLabel = !doc.isPublished
    ? doc.status === 'DRAFT'
      ? (doc.statusLabel ?? 'Черновик')
      : 'Не отправлен'
    : (doc.statusLabel ?? '—');

  const badges: DocumentPreviewBadge[] = [
    {
      id: 'status',
      label: statusLabel,
      status: statusValue,
      color: resolveDocumentStatusChipColor(statusValue, statusLabel),
    },
  ];
  if (!doc.isPublished) {
    badges.push({
      id: 'visibility',
      label: 'Не опубликован',
      color: 'warning',
    });
  }

  const indexedFiles = matchedDetail
    ? buildDocumentFilesIndex(matchedDetail.files ?? [], matchedDetail.comments ?? [])
    : [];

  return {
    id: doc.id,
    kind: 'outgoing',
    title: doc.name,
    typeName: doc.documentType?.name,
    subtitle: doc.documentType?.name ? `Исходящий · ${doc.documentType.name}` : 'Исходящий документ',
    badges,
    fields: [
      { label: 'Организация', value: doc.organization?.path ?? doc.organization?.name ?? '—' },
      { label: 'Автор', value: formatAuthor(doc.createdBy) },
      { label: 'Тип документа', value: doc.documentType?.name ?? '—' },
      {
        label: 'Срок выполнения',
        value: formatDocumentDeadline(doc.deadline),
        tone: deadlineFieldTone(doc.deadline, doc.status),
      },
      { label: 'Создан', value: formatDateTime(doc.createdAt), tone: 'muted' },
      { label: 'Обновлён', value: formatDateTime(doc.updatedAt), tone: 'muted' },
    ],
    description: doc.description ?? null,
    participants: matchedDetail
      ? mapParticipants(matchedDetail.executors ?? [], matchedDetail.recipients ?? [])
      : undefined,
    files: matchedDetail
      ? indexedFiles.map((file) => ({
        key: file.key,
        id: file.id,
        name: file.filename,
        size: file.size,
      }))
      : undefined,
    filesCount: matchedDetail ? indexedFiles.length : undefined,
    commentsCount: matchedDetail ? (matchedDetail.comments?.length ?? 0) : undefined,
    isLoadingDetails: !matchedDetail && isLoadingDetails,
  };
}

export function buildAckInboxPreviewData(
  row: AckDocument,
  detail?: AckDocument | null,
  isLoadingDetails = false,
): DocumentPreviewData {
  const matchedDetail = detail && detail.id === row.id ? detail : null;
  const doc = matchedDetail ? { ...row, ...matchedDetail } : row;
  const life = ackLifecycle(doc);
  const myStatusLabel = doc.myStatusLabel ?? ackStatusLabel(doc.myStatus);
  const files = doc.files ?? [];
  const filesCount = files.length > 0 ? files.length : (doc.filesCount ?? 0);

  const badges: DocumentPreviewBadge[] = [
    {
      id: 'my-status',
      label: myStatusLabel,
      status: doc.myStatus,
      color: ackStatusColor(doc.myStatus),
    },
    {
      id: 'lifecycle',
      label: life.label,
      color: life.color,
    },
  ];
  if (doc.isOverdue) {
    badges.push({
      id: 'overdue',
      label: 'Просрочен',
      color: 'danger',
    });
  }

  return {
    id: doc.id,
    kind: 'acknowledgment-inbox',
    title: doc.title,
    typeName: doc.category?.name,
    subtitle: doc.category?.name ? `Ознакомление · ${doc.category.name}` : 'Ознакомление',
    badges,
    fields: [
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
      {
        label: 'Дата отметки',
        value: doc.myActedAt ? formatDateTimeHumanized(doc.myActedAt) : '—',
        tone: 'muted',
      },
    ],
    description: doc.description ?? null,
    comment: doc.myComment
      ? {
        label: 'Ваш комментарий',
        text: doc.myComment,
        actedAt: doc.myActedAt,
      }
      : null,
    files: files.map((file, index) => ({
      key: `ack-${file.id}-${index}`,
      id: file.id,
      name: file.name,
      size: file.size,
    })),
    filesCount,
    isLoadingDetails: !matchedDetail && isLoadingDetails,
  };
}

export function buildAckAdminPreviewData(
  row: AckDocument,
  detail?: AckDocument | null,
  isLoadingDetails = false,
): DocumentPreviewData {
  const matchedDetail = detail && detail.id === row.id ? detail : null;
  const doc = matchedDetail ? { ...row, ...matchedDetail } : row;
  const life = ackLifecycle(doc);
  const files = doc.files ?? [];
  const filesCount = files.length > 0 ? files.length : (doc.filesCount ?? 0);

  const badges: DocumentPreviewBadge[] = [
    {
      id: 'lifecycle',
      label: life.label,
      color: life.color,
    },
  ];
  if (doc.isOverdue) {
    badges.push({
      id: 'overdue',
      label: 'Просрочен',
      color: 'danger',
    });
  }

  const fields: DocumentPreviewData['fields'] = [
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

  if (doc.archivedAt) {
    fields.push({
      label: 'В архиве с',
      value: formatDateTimeHumanized(doc.archivedAt),
      tone: 'muted',
    });
  }

  const stats = doc.stats;
  const coverage =
    stats && !doc.isDraft && doc.publishedAt
      ? {
        done: stats.done,
        total: stats.total,
        percent: ackCoveragePercent(stats.done, stats.total),
        acknowledged: stats.acknowledged,
        disagreed: stats.disagreed,
        later: stats.later,
        pending: stats.pending,
        audience: ackAudienceLabel(doc.audience),
      }
      : null;

  return {
    id: doc.id,
    kind: 'acknowledgment-admin',
    title: doc.title,
    typeName: doc.category?.name,
    subtitle: doc.category?.name ? `Реестр · ${doc.category.name}` : 'Реестр ознакомления',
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
    coverage,
    isLoadingDetails: !matchedDetail && isLoadingDetails,
  };
}
