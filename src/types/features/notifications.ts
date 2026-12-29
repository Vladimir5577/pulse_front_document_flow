export interface NotificationItem {
  id: number | null;
  type: string;
  typeLabel: string;
  title: string;
  message: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

/** Ответ `GET /spa/api/notifications`. */
export interface NotificationsListResponse {
  items: NotificationItem[];
  page: number;
  pageSize: number;
  total: number;
  unreadCount: number;
  unreadDocumentsCount: number;
}

/** Ответ `GET /spa/api/notifications/latest`. */
export interface NotificationsLatestResponse {
  unreadCount: number;
  unreadDocumentsCount: number;
  notifications: NotificationItem[];
}

export interface NotificationsState {
  items: NotificationItem[];
  latest: NotificationItem[];
  page: number;
  pageSize: number;
  total: number;
  unreadCount: number;
  unreadDocumentsCount: number;
  loading: boolean;
  error: string | null;
  latestLoading: boolean;
  latestLoaded: boolean;
  latestError: string | null;
}
