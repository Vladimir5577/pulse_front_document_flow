import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { HelpDeskTourDomain, HelpDeskTourState } from '@/types/features/helpDeskTour';

export const HELP_DESK_TOUR_STORAGE_KEY = 'help-desk-interactive-tour-state';

const emptyCompleted = (): Record<HelpDeskTourDomain, Record<string, boolean>> => ({
  documents: {},
  news: {},
  kanban: {},
  citizenAppeals: {},
  planning: {},
});

const initialState: HelpDeskTourState = {
  domain: null,
  isEnabled: false,
  isMinimized: false,
  activeLessonId: null,
  currentStepIndex: 0,
  isStepCompleted: false,
  completedLessons: {},
  completedByDomain: emptyCompleted(),
};

function readStorage(): Partial<
  Pick<HelpDeskTourState, 'completedByDomain'> & { isEnabledByDomain?: Partial<Record<HelpDeskTourDomain, boolean>> }
> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(HELP_DESK_TOUR_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as {
      completedByDomain?: Record<HelpDeskTourDomain, Record<string, boolean>>;
      isEnabledByDomain?: Partial<Record<HelpDeskTourDomain, boolean>>;
    };
  } catch {
    return null;
  }
}

export function persistHelpDeskTour(state: HelpDeskTourState) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      HELP_DESK_TOUR_STORAGE_KEY,
      JSON.stringify({
        completedByDomain: state.completedByDomain,
      }),
    );
  } catch {
    // ignore quota / private mode
  }
}

const helpDeskTourSlice = createSlice({
  name: 'helpDeskTour',
  initialState,
  reducers: {
    helpDeskTourHydrated: (state) => {
      const saved = readStorage();
      if (!saved?.completedByDomain) return;
      state.completedByDomain = {
        documents: saved.completedByDomain.documents ?? {},
        news: saved.completedByDomain.news ?? {},
        kanban: saved.completedByDomain.kanban ?? {},
        citizenAppeals: saved.completedByDomain.citizenAppeals ?? {},
        planning: saved.completedByDomain.planning ?? {},
      };
      if (state.domain) {
        state.completedLessons = state.completedByDomain[state.domain] ?? {};
      }
    },

    /** Синхронизация domain с текущим маршрутом (без авто-открытия тура). */
    helpDeskTourDomainSet: (state, action: PayloadAction<HelpDeskTourDomain | null>) => {
      const nextDomain = action.payload;
      if (state.domain === nextDomain) return;

      if (state.domain) {
        state.completedByDomain[state.domain] = state.completedLessons;
      }

      state.domain = nextDomain;
      state.activeLessonId = null;
      state.currentStepIndex = 0;
      state.isStepCompleted = false;
      state.isMinimized = false;
      // При смене раздела выключаем тур, чтобы не «висел» виджет чужого домена.
      state.isEnabled = false;
      state.completedLessons = nextDomain ? (state.completedByDomain[nextDomain] ?? {}) : {};
    },

    helpDeskTourOpen: (state, action: PayloadAction<HelpDeskTourDomain>) => {
      const domain = action.payload;
      if (state.domain && state.domain !== domain) {
        state.completedByDomain[state.domain] = state.completedLessons;
      }
      state.domain = domain;
      state.completedLessons = state.completedByDomain[domain] ?? {};
      state.isEnabled = true;
      state.isMinimized = false;
    },

    helpDeskTourToggleEnabled: (state) => {
      const next = !state.isEnabled;
      state.isEnabled = next;
      if (!next) {
        state.activeLessonId = null;
        state.currentStepIndex = 0;
        state.isStepCompleted = false;
        state.isMinimized = false;
      }
    },

    helpDeskTourClose: (state) => {
      state.isEnabled = false;
      state.activeLessonId = null;
      state.currentStepIndex = 0;
      state.isStepCompleted = false;
      state.isMinimized = false;
      if (state.domain) {
        state.completedByDomain[state.domain] = state.completedLessons;
      }
    },

    helpDeskTourToggleMinimized: (state) => {
      state.isMinimized = !state.isMinimized;
    },

    helpDeskTourStartLesson: (state, action: PayloadAction<string>) => {
      state.isEnabled = true;
      state.isMinimized = false;
      state.activeLessonId = action.payload;
      state.currentStepIndex = 0;
      state.isStepCompleted = false;
    },

    helpDeskTourStopLesson: (state) => {
      state.activeLessonId = null;
      state.currentStepIndex = 0;
      state.isStepCompleted = false;
    },

    helpDeskTourNextStep: (
      state,
      action: PayloadAction<{ lessonStepCount: number; lessonId: string }>,
    ) => {
      const { lessonStepCount, lessonId } = action.payload;
      const isLast = state.currentStepIndex >= lessonStepCount - 1;
      if (isLast) {
        state.completedLessons = { ...state.completedLessons, [lessonId]: true };
        if (state.domain) {
          state.completedByDomain[state.domain] = state.completedLessons;
        }
        state.isEnabled = false;
        state.activeLessonId = null;
        state.currentStepIndex = 0;
        state.isStepCompleted = false;
        state.isMinimized = false;
        return;
      }
      state.currentStepIndex += 1;
      state.isStepCompleted = false;
    },

    helpDeskTourPrevStep: (state) => {
      if (state.currentStepIndex > 0) {
        state.currentStepIndex -= 1;
        state.isStepCompleted = false;
      }
    },

    helpDeskTourCompleteStep: (state, action: PayloadAction<string>) => {
      // stepId validated by caller against active step
      if (!state.activeLessonId) return;
      // only mark completed; auto-advance is effect in UI
      void action.payload;
      state.isStepCompleted = true;
    },

    helpDeskTourResetProgress: (state) => {
      state.completedLessons = {};
      if (state.domain) {
        state.completedByDomain[state.domain] = {};
      }
    },
  },
});

export const {
  helpDeskTourHydrated,
  helpDeskTourDomainSet,
  helpDeskTourOpen,
  helpDeskTourToggleEnabled,
  helpDeskTourClose,
  helpDeskTourToggleMinimized,
  helpDeskTourStartLesson,
  helpDeskTourStopLesson,
  helpDeskTourNextStep,
  helpDeskTourPrevStep,
  helpDeskTourCompleteStep,
  helpDeskTourResetProgress,
} = helpDeskTourSlice.actions;

export default helpDeskTourSlice.reducer;
