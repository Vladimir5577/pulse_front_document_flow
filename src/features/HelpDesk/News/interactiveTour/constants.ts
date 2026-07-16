import type { TourLesson } from '@/features/HelpDesk/shared/interactiveTour/types';

export type NewsTourLessonId = 'feed' | 'detail' | 'create';

export const NEWS_TOUR_LESSONS: Record<NewsTourLessonId, TourLesson> = {
  feed: {
    id: 'feed',
    title: 'Обучение: Лента новостей',
    description:
      'Научитесь фильтровать публикации, читать посты, оставлять комментарии и отмечать ознакомление.',
    steps: [
      {
        id: 'feed-profile',
        targetId: 'tour-news-profile',
        title: 'Профиль и обязательные публикации',
        description:
          'Слева отображается карточка вашего профиля. Блок «Обязательно к прочтению» показывает, сколько публикаций требуют вашего ознакомления.',
        taskText: 'Ознакомьтесь с карточкой профиля и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'feed-categories',
        targetId: 'tour-news-categories',
        title: 'Категории и фильтры',
        description:
          'Здесь можно отфильтровать ленту по типу публикации, показать все записи или только те, что требуют обязательного ознакомления.',
        taskText: 'Выберите любую категорию, чтобы отфильтровать ленту',
        actionType: 'click',
      },
      {
        id: 'feed-post',
        targetId: 'tour-news-feed',
        title: 'Лента публикаций',
        description:
          'Каждая карточка содержит заголовок, автора, текст и действия: «Ознакомиться», «Комментарии» и «Поделиться». Длинный текст можно развернуть кнопкой «Читать полностью».',
        taskText: 'Изучите карточки публикаций и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'feed-mandatory',
        targetId: 'tour-news-mandatory',
        title: 'Публикации к ознакомлению',
        description:
          'В правой колонке собраны публикации, требующие обязательного ознакомления. Кнопка «Прочел» быстро отмечает их как прочитанные, не открывая карточку.',
        taskText: 'Нажмите «Завершить» для окончания урока',
        actionType: 'none',
      },
    ],
  },
  detail: {
    id: 'detail',
    title: 'Обучение: Карточка публикации',
    description:
      'Разберитесь, как читать публикацию, скачивать вложения, подтверждать ознакомление и оставлять комментарии.',
    steps: [
      {
        id: 'detail-header',
        targetId: 'tour-news-detail-header',
        title: 'Заголовок и сведения',
        description:
          'В шапке публикации отображаются тип, метки статуса, заголовок, автор и дата публикации.',
        taskText: 'Ознакомьтесь с шапкой публикации и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'detail-ack',
        targetId: 'tour-news-detail-ack',
        title: 'Обязательное ознакомление',
        description:
          'Если публикация требует ознакомления, здесь появится кнопка «Подтвердить прочтение». После подтверждения метка сменится на «Ознакомлен».',
        taskText: 'Ознакомьтесь с блоком подтверждения и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'detail-files',
        targetId: 'tour-news-detail-files',
        title: 'Вложенные файлы',
        description:
          'В этом блоке перечислены вложения публикации. Любой файл можно скачать кнопкой загрузки справа от него.',
        taskText: 'Изучите список вложений и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'detail-comments',
        targetId: 'tour-news-detail-comments',
        title: 'Обсуждение',
        description:
          'Внизу расположено обсуждение публикации. Введите текст и нажмите «Прокомментировать». Enter отправляет комментарий, Shift+Enter — переносит строку.',
        taskText: 'Введите текст комментария в поле обсуждения',
        actionType: 'input',
        actionTargetId: 'tour-news-detail-comment-input',
      },
    ],
  },
  create: {
    id: 'create',
    title: 'Обучение: Создание публикации',
    description:
      'Пошагово создайте публикацию: заголовок, тип и параметры, текст, обложка, вложения и отправка.',
    steps: [
      {
        id: 'create-title',
        targetId: 'tour-news-create-title',
        title: 'Заголовок публикации',
        description:
          'Заголовок обязателен. Он отображается в ленте и в карточке публикации, поэтому сделайте его понятным и ёмким.',
        taskText: 'Введите заголовок публикации в соответствующее поле',
        actionType: 'input',
        actionTargetId: 'tour-news-create-title-input',
      },
      {
        id: 'create-settings',
        targetId: 'tour-news-create-settings',
        title: 'Тип и параметры',
        description:
          'Выберите тип публикации. «Активна сразу после создания» публикует запись немедленно, «Требует обязательного ознакомления» обязывает сотрудников подтвердить прочтение.',
        taskText: 'Настройте тип и параметры, затем нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'create-content',
        targetId: 'tour-news-create-content',
        title: 'Текст публикации',
        description:
          'Основной текст публикации. Опишите новость, приказ или распоряжение подробно, чтобы коллегам было всё понятно.',
        taskText: 'Ознакомьтесь с полем текста и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'create-cover',
        targetId: 'tour-news-create-cover',
        title: 'Обложка публикации',
        description:
          'Загрузите или перетащите изображение обложки. Рекомендуемый размер — 1200×500px, форматы JPG, PNG или WebP.',
        taskText: 'Ознакомьтесь с загрузкой обложки и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'create-files',
        targetId: 'tour-news-create-files',
        title: 'Вложения',
        description:
          'При необходимости прикрепите дополнительные файлы — например, полный текст приказа или сопроводительные документы.',
        taskText: 'Ознакомьтесь с блоком вложений и нажмите «Далее»',
        actionType: 'none',
      },
      {
        id: 'create-submit',
        targetId: 'tour-news-create-submit',
        title: 'Публикация',
        description:
          'Кнопка «Опубликовать» создаёт публикацию. Она становится активной после ввода заголовка и выбора типа публикации.',
        taskText: 'Ознакомьтесь с кнопками и нажмите «Завершить» для окончания урока',
        actionType: 'none',
      },
    ],
  },
};

export const NEWS_TOUR_PAGE_WELCOME_TEXT: Record<NewsTourLessonId, string> = {
  feed: 'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по работе с лентой новостей компании прямо на этом интерфейсе.',
  detail:
    'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по работе с карточкой публикации прямо на этом интерфейсе.',
  create:
    'Добро пожаловать в интерактивный гид! Пройдите пошаговое обучение по созданию публикации прямо на этом интерфейсе.',
};

export const NEWS_TOUR_NO_LESSON_TEXT =
  'На этой странице нет доступных уроков. Перейдите в ленту новостей, откройте публикацию или страницу её создания.';

export function getNewsTourLessonIdForPath(pathname: string): NewsTourLessonId | null {
  if (pathname.startsWith('/news/create')) {
    return 'create';
  }
  if (/^\/news\/\d+/.test(pathname)) {
    return 'detail';
  }
  if (pathname === '/news' || pathname === '/') {
    return 'feed';
  }
  return null;
}

export function getNewsTourLessonsForPath(
  pathname: string,
): Partial<Record<NewsTourLessonId, TourLesson>> {
  const lessonId = getNewsTourLessonIdForPath(pathname);
  if (!lessonId) {
    return {};
  }
  return { [lessonId]: NEWS_TOUR_LESSONS[lessonId] };
}
