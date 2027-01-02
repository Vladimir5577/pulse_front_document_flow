import type { FilePreviewKind } from '@/components/DialogFilesPreviewer';
import type {
  DocumentAttachmentDto,
  DocumentCommentDto,
  DocumentCommentFileDto,
} from '@/types/features/documentsFlow';

export type DocumentFileSource = 'document' | 'comment';

export type DocumentIndexedFile = {
  key: string;
  source: DocumentFileSource;
  id: number;
  filename: string;
  size?: number | null;
  createdAt?: string | null;
  contentType?: string | null;
  /** «Фамилия Имя» подписавших, только у вложения документа. */
  signers?: string[];
  /** Для source === 'comment' — id комментария (право удаления на уровне чата). */
  commentId?: number;
  /** Автор комментария, если файл из обсуждения. */
  authorName?: string | null;
  /** Автор комментария, админ или исполнитель: docx, xlsx, pptx и pdf можно открыть в OnlyOffice. */
  canEdit?: boolean;
};

export type DocumentFilesMonthGroup<T = DocumentIndexedFile> = {
  key: string;
  label: string;
  files: T[];
};

export type DocumentFilesSourceGroup = {
  key: DocumentFileSource;
  label: string;
  files: DocumentIndexedFile[];
};

type FileKindInput = {
  filename: string;
  contentType?: string | null;
};

export function isDocumentImageFile(file: FileKindInput): boolean {
  if (file.contentType?.startsWith('image/')) return true;
  const ext = getFileExtension(file.filename);
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

export function isDocumentPdfFile(file: FileKindInput): boolean {
  if (file.contentType === 'application/pdf') return true;
  return getFileExtension(file.filename) === 'pdf';
}

export function isDocumentDocxFile(file: FileKindInput): boolean {
  if (
    file.contentType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.contentType === 'application/msword'
  ) {
    return true;
  }
  return ['doc', 'docx'].includes(getFileExtension(file.filename));
}

export function isDocumentXlsxFile(file: FileKindInput): boolean {
  if (
    file.contentType ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    file.contentType === 'application/vnd.ms-excel'
  ) {
    return true;
  }
  return ['xls', 'xlsx'].includes(getFileExtension(file.filename));
}

export function isDocumentPptxFile(file: FileKindInput): boolean {
  if (
    file.contentType ===
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    return true;
  }
  return getFileExtension(file.filename) === 'pptx';
}

export function isDocumentAudioFile(file: FileKindInput): boolean {
  if (file.contentType === 'audio/mpeg' || file.contentType === 'audio/mp3') return true;
  return getFileExtension(file.filename) === 'mp3';
}

export function isEditableDocumentOfficeFile(filename: string): boolean {
  const ext = getFileExtension(filename);
  return ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'pdf';
}

export type DocumentFilePreviewKind = 'image' | 'pdf' | 'docx' | 'xlsx' | 'pptx';

export function getDocumentFilePreviewKind(file: FileKindInput): DocumentFilePreviewKind | null {
  if (isDocumentImageFile(file)) return 'image';
  if (isDocumentPdfFile(file)) return 'pdf';
  if (isDocumentDocxFile(file)) return 'docx';
  if (isDocumentXlsxFile(file)) return 'xlsx';
  if (isDocumentPptxFile(file)) return 'pptx';
  return null;
}

export function resolveDocumentFilePreviewKind(file: FileKindInput): FilePreviewKind {
  return getDocumentFilePreviewKind(file) ?? (isDocumentAudioFile(file) ? 'audio' : 'unsupported');
}

export function canPreviewDocumentFile(file: FileKindInput): boolean {
  return getDocumentFilePreviewKind(file) !== null;
}

const EXT_BADGE_COLORS = [
  'bg-accent text-accent-foreground',
  'bg-accent-soft text-accent-soft-foreground',
  'bg-success text-success-foreground',
  'bg-warning text-warning-foreground',
  'bg-danger text-danger-foreground',
  'bg-default text-default-foreground',
  'bg-warning-soft text-warning-soft-foreground',
  'bg-success-soft text-success-soft-foreground',
] as const;


/** Расширение из имени файла (`html`, `docx`, `…`); пусто если точки нет. */
export function getFileExtension(filename: string): string {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) return '';
  return trimmed.slice(lastDot + 1).toLowerCase();
}

