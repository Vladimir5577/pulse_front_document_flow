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
  unacknowledgedCount: 0,
  loading: false,
  error: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  comments: [],
  commentsTotal: 0,
  commentsPage: 1,
  commentsOffset: 0,
  commentsLimit: DEFAULT_COMMENTS_LIMIT,
  commentsHasMore: false,
  commentsLoading: false,
  commentsError: null,
  commentSubmitting: false,
  acknowledgingPostId: null,
  createLoading: false,
  createError: null,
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
      state.unacknowledgedCount = action.payload.unacknowledgedCount;
    },
    newsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    newsTypeChanged: (state, action: PayloadAction<string>) => {
      state.selectedType = action.payload;
      state.unacknowledgedOnly = false;
      state.page = DEFAULT_NEWS_PAGE;
    },
    newsUnacknowledgedFilterChanged: (state, action: PayloadAction<boolean>) => {
      state.unacknowledgedOnly = action.payload;
      if (action.payload) {
        state.selectedType = '';
      }
      state.page = DEFAULT_NEWS_PAGE;
    },
    newsListFilterChanged: (
      state,
      action: PayloadAction<{ selectedType: string; unacknowledgedOnly: boolean }>,
    ) => {
      state.selectedType = action.payload.selectedType;
      state.unacknowledgedOnly = action.payload.unacknowledgedOnly;
      state.page = DEFAULT_NEWS_PAGE;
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
      state.commentsOffset = action.payload.response.nextOffset;
      state.commentsHasMore = action.payload.response.hasMore;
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
      state.createError = null;
    },
    newsCreated: (state, action: PayloadAction<NewsDetail>) => {
      state.createLoading = false;
      state.items = [action.payload, ...state.items];
      state.total += 1;
    },
    newsCreateError: (state, action: PayloadAction<string>) => {
      state.createLoading = false;
      state.createError = action.payload;
    },
  },
});

export const {
  newsListFetch,
  newsListFetched,
  newsListFetchError,
  newsTypeChanged,
  newsUnacknowledgedFilterChanged,
  newsListFilterChanged,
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
} = newsSlice.actions;

export const { actions: newsActions, reducer: newsReducer } = newsSlice;
export default newsReducer;
