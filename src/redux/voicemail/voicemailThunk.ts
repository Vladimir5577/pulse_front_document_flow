import { effectiveTextFilter } from '@/features/DocumentsFlow/documentsFlowFilters';
import {
  DEFAULT_VOICEMAIL_PAGE_SIZE,
  VOICEMAIL_PREFIX,
  VOICEMAIL_SEARCH_SCAN_LIMIT,
  voicemailMailboxName,
} from '@/features/Voicemail/constants';
import {
  formatVoicemailUserName,
  matchesVoicemailSearch,
  toVoicemailRow,
} from '@/features/Voicemail/utils';
import { apiFetch } from '@/lib/api';
import type {
  VoicemailMailboxesResponse,
  VoicemailMessage,
  VoicemailMessageFilters,
  VoicemailMessagesResponse,
  VoicemailPatchPayload,
  VoicemailPlaysResponse,
} from '@/types/features/voicemail';

import type { AppDispatch, RootState } from '../store';
import {
  voicemailListFetch,
  voicemailListFetched,
  voicemailListFetchError,
  voicemailPatch,
  voicemailPatched,
  voicemailPatchError,
  voicemailPlaysFetch,
  voicemailPlaysFetched,
  voicemailPlaysFetchError,
} from './voicemailSlice';

function authHeaders(accessToken: string | null): HeadersInit {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export const fetchVoicemailList = (params: {
  page: number;
  filters: VoicemailMessageFilters;
  search: string;
}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(voicemailListFetch());

      const accessToken = getState().auth.accessToken;
      const appliedSearch = effectiveTextFilter(params.search);
      const query = new URLSearchParams({
        page: String(appliedSearch ? 1 : params.page),
        limit: String(appliedSearch ? VOICEMAIL_SEARCH_SCAN_LIMIT : DEFAULT_VOICEMAIL_PAGE_SIZE),
      });
      if (params.filters.status) query.set('status', params.filters.status);
      if (params.filters.mailbox) query.set('mailbox', params.filters.mailbox);
      if (params.filters.dateFrom) query.set('dateFrom', params.filters.dateFrom);
      if (params.filters.dateTo) query.set('dateTo', params.filters.dateTo);

      const headers = authHeaders(accessToken);
      const cachedMailboxes = getState().voicemail.mailboxes;
      const mailboxReq = cachedMailboxes.length
        ? Promise.resolve(null)
        : apiFetch<VoicemailMailboxesResponse>(`${VOICEMAIL_PREFIX}/mailboxes`, {
          method: 'GET',
          credentials: 'include',
          headers,
        });
      const [summary, pack] = await Promise.all([
        mailboxReq,
        apiFetch<VoicemailMessagesResponse>(`${VOICEMAIL_PREFIX}/messages?${query}`, {
          method: 'GET',
          credentials: 'include',
          headers,
        }),
      ]);

      let items = pack.items.map(toVoicemailRow);
      let total = pack.pagination.total;
      let pages = pack.pagination.pages;
      if (appliedSearch) {
        items = items.filter((row) =>
          matchesVoicemailSearch(row.callerNumber, row.callerName, appliedSearch),
        );
        total = items.length;
        pages = 1;
      }

      const mailboxes = summary
        ? summary.items.map((item) => ({
          ...item,
          name: voicemailMailboxName(item.mailbox, item.name),
        }))
        : cachedMailboxes;

      dispatch(
        voicemailListFetched({
          items,
          mailboxes,
          total,
          pages,
        }),
      );

      return {
        empty: items.length === 0,
        pages,
        appliedSearch: Boolean(appliedSearch),
      };
    } catch (e: unknown) {
      dispatch(
        voicemailListFetchError(
          e instanceof Error ? e.message : 'Не удалось загрузить голосовую почту',
        ),
      );
      return null;
    }
  };

export const patchVoicemailMessage = (id: number, payload: VoicemailPatchPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(voicemailPatch());
    try {
      const state = getState();
      const updatedByName = formatVoicemailUserName(state.auth.user);
      const updated = await apiFetch<VoicemailMessage>(`${VOICEMAIL_PREFIX}/messages/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          ...authHeaders(state.auth.accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...payload,
          ...(updatedByName ? { updatedByName } : {}),
        }),
      });
      dispatch(voicemailPatched(toVoicemailRow(updated)));
      return true;
    } catch {
      dispatch(voicemailPatchError());
      return false;
    }
  };

export const fetchVoicemailPlayedByUsers = (messageId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(voicemailPlaysFetch(messageId));
      const pack = await apiFetch<VoicemailPlaysResponse>(
        `${VOICEMAIL_PREFIX}/messages/${messageId}/plays`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(voicemailPlaysFetched({ messageId, items: pack.items }));
    } catch (e: unknown) {
      dispatch(
        voicemailPlaysFetchError(
          e instanceof Error ? e.message : 'Не удалось загрузить журнал прослушиваний',
        ),
      );
    }
  };
