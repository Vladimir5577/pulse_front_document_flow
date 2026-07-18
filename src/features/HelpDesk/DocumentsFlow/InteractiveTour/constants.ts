import type { TourLesson } from '@/features/HelpDesk/shared/InteractiveTour/types';

export type DocumentsFlowTourLessonId = 'incoming' | 'outgoing' | 'create';

export const DOCUMENTS_FLOW_TOUR_LESSONS: Record<DocumentsFlowTourLessonId, TourLesson> = {
  incoming: {
    id: 'incoming',
    title: 'Обучение: Входящие документы',
    description:
      'Научитесь находить входящие документы и открывать их страницы для работы по маршруту.',
    steps: [
      {
        id: 'inc-step-status-filter',
        targetId: 'tour-incoming-status-filter',
        title: 'Быстрый фильтр по статусу',
        description:
          'Переключатель над фильтрами показывает документы только с выбранным вашим статусом — например, лишь новые или те, что в работе. «Все» сбрасывает фильтр.',
        taskText: 'Ознакомьтесь с переключателем статусов и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'inc-step-filters',
        targetId: 'tour-incoming-filters',
        title: 'Поиск и фильтрация',
        description:
          'Используйте поля над таблицей, чтобы сузить список входящих документов. Фильтрация применяется автоматически при вводе. Вы можете искать по названию, создателю (ФИО) или диапазону дат создания.',
        taskText: 'Попробуйте ввести любой символ в поле поиска «Название» для проверки фильтрации',
        actionType: 'input',
        actionTargetId: 'tour-incoming-filter-name',
      },
      {
        id: 'inc-step-table',
        targetId: 'tour-incoming-table',
        title: 'Таблица входящих документов',
        description:
          'Здесь отображаются все документы, в которых вы указаны в качестве получателя. Просроченный срок выделяется красным. Клик по строке открывает страницу документа: там можно изменить свой статус, посмотреть файлы, участников и комментарии.',
        taskText: 'Ознакомьтесь с таблицей и нажмите «Завершить» — клик по строке откроет страницу документа',
        actionType: 'none',
      },
    ],
  },
  outgoing: {
    id: 'outgoing',
    title: 'Обучение: Исходящие документы',
    description:
      'Узнайте, как просматривать созданные вами документы, редактировать черновики и отправлять их по маршруту.',
    steps: [
      {
        id: 'out-step-filters',
        targetId: 'tour-outgoing-filters',
        title: 'Поиск по названию',
        description:
          'В поле над таблицей введите часть названия документа — список исходящих документов обновится автоматически. Для перехода между страницами используйте пагинацию внизу.',
        taskText: 'Попробуйте ввести любой символ в поле поиска «Название»',
        actionType: 'input',
        actionTargetId: 'tour-outgoing-filter-name',
      },
      {
        id: 'out-step-table',
        targetId: 'tour-outgoing-table',
        title: 'Список ваших документов',
        description:
          'Здесь отображаются документы, которые вы создали. Черновики и уже отправленные документы находятся в одном списке, статус виден в соответствующей колонке. Клик по строке открывает страницу документа: черновик можно отредактировать и опубликовать кнопкой «Опубликовать» в шапке.',
        taskText: 'Ознакомьтесь с таблицей и нажмите «Завершить» — клик по строке откроет страницу документа',
        actionType: 'none',
      },
    ],
  },
  create: {
    id: 'create',
    title: 'Обучение: Создание документа',
    description:
      'Пошагово пройдите путь от выбора типа до отправки: форма, участники маршрута и кнопки сохранения.',
    steps: [
      {
        id: 'create-step-open',
        targetId: 'tour-create-sidebar-btn',
        title: 'Открытие создания документа',
        description:
          'Новый документ создаётся через кнопку «+» в заголовке группы «Документооборот» в боковом меню. Откроется страница выбора типа документа.',
        taskText:
          'Нажмите «+» рядом с «Документооборот» или нажмите «Далее», если вы уже на странице создания',
        actionType: 'click',
      },
      {
        id: 'create-step-types',
        targetId: 'tour-create-types',
        title: 'Выбор типа документа',
        description:
          'Типы сгруппированы по категориям. Метка «Черновик» означает, что у вас уже есть незавершённая форма этого типа — можно продолжить с сохранёнными данными.',
        taskText: 'Нажмите на любой тип документа, чтобы открыть форму создания',
        actionType: 'click',
      },
      {
        id: 'create-step-form',
        targetId: 'tour-create-form-main',
        title: 'Основные поля формы',
        description:
          'Укажите название (обязательно), описание, при необходимости — организацию отправителя и срок выполнения. Вложения можно добавить внизу формы.',
        taskText: 'Введите название документа в соответствующее поле',
        actionType: 'input',
        actionTargetId: 'tour-create-title',
      },
      {
        id: 'create-step-participants',
        targetId: 'tour-create-participants',
        title: 'Исполнители и получатели',
        description:
          'Нажмите на поле «Исполнители» или «Получатели» — откроется окно выбора: слева дерево организаций, справа сотрудники с чекбоксами, сверху поиск по фамилии. Отметьте нужных и нажмите «Готово». Для отправки нужен хотя бы один получатель.',
        taskText: 'Откройте окно выбора участников или нажмите «Далее»',
        actionType: 'click',
      },
      {
        id: 'create-step-actions',
        targetId: 'tour-create-actions',
        title: 'Сохранение и отправка',
        description:
          '«Сохранить как черновик» — документ останется только у вас в исходящих. «Создать и отправить» — документ сразу попадёт к получателям во входящие.',
        taskText: 'Ознакомьтесь с кнопками и нажмите «Завершить» для окончания урока',
        actionType: 'none',
      },
    ],
  },
};

export const DOCUMENTS_FLOW_TOUR_PAGE_WELCOME_TEXT: Record<DocumentsFlowTourLessonId, string> = {
  incoming:
    'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по работе с входящими документами прямо на этом интерфейсе.',
  outgoing:
    'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по работе с исходящими документами прямо на этом интерфейсе.',
  create:
    'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по созданию и отправке документов прямо на этом интерфейсе.',
};

export const DOCUMENTS_FLOW_TOUR_NO_LESSON_TEXT =
  'На этой странице нет доступных уроков. Перейдите на страницу входящих, исходящих документов или создания документа.';

export function getDocumentsFlowTourLessonIdForPath(
  pathname: string,
): DocumentsFlowTourLessonId | null {
  if (pathname.startsWith('/document-in')) {
    return 'incoming';
  }
  if (pathname.startsWith('/document-out')) {
    return 'outgoing';
  }
  if (pathname === '/documents-flow' || pathname.startsWith('/documents-flow/')) {
    return 'create';
  }
  return null;
}

export function getDocumentsFlowTourLessonsForPath(
  pathname: string,
): Partial<Record<DocumentsFlowTourLessonId, TourLesson>> {
  const lessonId = getDocumentsFlowTourLessonIdForPath(pathname);
  if (!lessonId) {
    return {};
  }
  return { [lessonId]: DOCUMENTS_FLOW_TOUR_LESSONS[lessonId] };
}
