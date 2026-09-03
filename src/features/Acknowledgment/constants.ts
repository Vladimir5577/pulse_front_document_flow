/** Совпадает с гейтом контроллеров: `/spa/api/me` отдаёт роли уже раскрытыми. */
export const ACK_OFFICE_ROLES = ['ROLE_DOC_OFFICE', 'ROLE_ADMIN'] as const;

export const ACK_MY_HISTORY_PAGE_SIZE = 20;
export const ACK_ADMIN_PAGE_SIZE = 20;
export const ACK_REPORT_PAGE_SIZE = 50;

export const ACK_PENDING_POLL_MS = 60_000;

export const ACK_STATUS_LABELS: Record<string, string> = {
  ACKNOWLEDGED: 'Ознакомлен',
  DISAGREED: 'Ознакомлен, не согласен',
  LATER: 'Ознакомлюсь позже',
};

export function hasAckOfficeRole(roles: readonly string[]): boolean {
  return ACK_OFFICE_ROLES.some((role) => roles.includes(role));
}
