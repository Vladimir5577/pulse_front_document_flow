import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  NewsAcknowledgeResponse,
  NewsCommentsResponse,
  NewsDetail,
  NewsListApiResponse,
  NewsState,
} from '@/types/features/news';

const DEFAULT_NEWS_PAGE = 1;
const DEFAULT_NEWS_PAGE_SIZE = 10;
const DEFAULT_NEWS_TYPE = 'news';
const DEFAULT_COMMENTS_LIMIT = 10;

const initialState: NewsState = {
  items: [],
  typeChoices: [],
  page: DEFAULT_NEWS_PAGE,
  pageSize: DEFAULT_NEWS_PAGE_SIZE,
  total: 0,
  selectedType: DEFAULT_NEWS_TYPE,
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
  acknowledgeLoading: false,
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
    },
    newsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    newsTypeChanged: (state, action: PayloadAction<string>) => {
      state.selectedType = action.payload;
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
    newsAcknowledge: (state) => {
      state.acknowledgeLoading = true;
    },
    newsAcknowledged: (state, action: PayloadAction<NewsAcknowledgeResponse>) => {
      state.acknowledgeLoading = false;
      if (state.detail) {
        state.detail.userStatus = action.payload.userStatus;
      }
      state.items = state.items.map((item) =>
        state.detail && item.id === state.detail.id ? { ...item, userStatus: action.payload.userStatus } : item,
      );
    },
    newsAcknowledgeError: (state) => {
      state.acknowledgeLoading = false;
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
