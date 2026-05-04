import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { User, AuthState } from '@/types/global';

const initialState:AuthState = {
  user: null,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    userFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    userFetched: (state, action: PayloadAction<User>) => {
      state.loading = false;
      state.user = action.payload;
    },
    userFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    clearUserFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    clearUser: (state) => {
      state.user = null;
      state.loading = false;
    }
  },
});

export const { userFetch, userFetched, userFetchError, clearUser, clearUserFetch } = authSlice.actions;

export const { actions: authActions, reducer: authReducer } = authSlice;
export default authReducer;
