import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { computePosition, sortByPosition } from '@/features/Projects/utils/fractionalPosition';
import { KanbanProjectNavItem, UserApi, AuthState } from '@/types/global';

const initialState:AuthState = {
  sessionId: null,
  user: null,
  accessToken: null,
  refreshToken: null,
  isRefreshTokenInFlight: false,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    userFetch: {
      prepare: () => ({ payload: nanoid() }),
      reducer: (state, action: PayloadAction<string>) => {
        state.sessionId = action.payload;
        state.user = null;
        state.loading = true;
        state.error = null;
      },
    },
    userFetched: (state, action: PayloadAction<Omit<UserApi, 'projects'> & { projects?: KanbanProjectNavItem[] }>) => {
      const user = action.payload;
      state.loading = user.projects === undefined;
      state.user = {
        ...user,
        projects: user.projects ?? [],
        respectname: (
          (user?.firstname || '') + (user?.patronymic ? (' ' + user?.patronymic) : '')
        ) || 'Пользователь',
        avatarUrl: user.avatarUrl ?? user.avatar ?? null,
      };
    },
    userAvatarUpdated: (state, action: PayloadAction<string | null>) => {
      if (state.user) {
        state.user.avatarUrl = action.payload;
      }
    },
    setTokens: (state, action: PayloadAction<{ accessToken: string; refreshToken: string }>) => {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
    },
    // Синхронизация из localStorage: не срабатывает в authStorageMiddleware — обновляет только Redux, без обратной записи в LS.
    syncTokens: (state, action: PayloadAction<{ accessToken: string; refreshToken: string }>) => {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
    },
    setRefreshTokenInFlight: (state, action: PayloadAction<boolean>) => {
      state.isRefreshTokenInFlight = action.payload;
    },
    userFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    clearUserFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    clearUser: (_state, _action: PayloadAction<'storage' | undefined>) => initialState,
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
    userProjectNavReordered: (
      state,
      action: PayloadAction<{ projectId: number; newIndex: number }>,
    ) => {
      if (!state.user) {
        return;
      }

      const sorted = sortByPosition(
        state.user.projects.map((project) => ({
          ...project,
          position: project.position ?? 0,
        })),
      );
      const oldIndex = sorted.findIndex((project) => project.id === action.payload.projectId);
      const { newIndex } = action.payload;

      if (oldIndex === -1 || oldIndex === newIndex) {
        return;
      }

      const reordered = [...sorted];
      const [moved] = reordered.splice(oldIndex, 1);
      reordered.splice(newIndex, 0, moved);

      const newPosition = computePosition(
        newIndex > 0 ? reordered[newIndex - 1].position : undefined,
        newIndex < reordered.length - 1 ? reordered[newIndex + 1].position : undefined,
      );

      const project = state.user.projects.find((item) => item.id === action.payload.projectId);
      if (project) {
        project.position = newPosition;
      }
    },
    userProjectsReplaced: (state, action: PayloadAction<KanbanProjectNavItem[]>) => {
      if (state.user) {
        state.loading = false;
        state.user.projects = action.payload;
      }
    },
    userProjectMoved: (
      state,
      action: PayloadAction<{ id: number; folderId: number | null; position: number }>,
    ) => {
      if (!state.user) {
        return;
      }
      state.user.projects = state.user.projects.map((project) =>
        project.id === action.payload.id
          ? {
            ...project,
            folderId: action.payload.folderId,
            position: action.payload.position,
          }
          : project,
      );
    },
  },
});

export const {
  userFetch,
  userFetched,
  userAvatarUpdated,
  setTokens,
  syncTokens,
  setRefreshTokenInFlight,
  userFetchError,
  clearUser,
  clearUserFetch,
  userProjectAdded,
  userProjectRemoved,
  userProjectUpdated,
  userProjectNavReordered,
  userProjectsReplaced,
  userProjectMoved,
} = authSlice.actions;

export const { actions: authActions, reducer: authReducer } = authSlice;
export default authReducer;
