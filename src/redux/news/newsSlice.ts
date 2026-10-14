import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  NewsAcknowledgedPayload,
  NewsCommentsResponse,
  NewsDetail,
  NewsListApiResponse,
  NewsState,
} from '@/types/features/news';

const DEFAULT_NEWS_PAGE = 1;
const DEFAULT_NEWS_PAGE_SIZE = 10;
const DEFAULT_COMMENTS_LIMIT = 10;

const initialState: NewsState = {
  listRequestId: 0,
  items: [],
  typeChoices: [],
  page: DEFAULT_NEWS_PAGE,
  pageSize: DEFAULT_NEWS_PAGE_SIZE,
  total: 0,
  selectedType: '',
  unacknowledgedOnly: false,
  activeOnly: true,
  unacknowledgedCount: 0,
  loading: false,
  error: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  comments: [],
  commentsTotal: 0,
  commentsPage: 1,
  commentsLimit: DEFAULT_COMMENTS_LIMIT,
  commentsLoading: false,
  commentsError: null,
  commentSubmitting: false,
  acknowledgingPostId: null,
  createLoading: false,
};

const newsSlice = createSlice({
  name: 'news',
  initialState,
  reducers: {
    newsListFetch: (state) => {
      state.listRequestId += 1;
      state.loading = true;
      state.error = null;
    },
    newsListFetched: (state, action: PayloadAction<NewsListApiResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.current_page;
      state.pageSize = action.payload.pagination.items_per_page;
      state.total = action.payload.pagination.total_items;
      state.typeChoices = action.payload.filters.typeChoices;
      state.unacknowledgedCount = action.payload.unacknowledgedCount;
    },
    newsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    newsListFilterChanged: (
      state,
      action: PayloadAction<{ selectedType: string; unacknowledgedOnly: boolean }>,
    ) => {
      state.selectedType = action.payload.selectedType;
      state.unacknowledgedOnly = action.payload.unacknowledgedOnly;
      state.activeOnly = true;
      state.page = DEFAULT_NEWS_PAGE;
    },
    newsActiveOnlyChanged: (state, action: PayloadAction<boolean>) => {
      state.activeOnly = action.payload;
      state.page = DEFAULT_NEWS_PAGE;
      // Неопубликованные и «к ознакомлению» не пересекаются
      if (!action.payload) {
        state.unacknowledgedOnly = false;
      }
    },
    newsDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
    },
    newsDetailFetched: (state, action: PayloadAction<NewsDetail>) => {
      state.detailLoading = false;
      state.detail = action.payload;
    },
    newsDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    newsCommentsFetch: (state) => {
      state.commentsLoading = true;
      state.commentsError = null;
    },
    newsCommentsFetched: (
      state,
      action: PayloadAction<{ response: NewsCommentsResponse; page: number; limit: number }>,
    ) => {
      state.commentsLoading = false;
      state.comments = action.payload.response.items;
      state.commentsTotal = action.payload.response.total;
      state.commentsPage = action.payload.page;
      state.commentsLimit = action.payload.limit;
    },
    newsCommentsFetchError: (state, action: PayloadAction<string>) => {
      state.commentsLoading = false;
      state.commentsError = action.payload;
    },
    newsCommentCreate: (state) => {
      state.commentSubmitting = true;
      state.commentsError = null;
    },
    newsCommentCreated: (state) => {
      state.commentSubmitting = false;
      state.commentsTotal += 1;
      if (state.detail) {
        state.detail.commentCount += 1;
      }
      state.items = state.items.map((item) =>
        state.detail && item.id === state.detail.id ? { ...item, commentCount: item.commentCount + 1 } : item,
      );
    },
    newsCommentCreateError: (state, action: PayloadAction<string>) => {
      state.commentSubmitting = false;
      state.commentsError = action.payload;
    },
    newsAcknowledge: (state, action: PayloadAction<number>) => {
      state.acknowledgingPostId = action.payload;
    },
    newsAcknowledged: (state, action: PayloadAction<NewsAcknowledgedPayload>) => {
      const { postId, response } = action.payload;
      state.acknowledgingPostId = null;

      if (state.detail?.id === postId) {
        state.detail.userStatus = response.userStatus;
      }

      if (state.unacknowledgedOnly) {
        state.items = state.items.filter((item) => item.id !== postId);
        state.total = Math.max(0, state.total - 1);
        state.unacknowledgedCount = Math.max(0, state.unacknowledgedCount - 1);
        return;
      }

      state.items = state.items.map((item) =>
        item.id === postId ? { ...item, userStatus: response.userStatus } : item,
      );
      state.unacknowledgedCount = Math.max(0, state.unacknowledgedCount - 1);
    },
    newsAcknowledgeError: (state) => {
      state.acknowledgingPostId = null;
    },
    newsCreate: (state) => {
      state.createLoading = true;
    },
    newsCreated: (state, action: PayloadAction<NewsDetail>) => {
      state.createLoading = false;
      // Неактивные публикации не попадают в ленту (бэкенд фильтрует по isActive),
      // поэтому не добавляем их в локальный список.
      if (action.payload.isActive) {
        state.items = [action.payload, ...state.items];
        state.total += 1;
      }
    },
    newsCreateError: (state) => {
      state.createLoading = false;
    },
    newsDeleted: (state, action: PayloadAction<number>) => {
      const postId = action.payload;
      state.items = state.items.filter((item) => item.id !== postId);
      state.total = Math.max(0, state.total - 1);
      if (state.detail?.id === postId) {
        state.detail = null;
      }
    },
    newsActiveUpdated: (state, action: PayloadAction<{ postId: number; isActive: boolean }>) => {
      const { postId, isActive } = action.payload;
      if (state.detail?.id === postId) {
        state.detail.isActive = isActive;
      }
      // Убираем из текущей ленты, если статус больше не совпадает с фильтром
      if (state.activeOnly !== isActive) {
        state.items = state.items.filter((item) => item.id !== postId);
        state.total = Math.max(0, state.total - 1);
        return;
      }
      state.items = state.items.map((item) => (item.id === postId ? { ...item, isActive } : item));
    },
  },
});

export const {
  newsListFetch,
  newsListFetched,
  newsListFetchError,
  newsListFilterChanged,
  newsActiveOnlyChanged,
  newsDetailFetch,
  newsDetailFetched,
  newsDetailFetchError,
  newsCommentsFetch,
  newsCommentsFetched,
  newsCommentsFetchError,
  newsCommentCreate,
  newsCommentCreated,
  newsCommentCreateError,
  newsAcknowledge,
  newsAcknowledged,
  newsAcknowledgeError,
  newsCreate,
  newsCreated,
  newsCreateError,
  newsDeleted,
  newsActiveUpdated,
} = newsSlice.actions;

export default newsSlice.reducer;
