import { apiFetch } from '@/lib/api';
import { createLatestRequest, isAbortError } from '@/redux/lib/latestRequest';
import type {
  NewsAcknowledgeResponse,
  NewsComment,
  NewsCommentsResponse,
  NewsDetail,
  NewsListApiResponse,
} from '@/types/features/news';

import type { AppDispatch, RootState } from '../store';
import {
  newsAcknowledge,
  newsAcknowledgeError,
  newsAcknowledged,
  newsCommentCreate,
  newsCommentCreateError,
  newsCommentCreated,
  newsCommentsFetch,
  newsCommentsFetchError,
  newsCommentsFetched,
  newsCreate,
  newsCreateError,
  newsCreated,
  newsDeleted,
  newsActiveUpdated,
  newsDetailFetch,
  newsDetailFetchError,
  newsDetailFetched,
  newsListFetch,
  newsListFetched,
  newsListFetchError,
} from './newsSlice';

const DEFAULT_NEWS_PAGE = 1;
const DEFAULT_NEWS_PAGE_SIZE = 10;
const DEFAULT_COMMENTS_LIMIT = 10;

export interface FetchNewsListParams {
  page?: number;
  pageSize?: number;
  type?: string;
  unacknowledgedOnly?: boolean;
  activeOnly?: boolean;
}

const latestNewsList = createLatestRequest();

export const fetchNewsList = (params: FetchNewsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const signal = latestNewsList.next();
    try {
      dispatch(newsListFetch());

      const state = getState().news;
      const page = params.page ?? state.page ?? DEFAULT_NEWS_PAGE;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_NEWS_PAGE_SIZE;
      const unacknowledgedOnly = params.unacknowledgedOnly ?? state.unacknowledgedOnly;
      const activeOnly = params.activeOnly ?? state.activeOnly;
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });

      if (!unacknowledgedOnly) {
        const type = params.type ?? state.selectedType;
        if (type) {
          query.set('type', type);
        }
      }

      if (unacknowledgedOnly) {
        query.set('unacknowledged_only', '1');
      }

      query.set('is_active', activeOnly ? '1' : '0');

      const responseData = await apiFetch<NewsListApiResponse>(`/spa/api/posts?${query.toString()}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });

      if (!latestNewsList.isCurrent(signal)) return responseData;
      dispatch(newsListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (isAbortError(e)) return;
      // Ошибка устаревшего запроса не должна гасить loading нового.
      if (!latestNewsList.isCurrent(signal)) return;
      if (e instanceof Error) {
        dispatch(newsListFetchError(e.message));
      } else {
        dispatch(newsListFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchNewsDetail = (postId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(newsDetailFetch(postId));
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<NewsDetail>(`/spa/api/posts/${postId}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(newsDetailFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(
        newsDetailFetchError({
          postId,
          message: e instanceof Error ? e.message : 'An unknown error occurred',
        }),
      );
      throw e;
    }
  };

interface FetchNewsCommentsParams {
  postId: number;
  page?: number;
  limit?: number;
}

export const fetchNewsComments = ({
  postId,
  page = 1,
  limit = DEFAULT_COMMENTS_LIMIT,
}: FetchNewsCommentsParams) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(newsCommentsFetch(postId));
    const requestSeq = getState().news.commentsRequestSeq;
    try {
      const accessToken = getState().auth.accessToken;
      const offset = (page - 1) * limit;
      const query = new URLSearchParams({
        offset: String(offset),
        limit: String(limit),
      });

      const responseData = await apiFetch<NewsCommentsResponse>(
        `/spa/api/posts/${postId}/comments?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(
        newsCommentsFetched({
          postId,
          requestSeq,
          response: responseData,
          page,
          limit,
        }),
      );
      return responseData;
    } catch (e: unknown) {
      dispatch(
        newsCommentsFetchError({
          postId,
          requestSeq,
          message: e instanceof Error ? e.message : 'An unknown error occurred',
        }),
      );
      throw e;
    }
  };

export const createNewsComment = (postId: number, content: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<NewsComment> => {
    dispatch(newsCommentCreate());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<NewsComment>(`/spa/api/posts/${postId}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: content.trim() }),
      });

      dispatch(newsCommentCreated(postId));
      // Пока летел POST, пользователь мог открыть другой пост: чужую ленту
      // комментариев не перечитываем (FE-56).
      if (getState().news.detailRequestedId === postId) {
        await dispatch(fetchNewsComments({ postId, page: 1 }));
      }
      return responseData;
    } catch (e: unknown) {
      dispatch(newsCommentCreateError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const acknowledgeNews = (postId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(newsAcknowledge(postId));

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<NewsAcknowledgeResponse>(`/spa/api/posts/${postId}/acknowledge`, {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(newsAcknowledged({ postId, response: responseData }));
      return responseData;
    } catch (e) {
      dispatch(newsAcknowledgeError());
      throw e;
    }
  };

export interface CreateNewsPostPayload {
  title: string;
  type: string;
  content?: string;
  isActive: boolean;
  isRequiredAcknowledgment: boolean;
  coverImage?: File | null;
  files?: File[];
}

export const createNewsPost = (payload: CreateNewsPostPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<NewsDetail> => {
    dispatch(newsCreate());
    try {
      const accessToken = getState().auth.accessToken;
      const formData = new FormData();
      formData.append('title', payload.title.trim());
      formData.append('type', payload.type);
      if ((payload.content ?? '').trim()) {
        formData.append('content', (payload.content ?? '').trim());
      }
      formData.append('is_active', payload.isActive ? '1' : '0');
      formData.append('is_required_acknowledgment', payload.isRequiredAcknowledgment ? '1' : '0');
      if (payload.coverImage) {
        formData.append('cover_image', payload.coverImage, payload.coverImage.name);
      }
      for (const file of payload.files ?? []) {
        formData.append('files[]', file);
      }

      const responseData = await apiFetch<NewsDetail>('/spa/api/posts', {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      });

      dispatch(newsCreated(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(newsCreateError());
      throw e;
    }
  };

export const deleteNewsPost = (postId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ success: boolean }>(`/spa/api/posts/${postId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    dispatch(newsDeleted(postId));
  };

export const setNewsPostActive = (postId: number, isActive: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ success: boolean; isActive: boolean }>(`/spa/api/posts/${postId}/active`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ is_active: isActive }),
    });
    dispatch(newsActiveUpdated({ postId, isActive }));
  };
