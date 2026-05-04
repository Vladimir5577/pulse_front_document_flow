import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../store';

export const selectUserSlice = (state: RootState) => state.auth.user;
export const selectUserLoading = (state: RootState) => state.auth.loading;

