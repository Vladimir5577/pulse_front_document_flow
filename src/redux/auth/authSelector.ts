import { createSelector } from '@reduxjs/toolkit';
import { sortByPosition } from '@/features/Projects/utils/fractionalPosition';
import type { RootState } from '../store';

export const selectUserSlice = (state: RootState) => state.auth.user;

export const selectMustChangePassword = (state: RootState) => state.auth.mustChangePassword;

export const selectSortedProjectsNav = createSelector(selectUserSlice, (user) => {
  if (!user) {
    return [];
  }

  return sortByPosition(
    user.projects.map((project) => ({
      ...project,
      position: project.position ?? 0,
    })),
  );
});
