import { apiFetch } from '@/lib/api';
import type {
  NotificationItem,
  NotificationsLatestResponse,
  NotificationsListResponse,
} from '@/types/features/notifications';

import type { AppDispatch, RootState } from '../store';
import { setIncomingPage } from '../documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments, fetchNewIncomingCount } from '../documentsFlow/documentsFlowThunk';
import { fetchPurchaseDecisionCount, fetchPurchaseDecisionRequired } from '../purchases/purchasesThunk';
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

let latestTicket = 0;

/** Тип собирается из routing key `purchase.notification.*` → `PURCHASE_*`. */
const isPurchaseNotification = (item: NotificationItem): boolean =>
  item.type.startsWith('PURCHASE_') || (item.link?.startsWith('/purchases/') ?? false);

/** `document.notification.incoming` → `DOCUMENT_INCOMING`. */
const isIncomingDocumentNotification = (item: NotificationItem): boolean =>
  item.type === 'DOCUMENT_INCOMING';

export interface FetchNotificationsListParams {
  page?: number;
  pageSize?: number;
}

export const fetchNotificationsList = (params: FetchNotificationsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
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
        },
      );

      dispatch(notificationsListFetched(responseData));

      return responseData;
    } catch (e: unknown) {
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
    const { accessToken, user } = getState().auth;
    if (!accessToken || !user) return;
    const ticket = ++latestTicket;
    const isCurrent = () => ticket === latestTicket && getState().auth.user?.id === user.id;
    try {
      dispatch(notificationsLatestFetch());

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

      if (!isCurrent()) return;
      const { latest, latestLoaded } = getState().notifications;
      const knownIds = new Set(latest.map((item) => item.id));
      dispatch(notificationsLatestFetched(responseData));
      const isNew = (item: NotificationItem) => item.id == null || !knownIds.has(item.id);
      const hasNewPurchase = latestLoaded && responseData.notifications.some(
        (item) => isPurchaseNotification(item) && isNew(item),
      );
      const hasNewIncomingDocument = latestLoaded && responseData.notifications.some(
        (item) => isIncomingDocumentNotification(item) && isNew(item),
      );
      if (hasNewPurchase) {
        if (getState().purchases.decisionQueueActive) {
          void dispatch(fetchPurchaseDecisionRequired({ silent: true }));
        } else {
          void dispatch(fetchPurchaseDecisionCount());
        }
      }
      if (hasNewIncomingDocument) {
        dispatch(setIncomingPage(1));
        if (getState().documentsFlow.inDocuments.active) {
          void dispatch(fetchIncomingDocuments({ page: 1, silent: true }));
        }
        void dispatch(fetchNewIncomingCount());
      }

      return responseData;
    } catch (e: unknown) {
      if (!isCurrent()) return;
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
