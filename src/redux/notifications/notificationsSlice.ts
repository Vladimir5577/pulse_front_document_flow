import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  NotificationsLatestResponse,
  NotificationsListResponse,
  NotificationsState,
} from '@/types/features/notifications';

const DEFAULT_NOTIFICATIONS_PAGE = 1;
const DEFAULT_NOTIFICATIONS_PAGE_SIZE = 30;

const initialState: NotificationsState = {
  items: [],
  latest: [],
  page: DEFAULT_NOTIFICATIONS_PAGE,
  pageSize: DEFAULT_NOTIFICATIONS_PAGE_SIZE,
  total: 0,
  unreadCount: 0,
  unreadDocumentsCount: 0,
  loading: false,
  error: null,
  latestLoading: false,
  latestError: null,
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    notificationsListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    notificationsListFetched: (state, action: PayloadAction<NotificationsListResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.total = action.payload.total;
      state.unreadCount = action.payload.unreadCount;
      state.unreadDocumentsCount = action.payload.unreadDocumentsCount;
    },
    notificationsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    notificationsLatestFetch: (state) => {
      state.latestLoading = true;
      state.latestError = null;
    },
    notificationsLatestFetched: (state, action: PayloadAction<NotificationsLatestResponse>) => {
      state.latestLoading = false;
      state.latest = action.payload.notifications;
      state.unreadCount = action.payload.unreadCount;
      state.unreadDocumentsCount = action.payload.unreadDocumentsCount;
    },
    notificationsLatestFetchError: (state, action: PayloadAction<string>) => {
      state.latestLoading = false;
      state.latestError = action.payload;
    },
    notificationsMarkAsReadOptimistic: (state, action: PayloadAction<number>) => {
      const targetId = action.payload;

      // Счётчик уменьшаем только если уведомление и правда было непрочитанным:
      // повторный клик по уже прочитанной строке иначе занижал бейдж.
      // В latest лежат только непрочитанные — поэтому попадание туда само по
      // себе означает «было непрочитано».
      const listed = state.items.find((item) => item.id === targetId);
      const wasUnread = listed ? !listed.isRead : state.latest.some((item) => item.id === targetId);

      state.items = state.items.map((item) => {
        if (item.id !== targetId || item.isRead) {
          return item;
        }

        return { ...item, isRead: true };
      });

      state.latest = state.latest.filter((item) => item.id !== targetId);

      if (wasUnread) {
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    notificationsMarkAllAsReadOptimistic: (state) => {
      state.items = state.items.map((item) => ({ ...item, isRead: true }));
      state.latest = [];
      state.unreadCount = 0;
    },
  },
});

export const {
  notificationsListFetch,
  notificationsListFetched,
  notificationsListFetchError,
  notificationsLatestFetch,
  notificationsLatestFetched,
  notificationsLatestFetchError,
  notificationsMarkAsReadOptimistic,
  notificationsMarkAllAsReadOptimistic,
} = notificationsSlice.actions;

export const { actions: notificationsActions, reducer: notificationsReducer } = notificationsSlice;
export default notificationsReducer;
