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
  detailRequestedId: null,
  comments: [],
  commentsPostId: null,
  commentsRequestSeq: 0,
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
      // Бэкенд старой версии поле не отдаёт — прошлое значение не затираем.
      state.unacknowledgedCount = action.payload.unacknowledgedCount ?? state.unacknowledgedCount;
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
    newsDetailFetch: (state, action: PayloadAction<number>) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detailRequestedId = action.payload;
      // Содержимое прошлого поста под новым id не показываем: кнопки
      // «ознакомлен»/«удалить» бьют по новому id (FE-16).
      if (state.detail && state.detail.id !== action.payload) {
        state.detail = null;
      }
    },
    newsDetailFetched: (state, action: PayloadAction<NewsDetail>) => {
      if (state.detailRequestedId !== null && state.detailRequestedId !== action.payload.id) return;
      state.detailLoading = false;
      state.detail = action.payload;
    },
    newsDetailFetchError: (state, action: PayloadAction<{ postId: number; message: string }>) => {
      if (state.detailRequestedId !== null && state.detailRequestedId !== action.payload.postId) return;
      state.detailLoading = false;
      state.detailError = action.payload.message;
    },
    newsCommentsFetch: (state, action: PayloadAction<number>) => {
      state.commentsLoading = true;
      state.commentsError = null;
      state.commentsRequestSeq += 1;
      if (state.commentsPostId !== action.payload) {
        // Лента комментариев прошлого поста под новым не показывается (FE-56).
        state.commentsPostId = action.payload;
        state.comments = [];
        state.commentsTotal = 0;
        state.commentsPage = 1;
      }
    },
    newsCommentsFetched: (
      state,
      action: PayloadAction<{
        postId: number;
        requestSeq: number;
        response: NewsCommentsResponse;
        page: number;
        limit: number;
      }>,
    ) => {
      if (state.commentsPostId !== action.payload.postId) return;
      if (state.commentsRequestSeq !== action.payload.requestSeq) return;
      state.commentsLoading = false;
      state.comments = action.payload.response.items;
      state.commentsTotal = action.payload.response.total;
      state.commentsPage = action.payload.page;
      state.commentsLimit = action.payload.limit;
    },
    newsCommentsFetchError: (
      state,
      action: PayloadAction<{ postId: number; requestSeq: number; message: string }>,
    ) => {
      if (state.commentsPostId !== action.payload.postId) return;
      if (state.commentsRequestSeq !== action.payload.requestSeq) return;
      state.commentsLoading = false;
      state.commentsError = action.payload.message;
    },
    newsCommentCreate: (state) => {
      state.commentSubmitting = true;
      state.commentsError = null;
    },
    newsCommentCreated: (state, action: PayloadAction<number>) => {
      const postId = action.payload;
      state.commentSubmitting = false;
      if (state.commentsPostId === postId) {
        state.commentsTotal += 1;
      }
      if (state.detail?.id === postId) {
        state.detail.commentCount += 1;
      }
      state.items = state.items.map((item) =>
        item.id === postId ? { ...item, commentCount: item.commentCount + 1 } : item,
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
