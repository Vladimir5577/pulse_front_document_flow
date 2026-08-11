export type TourStepActionType = 'input' | 'select_row' | 'click_tab' | 'click' | 'appear' | 'none';

export type TourStep = {
  id: string;
  targetId: string;
  title: string;
  description: string;
  taskText: string;
  /** `appear` — шаг закрывается, когда `actionTargetId` появляется в DOM (панель/диалог открылись). */
  actionType: TourStepActionType;
  actionTargetId?: string;
};

export type TourLesson = {
  id: string;
  title: string;
  description: string;
  steps: TourStep[];
};

/** Домены интерактивного обучения. */
export type HelpDeskTourDomain = 'documents' | 'news' | 'kanban' | 'appeals';

export type HelpDeskTourState = {
  /** Домен, для которого сейчас открыт/актуален тур (по pathname). */
  domain: HelpDeskTourDomain | null;
  isEnabled: boolean;
  isMinimized: boolean;
  activeLessonId: string | null;
  currentStepIndex: number;
  isStepCompleted: boolean;
  /** Прогресс по урокам текущего domain. */
  completedLessons: Record<string, boolean>;
  /** Прогресс всех доменов (для localStorage). */
  completedByDomain: Record<HelpDeskTourDomain, Record<string, boolean>>;
};
