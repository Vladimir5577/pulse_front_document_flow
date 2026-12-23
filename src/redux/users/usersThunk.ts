import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { apiFetch } from '@/lib/api';
import type {
  UsersListResponse,
  UsersOrder,
  UsersOrderBy,
  UsersRolesListResponse,
  UserViewResponse,
} from '@/types/features/users';
import type { AppDispatch, RootState } from '../store';
import {
  usersListFetch,
  usersListFetched,
  usersListFetchError,
  usersRolesListFetch,
  usersRolesListFetched,
  usersRolesListFetchError,
  userViewFetch,
  userViewFetched,
  userViewFetchError,
} from './usersSlice';

export interface FetchUsersListParams {
  page?: number;
  search?: string;
  pageSize?: number;
  organizationId?: number | null;
  roleId?: number | null;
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
      const roleId = params.roleId !== undefined ? params.roleId : state.roleId;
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

      if (roleId !== null && roleId > 0) {
        query.set('role_id', String(roleId));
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
          roleId,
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

export const fetchUserById = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(userViewFetch());

      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<UserViewResponse>(`/spa/api/users/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(userViewFetched(responseData.user));

      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(userViewFetchError(e.message));
      } else {
        dispatch(userViewFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
