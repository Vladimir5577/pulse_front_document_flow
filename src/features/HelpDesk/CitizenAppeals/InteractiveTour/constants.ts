import type { TourLesson } from '@/features/HelpDesk/shared/InteractiveTour/types';

export type CitizenAppealsTourLessonId = 'list' | 'detail';

export const CITIZEN_APPEALS_TOUR_LESSONS: Record<CitizenAppealsTourLessonId, TourLesson> = {
  list: {
    id: 'list',
    title: 'Обучение: Список обращений',
    description:
      'Научитесь искать обращения граждан, пользоваться фильтрами и сортировкой, отбирать обращения по статусу.',
    steps: [
      {
        id: 'appeals-step-search',
        targetId: 'tour-appeals-toolbar',
        title: 'Быстрый поиск обращений',
        description:
          'Поле поиска над таблицей ищет сразу по ФИО заявителя, адресу и тексту обращения — список обновляется при вводе, подтверждать ничего не нужно. Слева отображается общее количество найденных обращений.',
        taskText: 'Введите любой символ в поле поиска, чтобы проверить фильтрацию',
        actionType: 'input',
        actionTargetId: 'tour-appeals-search',
      },
      {
        id: 'appeals-step-filters',
        targetId: 'tour-appeals-filters',
        title: 'Расширенные фильтры',
        description:
          'Кнопка с воронкой раскрывает фильтры по типу обращения, городу и диапазону дат подачи. Каждый применённый фильтр появляется чипом под панелью — его можно снять крестиком, а число на кнопке показывает, сколько фильтров активно. Соседняя круглая кнопка обновляет список, а когда фильтры активны — сбрасывает их все разом.',
        taskText: 'Нажмите кнопку с воронкой, чтобы раскрыть расширенные фильтры',
        actionType: 'click',
      },
      {
        id: 'appeals-step-status-tabs',
        targetId: 'tour-appeals-status-tabs',
        title: 'Отбор по статусу',
        description:
          'Переключатель отбирает обращения по статусу обработки: «Все», «Новое», «В работе», «Отработано». Он работает вместе с поиском и фильтрами, поэтому список всегда показывает пересечение всех условий.',
        taskText: 'Выберите любой статус, чтобы отфильтровать список',
        actionType: 'click',
      },
      {
        id: 'appeals-step-table',
        targetId: 'tour-appeals-table',
        title: 'Таблица обращений',
        description:
          'В таблице — номер обращения со значком статуса, заявитель, начало текста, значки вложений и комментария, тип, дата подачи и город. Колонки «Подано» и «Город» сортируются кликом по заголовку, внизу списка — постраничная навигация. На узких экранах часть колонок скрывается, а карточка открывается на весь экран.',
        taskText: 'Кликните по любой строке таблицы, чтобы открыть карточку обращения',
        actionType: 'select_row',
      },
    ],
  },
  detail: {
    id: 'detail',
    title: 'Обучение: Карточка обращения',
    description:
      'Разберитесь с карточкой обращения: сведения о заявителе, смена статуса, комментарий администратора и вложения.',
    steps: [
      {
        id: 'appeals-detail-step-open',
        targetId: 'tour-appeals-table',
        title: 'Открытие карточки',
        description:
          'Клик по строке открывает карточку обращения в панели справа. Номер обращения сохраняется в адресной строке, поэтому ссылкой на конкретное обращение можно поделиться с коллегой.',
        taskText: 'Кликните по любой строке таблицы, чтобы открыть карточку обращения',
        actionType: 'select_row',
      },
      {
        id: 'appeals-detail-step-header',
        targetId: 'tour-appeals-detail-header',
        title: 'Шапка карточки',
        description:
          'В шапке — номер обращения, его тип, город и дата подачи. Кнопка справа копирует содержимое обращения в буфер обмена целиком, чтобы переслать его в мессенджер или письмо. На узких экранах слева появляется стрелка возврата к списку.',
        taskText: 'Ознакомьтесь с шапкой карточки и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'appeals-detail-step-status',
        targetId: 'tour-appeals-status-change',
        title: 'Изменение статуса обращения',
        description:
          'Блок «Изменить статус» вверху вкладки «Основное» переводит обращение между состояниями «Новое», «В работе» и «Отработано». Выбор применяется сразу — отдельной кнопки сохранения нет, а новый статус тут же виден в списке слева.',
        taskText: 'Ознакомьтесь с блоком статусов и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'appeals-detail-step-main',
        targetId: 'tour-appeals-detail-main',
        title: 'Сведения об обращении',
        description:
          'Блок «Основной» собирает реквизиты обращения: номер, тип, город, текущий статус, даты подачи и последнего обновления, а также полный текст обращения гражданина.',
        taskText: 'Изучите реквизиты обращения и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'appeals-detail-step-tabs',
        targetId: 'tour-appeals-detail-tabs',
        title: 'Разделы карточки',
        description:
          '«Заявитель» — ФИО, телефон, почта и адрес: по телефону и почте можно позвонить или написать прямо из карточки. «Комментарий» — внутренняя заметка администратора, она сохраняется кнопкой «Сохранить комментарий» и видна только сотрудникам. «Файлы» — вложения гражданина: число на вкладке показывает их количество, документы и картинки открываются в предпросмотре или скачиваются.',
        taskText: 'Переключите вкладку и нажмите «Завершить» для окончания урока',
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
  if (!isCitizenAppealsTourPath(pathname)) {
    return {};
  }
  return CITIZEN_APPEALS_TOUR_LESSONS;
}
