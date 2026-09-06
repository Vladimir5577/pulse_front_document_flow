/**
 * Лимит вложения документа (10 МБ) — как DocumentAttachmentService::MAX_FILE_SIZE
 * на бэкенде. Общий лимит вложений канбана (50 МБ) сюда не подходит: файл в
 * 20 МБ проходил проверку в форме и падал на сервере (FE-13).
 */
export const MAX_DOCUMENT_ATTACHMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export function getOversizedDocumentAttachmentFiles(files: File[]): File[] {
  return files.filter((file) => file.size > MAX_DOCUMENT_ATTACHMENT_FILE_SIZE_BYTES);
}
