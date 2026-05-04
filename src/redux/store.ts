import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/redux/auth/authSlice';
import logger from '@/redux/middleware/logger';

export const store = configureStore({
  reducer: {
    auth: authSlice
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(logger),
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
