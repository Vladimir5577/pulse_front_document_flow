import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { apiFetch } from '@/lib/api';
import type { UsersListResponse, UsersOrder, UsersOrderBy, UsersRolesListResponse } from '@/types/features/users';
import type { AppDispatch, RootState } from '../store';
import {
  usersListFetch,
  usersListFetched,
  usersListFetchError,
  usersRolesListFetch,
  usersRolesListFetched,
  usersRolesListFetchError,
} from './usersSlice';

export interface FetchUsersListParams {
  page?: number;
  search?: string;
  pageSize?: number;
  organizationId?: number | null;
  orderBy?: UsersOrderBy;
  order?: UsersOrder;
}

let usersListAbort: AbortController | null = null;

export const fetchUsersList = (params: FetchUsersListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    usersListAbort?.abort();
    const controller = new AbortController();
    usersListAbort = controller;

    try {
      dispatch(usersListFetch());

      const state = getState().users;
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const search = params.search ?? state.search ?? '';
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const organizationId =
        params.organizationId !== undefined ? params.organizationId : state.organizationId;
      const orderBy = params.orderBy ?? state.orderBy ?? 'lastname';
      const order = params.order ?? state.order ?? 'ASC';
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
        order_by: orderBy,
        order,
      });

      if (search.trim() !== '') {
        query.set('search', search.trim());
      }

      if (organizationId !== null && organizationId > 0) {
        query.set('organization_id', String(organizationId));
      }

      const responseData = await apiFetch<UsersListResponse>(
        `/spa/api/users?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        },
      );

      dispatch(
        usersListFetched({
          response: responseData,
          // Без .trim(): иначе draft с пробелом ≠ Redux и debounce уходит в цикл.
          search,
          organizationId,
          page,
          pageSize,
          orderBy,
          order,
        }),
      );

      return responseData;
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return;
      }
      if (e instanceof Error) {
        dispatch(usersListFetchError(e.message));
      } else {
        dispatch(usersListFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchUsersRolesList = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(usersRolesListFetch());

      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<UsersRolesListResponse>('/spa/api/users/roles', {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(usersRolesListFetched(responseData.roles));

      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(usersRolesListFetchError(e.message));
      } else {
        dispatch(usersRolesListFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
