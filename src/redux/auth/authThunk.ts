import type { AppDispatch } from '../store';
import { userFetch, userFetched, userFetchError, clearUserFetch, clearUser } from './authSlice';
import { apiFetch } from '@/lib/api';
import { User } from '@/types/global';

export const fetchMe = (accessToken:string) => async (dispatch: AppDispatch) => {
  try {
    dispatch(userFetch());

    const responseData = {};
    // const responseData = await apiFetch('https://dummyjson.com/users/1', {
    //   method: 'GET',
    //   headers: {
    //     'Authorization': 'Bearer ' + accessToken,
    //   },
    //   credentials: 'include',
    //   customErrorHandler: () => {
    //     alert('customErrorHandler');
    //   }
    // });
    dispatch(userFetched(responseData as User));
    return responseData;
  } catch (e: unknown) {
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
  }
};

export const logout = () => async (dispatch: AppDispatch) => {
  try {
    dispatch(clearUserFetch());
    const data = await apiFetch('https://dummyjson.com/users/1');
    dispatch(clearUser());
    return data;
  } catch (e: unknown) {
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
    dispatch(clearUser());
  }
};
