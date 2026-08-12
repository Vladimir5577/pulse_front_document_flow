import type { TourLesson } from '@/features/HelpDesk/shared/InteractiveTour/types';

export type CitizenAppealsTourLessonId = 'appeals';

export const CITIZEN_APPEALS_TOUR_LESSONS: Record<
  CitizenAppealsTourLessonId,
  TourLesson
> = {
  appeals: {
    id: 'appeals',
    title: 'Обучение: Обращения граждан',
    description:
      'Научитесь находить обращения, открывать карточки и работать со статусами и разделами обращения.',
    steps: [
      {
        id: 'appeals-step-filters',
        targetId: 'tour-citizen-appeals-filters',
        title: 'Поиск и фильтры',
        description:
          'Поиск работает по ФИО, адресу и тексту обращения. Кнопка с воронкой открывает дополнительные фильтры по типу, городу и дате подачи.',
        taskText: 'Введите часть ФИО, адреса или текста обращения',
        actionType: 'input',
      },
      {
        id: 'appeals-step-status',
        targetId: 'tour-citizen-appeals-status-tabs',
        title: 'Фильтр по статусу',
        description:
          'Переключайте вкладки, чтобы показать все, новые, находящиеся в работе или уже отработанные обращения.',
        taskText: 'Выберите любую вкладку статуса',
        actionType: 'click',
      },
      {
        id: 'appeals-step-table',
        targetId: 'tour-citizen-appeals-table',
        title: 'Список обращений',
        description:
          'В таблице показаны номер, заявитель, текст, тип, дата и город. Заголовки доступных колонок сортируют список, а пагинация переключает страницы.',
        taskText: 'Выберите строку, чтобы открыть карточку обращения',
        actionType: 'select_row',
      },
      {
        id: 'appeals-step-detail-status',
        targetId: 'tour-citizen-appeals-detail-status',
        title: 'Статус обращения',
        description:
          'В карточке можно перевести обращение в работу или отметить отработанным. Новый статус сохраняется сразу после выбора.',
        taskText: 'Ознакомьтесь со статусами и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'appeals-step-detail-tabs',
        targetId: 'tour-citizen-appeals-detail-tabs',
        title: 'Разделы карточки',
        description:
          'На вкладках доступны основной текст обращения, контакты заявителя, комментарий администратора и приложенные файлы.',
        taskText: 'Переключите вкладку, чтобы завершить обучение',
        actionType: 'click_tab',
      },
    ],
  },
};

export const CITIZEN_APPEALS_TOUR_PAGE_WELCOME_TEXT =
  'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по работе с обращениями граждан прямо на этом интерфейсе.';

export const CITIZEN_APPEALS_TOUR_NO_LESSON_TEXT =
  'На этой странице нет доступных уроков. Перейдите в раздел «Обращения граждан».';

export function isCitizenAppealsTourPath(pathname: string): boolean {
  return pathname === '/citizen-appeals' || pathname.startsWith('/citizen-appeals/');
}

export function getCitizenAppealsTourLessonsForPath(
  pathname: string,
): Partial<Record<CitizenAppealsTourLessonId, TourLesson>> {
  return isCitizenAppealsTourPath(pathname) ? CITIZEN_APPEALS_TOUR_LESSONS : {};
}
