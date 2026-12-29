import type { UnknownAction } from '@reduxjs/toolkit';

import { apiFetch } from '@/lib/api';
import type { AppDispatch, RootState } from '../store';

interface DashboardParams {
  limit: number;
  offset: number;
  controller?: AbortController;
}

export function selectAnalyticsOwner(state: RootState) {
  const user = state.auth.user;
  return user ? JSON.stringify([user.id, user.roles]) : null;
}

export function createDashboardLoader<T>(
  endpoint: string,
  start: () => UnknownAction,
  success: (data: T) => UnknownAction,
  failure: (message: string) => UnknownAction,
) {
  const pending = new WeakMap<AppDispatch, AbortController>();

  const load = (params?: DashboardParams) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      const owner = selectAnalyticsOwner(getState());
      if (!owner) return;
      const controller = params?.controller ?? new AbortController();
      pending.get(dispatch)?.abort();
      pending.set(dispatch, controller);
      try {
        dispatch(start());
        const { accessToken } = getState().auth;
        const query = params
          ? '?' + new URLSearchParams({ limit: String(params.limit), offset: String(params.offset) })
          : '';
        const data = await apiFetch<T>(endpoint + query, {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        });
        if (controller.signal.aborted || owner !== selectAnalyticsOwner(getState())) return;
        dispatch(success(data));
        return data;
      } catch (error) {
        if (controller.signal.aborted || owner !== selectAnalyticsOwner(getState())) return;
        dispatch(failure(error instanceof Error ? error.message : 'An unknown error occurred'));
        return;
      } finally {
        if (pending.get(dispatch) === controller) pending.delete(dispatch);
      }
    };

  load.cancel = () => (dispatch: AppDispatch) => {
    pending.get(dispatch)?.abort();
    pending.delete(dispatch);
  };

  return load;
}
