import type { FilePreviewKind } from '@/components/DialogFilesPreviewer';
import type { BoardCardAttachment } from '@/types/features/projects';

/** Общий лимит размера одного вложения (100 МБ), как на бэкенде SPA API. */
export const MAX_ATTACHMENT_FILE_SIZE_BYTES = 100 * 1024 * 1024;

export function getOversizedAttachmentFiles(files: File[]): File[] {
  return files.filter((file) => file.size > MAX_ATTACHMENT_FILE_SIZE_BYTES);
}

const attachmentSourcePaths = new WeakMap<File, string>();

/** Запоминает источник прикреплённого файла (портальный каталог/папка, шаблон и т.п.). */
export function setAttachmentSourcePath(file: File, sourcePath: string): File {
  const trimmed = sourcePath.trim();
  if (trimmed) {
    attachmentSourcePaths.set(file, trimmed);
  }
  return file;
}

/**
 * Возвращает человекочитаемый путь, откуда прикреплён файл.
 * Для локальных файлов браузер скрывает полный путь на диске, поэтому используется `webkitRelativePath` или «С устройства».
 */
export function getAttachmentSourcePath(file: File): string {
  const recorded = attachmentSourcePaths.get(file);
  if (recorded) return recorded;

  if (file.webkitRelativePath) {
    const normalized = file.webkitRelativePath.replace(/\\/g, '/');
    const suffix = `/${file.name}`;
    const folder = normalized.endsWith(suffix)
      ? normalized.slice(0, -suffix.length)
      : normalized;
    return folder && folder !== file.name ? `С устройства / ${folder}` : 'С устройства';
  }

  return 'С устройства';
}

type AttachmentMeta = Pick<BoardCardAttachment, 'filename' | 'contentType'>;

export function isImageAttachment(att: AttachmentMeta): boolean {
  if (att.contentType?.startsWith('image/')) return true;
  const ext = att.filename.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

export function isDocxAttachment(att: AttachmentMeta): boolean {
  if (
    att.contentType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    att.contentType === 'application/msword'
  ) {
    return true;
  }
  const ext = att.filename.split('.').pop()?.toLowerCase();
  return ext === 'doc' || ext === 'docx';
}

export function isXlsxAttachment(att: AttachmentMeta): boolean {
  if (
    att.contentType ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    att.contentType === 'application/vnd.ms-excel'
  ) {
    return true;
  }
  const ext = att.filename.split('.').pop()?.toLowerCase();
  return ext === 'xls' || ext === 'xlsx';
}

export function isPdfAttachment(att: AttachmentMeta): boolean {
  if (att.contentType === 'application/pdf') return true;
  return att.filename.split('.').pop()?.toLowerCase() === 'pdf';
}

export function isPptxAttachment(att: AttachmentMeta): boolean {
  if (
    att.contentType ===
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    return true;
  }
  return att.filename.split('.').pop()?.toLowerCase() === 'pptx';
}

export function isMp3Attachment(att: AttachmentMeta): boolean {
  if (att.contentType === 'audio/mpeg' || att.contentType === 'audio/mp3') return true;
  return att.filename.split('.').pop()?.toLowerCase() === 'mp3';
}

export function getAttachmentPreviewKind(att: AttachmentMeta): FilePreviewKind {
  if (isImageAttachment(att)) return 'image';
  if (isDocxAttachment(att)) return 'docx';
  if (isXlsxAttachment(att)) return 'xlsx';
  if (isPdfAttachment(att)) return 'pdf';
  if (isPptxAttachment(att)) return 'pptx';
  if (isMp3Attachment(att)) return 'audio';
  return 'unsupported';
}

export function sortAttachmentsNewestFirst(
  attachments: BoardCardAttachment[],
): BoardCardAttachment[] {
  return [...attachments].sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });
}
