export const ACK_DETAIL_MIN_SIZE = 30;

export const ACK_INBOX_RESIZABLE_AUTO_SAVE_ID = 'acknowledgment:inbox-detail';
export const ACK_INBOX_LIST_PANEL_ID = 'ack-inbox-list';
export const ACK_INBOX_DETAIL_PANEL_ID = 'ack-inbox-detail';

export const ACK_ADMIN_RESIZABLE_AUTO_SAVE_ID = 'acknowledgment:admin-detail';
export const ACK_ADMIN_LIST_PANEL_ID = 'ack-admin-list';
export const ACK_ADMIN_DETAIL_PANEL_ID = 'ack-admin-detail';

export function parseAckDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}