/** Цвет бэджa расширения — детерминированный по ext. */
export function getExtensionBadgeClass(filename: string): string {
  const ext = getFileExtension(filename) || 'file';
  let hash = 0;
  for (let i = 0; i < ext.length; i += 1) {
    hash = ext.charCodeAt(i) + ((hash << 5) - hash);
  }
  return EXT_BADGE_COLORS[Math.abs(hash) % EXT_BADGE_COLORS.length];
}

function toIndexedDocument(
  file: DocumentAttachmentDto,
): DocumentIndexedFile {
  return {
    key: `document-${file.id}`,
    source: 'document',
    id: file.id,
    filename: file.filename,
    size: file.size,
    createdAt: file.createdAt,
    contentType: file.contentType,
    signers: file.signers,
  };
}

function toIndexedCommentFile(
  file: DocumentCommentFileDto,
  comment: DocumentCommentDto,
): DocumentIndexedFile {
  return {
    key: `comment-${comment.id}-${file.id}`,
    source: 'comment',
    id: file.id,
    filename: file.filename,
    size: file.size,
    createdAt: file.createdAt,
    contentType: file.contentType,
    commentId: comment.id,
    authorName: comment.author?.fullName?.trim() || null,
    canEdit: comment.canEditFiles ?? comment.canEdit === true,
  };
}

/** Объединяет вложения документа и файлы комментариев, новее сверху. */
export function buildDocumentFilesIndex(
  documentFiles: DocumentAttachmentDto[],
  comments: DocumentCommentDto[],
): DocumentIndexedFile[] {
  const items: DocumentIndexedFile[] = [
    ...documentFiles.map(toIndexedDocument),
    ...comments.flatMap((comment) =>
      (comment.files ?? []).map((file) =>
        toIndexedCommentFile(file, comment),
      ),
    ),
  ];

  return items.sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
    if (Number.isNaN(aTime)) return 1;
    if (Number.isNaN(bTime)) return -1;
    return bTime - aTime;
  });
}

function monthGroupKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthGroupLabel(date: Date): string {
  const label = date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Делит файлы на «Файлы документа» и «Из обсуждения» (пустые группы пропускаются). */
export function groupDocumentFilesBySource(
  files: DocumentIndexedFile[],
): DocumentFilesSourceGroup[] {
  const documentFiles = files.filter((file) => file.source === 'document');
  const commentFiles = files.filter((file) => file.source === 'comment');
  const groups: DocumentFilesSourceGroup[] = [];

  if (documentFiles.length > 0) {
    groups.push({ key: 'document', label: 'Файлы документа', files: documentFiles });
  }
  if (commentFiles.length > 0) {
    groups.push({ key: 'comment', label: 'Из обсуждения', files: commentFiles });
  }

  return groups;
}

/** Группы по месяцу (новые месяцы первыми). Без даты — «Без даты». */
export function groupDocumentFilesByMonth<T extends { createdAt?: string | null }>(
  files: T[],
): DocumentFilesMonthGroup<T>[] {
  const buckets = new Map<string, DocumentFilesMonthGroup<T>>();

  for (const file of files) {
    const parsed = file.createdAt ? new Date(file.createdAt) : null;
    const valid = parsed && !Number.isNaN(parsed.getTime());
    const key = valid ? monthGroupKey(parsed) : 'unknown';
    const label = valid ? monthGroupLabel(parsed) : 'Без даты';

    const group = buckets.get(key);
    if (group) {
      group.files.push(file);
    } else {
      buckets.set(key, { key, label, files: [file] });
    }
  }

  return [...buckets.values()].sort((a, b) => {
    if (a.key === 'unknown') return 1;
    if (b.key === 'unknown') return -1;
    return b.key.localeCompare(a.key);
  });
}
