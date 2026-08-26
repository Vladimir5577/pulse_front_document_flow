import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  VoicemailMailboxesResponse,
  VoicemailMessagesResponse,
} from '@/types/features/voicemail';

const PREFIX = '/spa/api/external-api/voicemail';
const BUSY_RETRY_MS = 1500;

function authHeaders(): HeadersInit {
  const accessToken = store.getState().auth.accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

function isBusy(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && error.status === 409;
}

async function voicemailGet<T>(url: string): Promise<T> {
  const options = { method: 'GET' as const, credentials: 'include' as const, headers: authHeaders() };
  try {
    return await apiFetch<T>(url, options);
  } catch (error) {
    if (!isBusy(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, BUSY_RETRY_MS));
    return apiFetch<T>(url, { ...options, headers: authHeaders() });
  }
}

export function fetchVoicemailMailboxes(): Promise<VoicemailMailboxesResponse> {
  return voicemailGet(`${PREFIX}/mailboxes`);
}

export function fetchVoicemailMessages(
  mailbox: string,
  limit = 50,
): Promise<VoicemailMessagesResponse> {
  const query = new URLSearchParams({ audio: '0', limit: String(limit) });
  return voicemailGet(
    `${PREFIX}/mailboxes/${encodeURIComponent(mailbox)}/messages?${query}`,
  );
}
