import { formatDateTimeHumanized } from '@/lib/utils';
import type { User } from '@/types/global';
import type { VoicemailMessage, VoicemailRow } from '@/types/features/voicemail';

import { VOICEMAIL_PREFIX, VOICEMAIL_STATUS_CHOICES, voicemailMailboxName } from './constants';

export function voicemailAudioUrl(id: number): string {
  return `${VOICEMAIL_PREFIX}/messages/${id}/audio`;
}

/** Минимальная ширина панели обращения (% от группы Resizable). */
export const VOICEMAIL_DETAIL_MIN_SIZE = 30;
export const VOICEMAIL_DETAIL_DEFAULT_SIZE_LG = 50;
export const VOICEMAIL_DETAIL_DEFAULT_SIZE_XL = 50;
export const VOICEMAIL_DETAIL_MAX_SIZE_LG = 80;
export const VOICEMAIL_DETAIL_MAX_SIZE_XL = 80;

export const VOICEMAIL_RESIZABLE_AUTO_SAVE_ID = 'voicemail:detail';
export const VOICEMAIL_LIST_PANEL_ID = 'voicemail-list';
export const VOICEMAIL_DETAIL_PANEL_ID = 'voicemail-detail';

export function formatVoicemailDuration(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

export function matchesVoicemailSearch(
  callerNumber: string,
  callerName: string,
  search: string,
): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  const digits = query.replace(/\D/g, '');
  if (digits && callerNumber.replace(/\D/g, '').includes(digits)) return true;
  return callerName.toLowerCase().includes(query);
}

export function formatVoicemailCaller(number: string, name: string): string {
  const callerNumber = number.trim();
  const callerName = name.trim();
  if (callerNumber && callerName && callerName !== callerNumber) {
    return `${callerName}, ${callerNumber}`;
  }
  return callerNumber || callerName || 'Номер не определён';
}

export function formatVoicemailId(id: number): string {
  return String(id);
}

export function getVoicemailStatusLabel(status: string): string {
  return VOICEMAIL_STATUS_CHOICES.find((choice) => choice.value === status)?.label ?? status;
}

export function getVoicemailStatusColor(
  status: string,
): 'accent' | 'warning' | 'success' | 'danger' | 'default' {
  switch (status) {
    case 'new':
      return 'danger';
    case 'in_progress':
      return 'warning';
    case 'done':
      return 'success';
    case 'spam':
      return 'default';
    default:
      return 'accent';
  }
}

export function formatVoicemailUserName(user: User | null | undefined): string {
  if (!user) return '';
  const name = [user.lastname, user.firstname, user.patronymic]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return name || user.login || '';
}

export function voicemailDownloadName(row: VoicemailRow): string {
  const caller = (row.callerNumber.trim() || 'unknown').replace(/[^\d+a-zA-Zа-яА-ЯёЁ-]/g, '');
  const stamp = row.receivedAt.slice(0, 19).replace(/[:T]/g, '-');
  return `voicemail-${row.mailbox}-${caller || 'unknown'}-${stamp}.mp3`;
}

export function buildVoicemailTaskTitle(row: VoicemailRow): string {
  return `${row.mailbox} · Голосовое обращение ${formatVoicemailId(row.id)} · ${formatVoicemailCaller(row.callerNumber, row.callerName)}`;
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
    `Статус: ${getVoicemailStatusLabel(row.status)}`,
    row.adminComment ? `Комментарий: ${row.adminComment}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export function toVoicemailRow(message: VoicemailMessage): VoicemailRow {
  return {
    ...message,
    mailboxName: voicemailMailboxName(message.mailbox, message.mailboxName),
    audioUrl: voicemailAudioUrl(message.id),
  };
}
