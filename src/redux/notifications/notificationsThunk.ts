import { apiFetch } from '@/lib/api';
import type {
  NotificationsLatestResponse,
  NotificationsListResponse,
} from '@/types/features/notifications';

import type { AppDispatch, RootState } from '../store';
import {
  notificationsLatestFetch,
  notificationsLatestFetched,
  notificationsLatestFetchError,
  notificationsListFetch,
  notificationsListFetched,
  notificationsListFetchError,
  notificationsMarkAllAsReadOptimistic,
  notificationsMarkAsReadOptimistic,
} from './notificationsSlice';

const DEFAULT_NOTIFICATIONS_PAGE = 1;
const DEFAULT_NOTIFICATIONS_PAGE_SIZE = 30;
const DEFAULT_LATEST_LIMIT = 20;

export interface FetchNotificationsListParams {
  page?: number;
  pageSize?: number;
}

// Тот же приём, что в fetchProjectsList/fetchUsersList: без отмены поздний
// ответ по прошлой странице затирал актуальный список.
let notificationsListAbort: AbortController | null = null;

export const fetchNotificationsList = (params: FetchNotificationsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    notificationsListAbort?.abort();
    const controller = new AbortController();
    notificationsListAbort = controller;

    try {
      dispatch(notificationsListFetch());

      const state = getState().notifications;
      const page = params.page ?? state.page ?? DEFAULT_NOTIFICATIONS_PAGE;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_NOTIFICATIONS_PAGE_SIZE;
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });

      const responseData = await apiFetch<NotificationsListResponse>(
        `/spa/api/notifications?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        },
      );

      dispatch(notificationsListFetched(responseData));

      return responseData;
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return;
      }
      if (e instanceof Error) {
        dispatch(notificationsListFetchError(e.message));
      } else {
        dispatch(notificationsListFetchError('An unknown error occurred'));
      }

      throw e;
    }
  };

export interface FetchNotificationsLatestParams {
  limit?: number;
}

export const fetchNotificationsLatest = (params: FetchNotificationsLatestParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(notificationsLatestFetch());

      const accessToken = getState().auth.accessToken;
      const limit = params.limit ?? DEFAULT_LATEST_LIMIT;

      const query = new URLSearchParams({
        limit: String(limit),
      });

      const responseData = await apiFetch<NotificationsLatestResponse>(
        `/spa/api/notifications/latest?${query.toString()}`,
        {
          method: 'GET',
          isCustomErrorHandler: true,
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(notificationsLatestFetched(responseData));

      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(notificationsLatestFetchError(e.message));
      } else {
        dispatch(notificationsLatestFetchError('An unknown error occurred'));
      }
    }
  };

export const markNotificationAsRead = (notificationId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<{ success: boolean }>(`/spa/api/notifications/${notificationId}/read`, {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    dispatch(notificationsMarkAsReadOptimistic(notificationId));
  };

export const markAllNotificationsAsRead = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<{ success: boolean }>('/spa/api/notifications/read-all', {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    dispatch(notificationsMarkAllAsReadOptimistic());
  };
