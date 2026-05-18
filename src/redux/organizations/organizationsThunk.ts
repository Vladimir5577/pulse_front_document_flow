import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { apiFetch } from '@/lib/api';
import type { OrganizationsListResponse, OrganizationViewResponse } from '@/types/features/organizations';
import type { AppDispatch, RootState } from '../store';
import {
  organizationsListFetch,
  organizationsListFetched,
  organizationsListFetchError,
  organizationViewFetch,
  organizationViewFetched,
  organizationViewFetchError,
} from './organizationsSlice';

export interface FetchOrganizationsListParams {
  page?: number;
  search?: string;
  pageSize?: number;
}

export const fetchOrganizationsList = (params: FetchOrganizationsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(organizationsListFetch());

      const state = getState().organizations;
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const search = params.search ?? state.search ?? '';
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });

      if (search.trim() !== '') {
        query.set('search', search.trim());
      }

      const responseData = await apiFetch<OrganizationsListResponse>(
        `/spa/api/organizations?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(
        organizationsListFetched({
          response: responseData,
          search: search.trim(),
          page,
          pageSize,
        }),
      );

      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(organizationsListFetchError(e.message));
      } else {
        dispatch(organizationsListFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchOrganizationById = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(organizationViewFetch());

      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<OrganizationViewResponse>(
        `/spa/api/organizations/${id}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(organizationViewFetched(responseData));

      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(organizationViewFetchError(e.message));
      } else {
        dispatch(organizationViewFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
