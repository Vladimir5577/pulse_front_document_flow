import { formatDateTimeHumanized } from '@/lib/utils';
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

function hexToDecimal(value: string): string | null {
  const hex = value.trim().replace(/^0x/i, '');
  if (!hex || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  return BigInt(`0x${hex}`).toString(10);
}

/** Вторая половина Asterisk-id (после `-` или правая половина hex) в десятичном виде. */
export function formatVoicemailId(id: string): string {
  const raw = id.trim();
  const hex = raw.replace(/^0x/i, '');
  const tail = raw.includes('-')
    ? raw.slice(raw.indexOf('-') + 1)
    : hex.length >= 2 && hex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hex)
      ? hex.slice(hex.length / 2)
      : null;
  return (tail && hexToDecimal(tail)) || raw;
}

export function voicemailDownloadName(row: VoicemailRow): string {
  const caller = (row.callerNumber.trim() || 'unknown').replace(/[^\d+a-zA-Zа-яА-ЯёЁ-]/g, '');
  const stamp = row.receivedAt.slice(0, 19).replace(/[:T]/g, '-');
  return `voicemail-${row.mailbox}-${caller || 'unknown'}-${stamp}.mp3`;
}

export function buildVoicemailTaskText(row: VoicemailRow): string {
  return [
    'Голосовое обращение',
    '----------------',
    `ID: ${formatVoicemailId(row.id)}`,
    `Звонящий: ${formatVoicemailCaller(row.callerNumber, row.callerName)}`,
    `Ящик: ${row.mailboxName} (${row.mailbox})`,
    `Когда: ${formatDateTimeHumanized(row.receivedAt)}`,
    `Длительность: ${formatVoicemailDuration(row.durationSec)}`,
  ].join('\n');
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
