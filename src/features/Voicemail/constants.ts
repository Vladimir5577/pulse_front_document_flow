import type { VoicemailStatus } from '@/types/features/voicemail';

export const VOICEMAIL_STATUS_CHOICES = [
  { value: 'new', label: 'Новое' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'spam', label: 'Спам' },
  { value: 'done', label: 'Отработано' },
] as const satisfies ReadonlyArray<{ value: VoicemailStatus; label: string }>;

export const VOICEMAIL_PREFIX = '/spa/api/external-api/voicemail';
export const DEFAULT_VOICEMAIL_PAGE_SIZE = 20;
// ponytail: API max page size; server `search` if inbox grows past this
export const VOICEMAIL_SEARCH_SCAN_LIMIT = 100;
export const ALL_VOICEMAIL_MAILBOXES = 'all';
export const ALL_VOICEMAIL_STATUSES = 'all';

/** Номер ящика стабилен, подпись с АТС — нет. */
const VOICEMAIL_MAILBOX_NAMES: Record<string, string> = {
  '151': 'Донецкий ф-л (Абонентский отдел)',
  '152': 'Донецкий ф-л (Отдел по работе с юридическими лицами)',
  '251': 'Макеевский ф-л (Абонентский отдел)',
  '252': 'Макеевский ф-л (Отдел по работе с юридическими лицами)',
  '351': 'Шахтерский ф-л (Абонентский отдел)',
  '352': 'Шахтерский ф-л (Отдел по работе с юридическими лицами)',
  '451': 'Мариупольский ф-л (Абонентский отдел)',
  '452': 'Мариупольский ф-л (Отдел по работе с юридическими лицами)',
  '551': 'Енакиевский ф-л (Абонентский отдел)',
  '553': 'Енакиевский ф-л (Отдел по работе с юридическими лицами)',
  '651': 'Горловский ф-л (Абонентский отдел)',
  '652': 'Горловский ф-л (Отдел по работе с юридическими лицами)',
  '751': 'Амвросиевский ф-л (Абонентский отдел)',
  '752': 'Амвросиевский ф-л (Отдел по работе с юридическими лицами)',
  '851': 'Ясиноватский ф-л (Абонентский отдел)',
  '852': 'Ясиноватский ф-л (Отдел по работе с юридическими лицами)',
};

export function voicemailMailboxName(mailbox: string, fallback: string): string {
  return VOICEMAIL_MAILBOX_NAMES[mailbox] ?? fallback;
}
