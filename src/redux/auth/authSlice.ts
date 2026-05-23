import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { KanbanProjectNavItem, UserApi, AuthState } from '@/types/global';

const initialState:AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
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
    userFetched: (state, action: PayloadAction<UserApi>) => {
      state.loading = false;
      const user = action.payload;
      state.user = {
        ...user,
        projects: user.projects ?? [],
        respectname: (
          (user?.firstname || '') + (user?.patronymic ? (' ' + user?.patronymic) : '')
        ) || 'Пользователь',
      };
    },
    setTokens: (state, action: PayloadAction<{ accessToken: string; refreshToken: string }>) => {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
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
      state.accessToken = null;
      state.refreshToken = null;
      state.loading = false;
    },
    userProjectAdded: (state, action: PayloadAction<KanbanProjectNavItem>) => {
      if (state.user) {
        state.user.projects = [...state.user.projects, action.payload];
      }
    },
    userProjectRemoved: (state, action: PayloadAction<number>) => {
      if (state.user) {
        state.user.projects = state.user.projects.filter((p) => p.id !== action.payload);
      }
    },
    userProjectUpdated: (
      state,
      action: PayloadAction<{ id: number; name: string; description: string | null }>,
    ) => {
      if (!state.user) {
        return;
      }
      state.user.projects = state.user.projects.map((project) =>
        project.id === action.payload.id
          ? { ...project, name: action.payload.name, description: action.payload.description }
          : project,
      );
    },
  },
});

export const {
  userFetch,
  userFetched,
  setTokens,
  userFetchError,
  clearUser,
  clearUserFetch,
  userProjectAdded,
  userProjectRemoved,
  userProjectUpdated,
} = authSlice.actions;

export const { actions: authActions, reducer: authReducer } = authSlice;
export default authReducer;
