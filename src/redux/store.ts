import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/redux/auth/authSlice';
import kanbanSlice from '@/redux/kanban/kanbanSlice';
import analyticsSlice from '@/redux/analytics/analyticsSlice';
import analyticsEmployeesSlice from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import logger from '@/redux/middleware/logger';
import { authStorageListenerMiddleware } from '@/redux/middleware/authStorageListener';

export const store = configureStore({
  reducer: {
    auth: authSlice,
    kanban: kanbanSlice,
    analytics: analyticsSlice,
    analyticsEmployees: analyticsEmployeesSlice,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware()
    .prepend(authStorageListenerMiddleware.middleware)
    .concat(logger),
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
