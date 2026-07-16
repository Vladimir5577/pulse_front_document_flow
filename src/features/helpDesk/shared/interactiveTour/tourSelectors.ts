import { createSelector } from '@reduxjs/toolkit';

import type { RootState } from '@/redux/store';
import type { TourLesson, TourStep } from '@/types/features/helpDeskTour';

import { getAllLessonsForDomain, getTourCatalogForPath } from './tourCatalog';

export const selectHelpDeskTourState = (state: RootState) => state.helpDeskTour;

export const selectHelpDeskTourIsEnabled = (state: RootState) => state.helpDeskTour.isEnabled;
export const selectHelpDeskTourIsMinimized = (state: RootState) => state.helpDeskTour.isMinimized;
export const selectHelpDeskTourDomain = (state: RootState) => state.helpDeskTour.domain;
export const selectHelpDeskTourActiveLessonId = (state: RootState) =>
  state.helpDeskTour.activeLessonId;
export const selectHelpDeskTourCurrentStepIndex = (state: RootState) =>
  state.helpDeskTour.currentStepIndex;
export const selectHelpDeskTourIsStepCompleted = (state: RootState) =>
  state.helpDeskTour.isStepCompleted;
export const selectHelpDeskTourCompletedLessons = (state: RootState) =>
  state.helpDeskTour.completedLessons;

/** Lessons for active domain (full set for widget list when path has single lesson subset, we use catalog). */
export function selectLessonsForDomain(
  state: RootState,
  pathname: string,
): Record<string, TourLesson> {
  const catalog = getTourCatalogForPath(pathname);
  if (catalog) {
    // Для kanban — все 3 урока; для docs/news — урок текущего экрана
    if (catalog.domain === 'kanban') {
      return catalog.lessons;
    }
    return catalog.lessons;
  }
  const domain = state.helpDeskTour.domain;
  if (!domain) return {};
  return getAllLessonsForDomain(domain);
}

export const selectHelpDeskActiveLesson = createSelector(
  [
    (state: RootState) => state.helpDeskTour.domain,
    (state: RootState) => state.helpDeskTour.activeLessonId,
  ],
  (domain, activeLessonId): TourLesson | null => {
    if (!domain || !activeLessonId) return null;
    const lessons = getAllLessonsForDomain(domain);
    return lessons[activeLessonId] ?? null;
  },
);

export const selectHelpDeskActiveStep = createSelector(
  [selectHelpDeskActiveLesson, (state: RootState) => state.helpDeskTour.currentStepIndex],
  (activeLesson, currentStepIndex): TourStep | null => {
    if (!activeLesson || currentStepIndex >= activeLesson.steps.length) return null;
    return activeLesson.steps[currentStepIndex] ?? null;
  },
);
