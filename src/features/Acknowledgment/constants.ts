/** Совпадает с гейтом контроллеров: `/spa/api/me` отдаёт роли уже раскрытыми. */
export const ACK_OFFICE_ROLES = ['ROLE_DOC_OFFICE', 'ROLE_ADMIN'] as const;

export const ACK_MY_HISTORY_PAGE_SIZE = 20;
export const ACK_ADMIN_PAGE_SIZE = 20;
export const ACK_REPORT_PAGE_SIZE = 50;

export const ACK_PENDING_POLL_MS = 60_000;

/** Совпадает с бэкендом (`ack_file_too_large`). */
export const ACK_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

export const ACK_FILES_HINT = 'PDF, Word, Excel, JPEG, PNG. Не больше 25 МБ. После публикации файлы не меняются.';

export const ACK_STATUS_LABELS: Record<string, string> = {
  ACKNOWLEDGED: 'Ознакомлен',
  DISAGREED: 'Ознакомлен, не согласен',
  LATER: 'Ознакомлюсь позже',
};

export const ACK_STATUS_ACTIONS = [
  { value: 'ACKNOWLEDGED', label: 'Ознакомлен' },
  { value: 'DISAGREED', label: 'Ознакомлен, не согласен' },
  { value: 'LATER', label: 'Ознакомлюсь позже' },
] as const;

export const ACK_REPORT_FILTERS = [
  { id: '', label: 'Все' },
  { id: 'pending', label: 'Не отмечены' },
  { id: 'ACKNOWLEDGED', label: 'Ознакомлены' },
  { id: 'DISAGREED', label: 'Не согласны' },
  { id: 'LATER', label: 'Позже' },
] as const;

export function hasAckOfficeRole(roles: readonly string[]): boolean {
  return ACK_OFFICE_ROLES.some((role) => roles.includes(role));
}
