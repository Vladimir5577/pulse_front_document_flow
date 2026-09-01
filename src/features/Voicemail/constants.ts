import type { VoicemailStatus } from '@/types/features/voicemail';

export const VOICEMAIL_STATUS_CHOICES = [
  { value: 'new', label: 'Новое' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'spam', label: 'Спам' },
  { value: 'done', label: 'Отработано' },
] as const satisfies ReadonlyArray<{ value: VoicemailStatus; label: string }>;

export const DEFAULT_VOICEMAIL_PAGE_SIZE = 20;
// ponytail: API max page size; server `search` if inbox grows past this
export const VOICEMAIL_SEARCH_SCAN_LIMIT = 100;
export const ALL_VOICEMAIL_MAILBOXES = 'all';
export const ALL_VOICEMAIL_STATUSES = 'all';
