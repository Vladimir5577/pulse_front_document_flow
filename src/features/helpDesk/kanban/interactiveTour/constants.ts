import type { TourLesson } from '@/features/HelpDesk/shared/interactiveTour/types';

export type KanbanTourLessonId = 'board' | 'cards' | 'edit';

export const KANBAN_TOUR_LESSONS: Record<KanbanTourLessonId, TourLesson> = {
  board: {
    id: 'board',
    title: 'Обучение: Доски и колонки',
    description:
      'Научитесь переключаться между досками проекта, искать задачи и работать с колонками.',
    steps: [
      {
        id: 'board-step-tabs',
        targetId: 'tour-kanban-boards',
        title: 'Вкладки досок',
        description:
          'В проекте может быть несколько досок — каждая со своими колонками и задачами. Переключайтесь между ними по вкладкам. Порядок вкладок можно менять перетаскиванием.',
        taskText: 'Переключите доску или нажмите «Далее», если доска в проекте одна',
        actionType: 'click_tab',
      },
      {
        id: 'board-step-add-board',
        targetId: 'tour-kanban-add-board',
        title: 'Добавление доски',
        description:
          'Кнопка «+» справа от вкладок создаёт новую доску. В открывшемся окне укажите название — доска появится в конце списка вкладок.',
        taskText: 'Ознакомьтесь с кнопкой и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'board-step-search',
        targetId: 'tour-kanban-search',
        title: 'Поиск задач',
        description:
          'Кнопка «Поиск задач» (или сочетание Ctrl+F) открывает быстрый поиск по названию задач текущей доски. Выбор результата сразу открывает редактор задачи.',
        taskText: 'Откройте поиск задач, затем закройте его клавишей Esc',
        actionType: 'click',
      },
      {
        id: 'board-step-column',
        targetId: 'tour-kanban-column',
        title: 'Колонка доски',
        description:
          'В заголовке колонки — её название и число задач. Меню «⋮» позволяет переименовать колонку, изменить цвет или удалить её. Кнопка «+» добавляет задачу, а стрелки при наведении перемещают колонку по доске.',
        taskText: 'Ознакомьтесь с элементами колонки и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'board-step-add-column',
        targetId: 'tour-kanban-add-column',
        title: 'Добавление колонки',
        description:
          'Круглая кнопка «+» справа от последней колонки создаёт новую колонку. Укажите название в открывшемся окне — колонка появится в конце доски.',
        taskText: 'Ознакомьтесь с кнопкой и нажмите «Завершить» для окончания урока',
        actionType: 'none',
      },
    ],
  },
  cards: {
    id: 'cards',
    title: 'Обучение: Работа с задачами',
    description:
      'Узнайте, как создавать задачи, отмечать их выполненными и использовать стикеры прямо на карточке.',
    steps: [
      {
        id: 'cards-step-add',
        targetId: 'tour-kanban-add-card',
        title: 'Создание задачи',
        description:
          'Новая задача создаётся кнопкой «+» в заголовке колонки. Форма создания откроется прямо в колонке, над списком задач.',
        taskText: 'Нажмите «+» в заголовке колонки, чтобы открыть форму новой задачи',
        actionType: 'click',
      },
      {
        id: 'cards-step-form',
        targetId: 'tour-kanban-add-card-form',
        title: 'Форма новой задачи',
        description:
          'Введите название задачи. Enter — создать, Esc — отменить, Shift+Enter — перенос строки. Кнопка микрофона включает голосовой ввод названия.',
        taskText: 'Введите название задачи в поле формы (создавать задачу не обязательно)',
        actionType: 'input',
      },
      {
        id: 'cards-step-card',
        targetId: 'tour-kanban-cards',
        title: 'Карточка задачи',
        description:
          'Кружок слева отмечает задачу выполненной. Стикеры на карточке — приоритет, метки, исполнители и срок — открываются по клику. Меню «⋮» содержит действия с задачей, а перетаскивание переносит её между колонками.',
        taskText: 'Ознакомьтесь с элементами карточки и нажмите «Завершить» для окончания урока',
        actionType: 'none',
      },
    ],
  },
  edit: {
    id: 'edit',
    title: 'Обучение: Редактор задачи',
    description:
      'Разберитесь с редактором задачи: название и статус, комментарии, описание, подзадачи и параметры.',
    steps: [
      {
        id: 'edit-step-open',
        targetId: 'tour-kanban-cards',
        title: 'Открытие редактора',
        description:
          'Клик по карточке открывает редактор задачи в панели справа. Ссылку на открытую задачу можно скопировать из адресной строки — параметр «task» сохраняется в URL.',
        taskText: 'Кликните по любой задаче на доске, чтобы открыть редактор',
        actionType: 'click',
      },
      {
        id: 'edit-step-title',
        targetId: 'tour-kanban-edit-title',
        title: 'Название и статус',
        description:
          'Кликните по названию, чтобы отредактировать его. Ниже — статус задачи: выбор другой колонки переносит задачу по доске без перетаскивания.',
        taskText: 'Ознакомьтесь с блоком названия и статуса, затем нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'edit-step-tabs',
        targetId: 'tour-kanban-edit-tabs',
        title: 'Разделы задачи',
        description:
          '«Комментарии» — обсуждение задачи, «Описание» — текст и вложения, «Подзадачи» — чек-лист с исполнителями, «Параметры» — приоритет, метки, срок и цвет карточки.',
        taskText: 'Переключите вкладку редактора или нажмите «Далее»',
        actionType: 'click_tab',
      },
      {
        id: 'edit-step-close',
        targetId: 'tour-kanban-edit-close',
        title: 'Закрытие редактора',
        description:
          'Все изменения сохраняются автоматически. Кнопка «✕» закрывает редактор и возвращает вас к доске.',
        taskText: 'Нажмите «Завершить» для окончания урока',
        actionType: 'none',
      },
    ],
  },
};

export const KANBAN_TOUR_PAGE_WELCOME_TEXT =
  'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по работе с Канбан-доской прямо на этом интерфейсе.';

export const KANBAN_TOUR_NO_LESSON_TEXT =
  'На этой странице нет доступных уроков. Перейдите на страницу проекта с Канбан-доской.';

export function isKanbanTourPath(pathname: string): boolean {
  // /projects/123 и /projects/123/... (кроме edit/archive — без уроков kanban UI)
  if (!/^\/projects\/\d+/.test(pathname)) {
    return false;
  }
  if (pathname.includes('/edit') || pathname.includes('/archive')) {
    return false;
  }
  return true;
}

export function getKanbanTourLessonsForPath(
  pathname: string,
): Partial<Record<KanbanTourLessonId, TourLesson>> {
  if (!isKanbanTourPath(pathname)) {
    return {};
  }
  return KANBAN_TOUR_LESSONS;
}
