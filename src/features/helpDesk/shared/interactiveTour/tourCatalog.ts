import {
  DOCUMENTS_FLOW_TOUR_LESSONS,
  DOCUMENTS_FLOW_TOUR_NO_LESSON_TEXT,
  DOCUMENTS_FLOW_TOUR_PAGE_WELCOME_TEXT,
  getDocumentsFlowTourLessonIdForPath,
  getDocumentsFlowTourLessonsForPath,
} from '@/features/HelpDesk/DocumentsFlow/interactiveTour/constants';
import {
  getKanbanTourLessonsForPath,
  isKanbanTourPath,
  KANBAN_TOUR_LESSONS,
  KANBAN_TOUR_NO_LESSON_TEXT,
  KANBAN_TOUR_PAGE_WELCOME_TEXT,
} from '@/features/HelpDesk/Kanban/interactiveTour/constants';
import {
  getNewsTourLessonIdForPath,
  getNewsTourLessonsForPath,
  NEWS_TOUR_LESSONS,
  NEWS_TOUR_NO_LESSON_TEXT,
  NEWS_TOUR_PAGE_WELCOME_TEXT,
} from '@/features/HelpDesk/News/interactiveTour/constants';
import type { HelpDeskTourDomain, TourLesson } from '@/types/features/helpDeskTour';

export type TourCatalogEntry = {
  domain: HelpDeskTourDomain;
  lessons: Record<string, TourLesson>;
  welcomeText: string;
};

export function getHelpDeskTourDomainForPath(pathname: string): HelpDeskTourDomain | null {
  if (getDocumentsFlowTourLessonIdForPath(pathname)) {
    return 'documents';
  }
  if (getNewsTourLessonIdForPath(pathname)) {
    return 'news';
  }
  if (isKanbanTourPath(pathname)) {
    return 'kanban';
  }
  return null;
}

export function getTourCatalogForPath(pathname: string): TourCatalogEntry | null {
  const domain = getHelpDeskTourDomainForPath(pathname);
  if (!domain) return null;

  if (domain === 'documents') {
    const lessons = getDocumentsFlowTourLessonsForPath(pathname);
    const lessonId = getDocumentsFlowTourLessonIdForPath(pathname);
    const welcomeText =
      (lessonId && DOCUMENTS_FLOW_TOUR_PAGE_WELCOME_TEXT[lessonId]) ||
      DOCUMENTS_FLOW_TOUR_NO_LESSON_TEXT;
    return {
      domain,
      lessons: lessons as Record<string, TourLesson>,
      welcomeText,
    };
  }

  if (domain === 'news') {
    const lessons = getNewsTourLessonsForPath(pathname);
    const lessonId = getNewsTourLessonIdForPath(pathname);
    const welcomeText =
      (lessonId && NEWS_TOUR_PAGE_WELCOME_TEXT[lessonId]) || NEWS_TOUR_NO_LESSON_TEXT;
    return {
      domain,
      lessons: lessons as Record<string, TourLesson>,
      welcomeText,
    };
  }

  return {
    domain: 'kanban',
    lessons: getKanbanTourLessonsForPath(pathname) as Record<string, TourLesson>,
    welcomeText: isKanbanTourPath(pathname)
      ? KANBAN_TOUR_PAGE_WELCOME_TEXT
      : KANBAN_TOUR_NO_LESSON_TEXT,
  };
}

export function getAllLessonsForDomain(domain: HelpDeskTourDomain): Record<string, TourLesson> {
  switch (domain) {
    case 'documents':
      return DOCUMENTS_FLOW_TOUR_LESSONS;
    case 'news':
      return NEWS_TOUR_LESSONS;
    case 'kanban':
      return KANBAN_TOUR_LESSONS;
    default:
      return {};
  }
}
