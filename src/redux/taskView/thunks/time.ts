import { apiFetch } from '@/lib/api';
import { notifyCardChanged } from '@/redux/taskView/events';
import type { AppDispatch, RootState } from '@/redux/store';

interface EstimateResponse {
  id: number;
  estimateMinutes: number | null;
  updatedAt: string;
}

interface TimeEntryResponse {
  id: number;
  minutes: number;
  workAt: string;
  loggedMinutes: number;
}

interface DeleteTimeEntryResponse {
  loggedMinutes: number;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
}

export const setCardEstimate = (cardId: number, estimateMinutes: number | null) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    const updated = await apiFetch<EstimateResponse>(`/spa/api/kanban/cards/${cardId}/estimate`, {
      method: 'PATCH',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ estimateMinutes }),
    });
    notifyCardChanged(dispatch, {
      id: cardId,
      estimateMinutes: updated.estimateMinutes,
      updatedAt: updated.updatedAt,
    });
  };

export const createTimeEntry = (cardId: number, minutes: number, workAt: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    const created = await apiFetch<TimeEntryResponse>(`/spa/api/kanban/cards/${cardId}/time-entries`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ minutes, workAt }),
    });
    notifyCardChanged(dispatch, { id: cardId, loggedMinutes: created.loggedMinutes });
  };

export const deleteTimeEntry = (cardId: number, entryId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    const updated = await apiFetch<DeleteTimeEntryResponse>(
      `/spa/api/kanban/cards/${cardId}/time-entries/${entryId}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );
    notifyCardChanged(dispatch, { id: cardId, loggedMinutes: updated.loggedMinutes });
  };
