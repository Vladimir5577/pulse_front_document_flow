import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  VoicemailMailboxesResponse,
  VoicemailMessage,
  VoicemailMessageFilters,
  VoicemailMessagesResponse,
  VoicemailPatchPayload,
} from '@/types/features/voicemail';

export const VOICEMAIL_PREFIX = '/spa/api/external-api/voicemail';

function authHeaders(): HeadersInit {
  const accessToken = store.getState().auth.accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export function voicemailAudioUrl(id: number): string {
  return `${VOICEMAIL_PREFIX}/messages/${id}/audio`;
}

export function fetchVoicemailMailboxes(): Promise<VoicemailMailboxesResponse> {
  return apiFetch<VoicemailMailboxesResponse>(`${VOICEMAIL_PREFIX}/mailboxes`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export function fetchVoicemailMessages(
  page: number,
  filters: VoicemailMessageFilters = {},
  limit = 20,
): Promise<VoicemailMessagesResponse> {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (filters.status) query.set('status', filters.status);
  if (filters.mailbox) query.set('mailbox', filters.mailbox);
  if (filters.dateFrom) query.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) query.set('dateTo', filters.dateTo);

  return apiFetch<VoicemailMessagesResponse>(`${VOICEMAIL_PREFIX}/messages?${query}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export function patchVoicemailMessage(
  id: number,
  payload: VoicemailPatchPayload,
): Promise<VoicemailMessage> {
  return apiFetch<VoicemailMessage>(`${VOICEMAIL_PREFIX}/messages/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}
