import type { VoicemailMailbox, VoicemailMessage, VoicemailRow } from '@/types/features/voicemail';

export function formatVoicemailDuration(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

export function formatVoicemailCaller(number: string, name: string): string {
  const callerNumber = number.trim();
  const callerName = name.trim();
  if (callerNumber && callerName && callerName !== callerNumber) {
    return `${callerName}, ${callerNumber}`;
  }
  return callerNumber || callerName || 'Номер не определён';
}

export function voicemailDownloadName(row: VoicemailRow): string {
  const caller = (row.callerNumber.trim() || 'unknown').replace(/[^\d+a-zA-Zа-яА-ЯёЁ-]/g, '');
  const stamp = row.receivedAt.slice(0, 19).replace(/[:T]/g, '-');
  return `voicemail-${row.mailbox}-${caller || 'unknown'}-${stamp}.mp3`;
}

export function toVoicemailRows(
  messages: VoicemailMessage[],
  mailboxes: VoicemailMailbox[],
): VoicemailRow[] {
  const names = new Map(mailboxes.map((item) => [item.mailbox, item.name]));
  return messages
    .map((item) => ({ ...item, mailboxName: names.get(item.mailbox) || item.mailbox }))
    .sort((left, right) => right.receivedEpoch - left.receivedEpoch);
}
