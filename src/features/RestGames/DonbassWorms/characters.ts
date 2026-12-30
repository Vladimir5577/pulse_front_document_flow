import type { ItCharacterClassId, ItCharacterClassSpec, TeamPaletteSpec } from './types';

export const IT_CHARACTER_CLASSES: readonly ItCharacterClassSpec[] = [
  {
    id: 'sysadmin',
    roleTitle: 'Сисадмин',
    shortTag: 'ADM',
    spritePath: '/games/donbass-worms/sprites/char_sysadmin.png',
    accentColor: '#38bdf8',
    callsigns: ['Пинг-999', 'Рут-Доступ', 'Патч-Корд', 'Бэкап-Герой'],
    fireLines: ['Перезагружаю!', 'Пинг пошёл!', 'Режу кабель!', 'Лови пакет!'],
    hurtLines: ['Сервер лёг!', 'Нет бэкапа!', 'Ошибка 502!', 'Отвал сети!'],
    victoryLines: ['Аптайм 100%!', 'Сеть стабильна!', 'Тикет закрыт!'],
  },
  {
    id: 'backend',
    roleTitle: 'Бэкендер',
    shortTag: 'BE',
    spritePath: '/games/donbass-worms/sprites/char_backend.png',
    accentColor: '#14b8a6',
    callsigns: ['Миграция', 'Дедлок', 'Кэш-Мисс', 'Индекс-БД'],
    fireLines: ['Качу миграцию!', 'DROP TABLE!', 'Пушу в прод!', 'Запрос ушёл!'],
    hurtLines: ['Дедлок!', 'База упала!', 'Таймаут 504!', 'Утечка памяти!'],
    victoryLines: ['Релиз зелёный!', 'Всё закэшировал!', 'Бэкенд рулит!'],
  },
  {
    id: 'frontend',
    roleTitle: 'Фронтендер',
    shortTag: 'FE',
    spritePath: '/games/donbass-worms/sprites/char_frontend.png',
    accentColor: '#06b6d4',
    callsigns: ['Пиксель', 'Z-Index', 'Флексбокс', 'Рендер'],
    fireLines: ['Пиксель-перфект!', 'Лови рендер!', 'Сдвинул макет!', 'Анимация пошла!'],
    hurtLines: ['Вёрстка поехала!', 'Белый экран!', 'CORS заблокировал!', 'Лагает FPS!'],
    victoryLines: ['Идеальный UI!', '60 FPS чисто!', 'Макет сдан!'],
  },
  {
    id: 'devops',
    roleTitle: 'DevOps',
    shortTag: 'OPS',
    spritePath: '/games/donbass-worms/sprites/char_devops.png',
    accentColor: '#facc15',
    callsigns: ['Пайплайн', 'Контейнер', 'Кластер', 'Терраформ'],
    fireLines: ['Запускаю CI/CD!', 'Откатывайся!', 'Докер в бой!', 'Кластер бьёт!'],
    hurtLines: ['Билд красный!', 'Под упал!', 'Диск полон!', 'Алерт в Pager!'],
    victoryLines: ['Деплой успешен!', 'Кластер живой!', 'Ноль даунтайма!'],
  },
  {
    id: 'qa',
    roleTitle: 'QA-инженер',
    shortTag: 'QA',
    spritePath: '/games/donbass-worms/sprites/char_qa.png',
    accentColor: '#f97316',
    callsigns: ['Баг-Хантер', 'Регресс', 'Блокер', 'Чеклист'],
    fireLines: ['Нашёл блокер!', 'Завожу баг!', 'Сломал на тесте!', 'Не воспроизвёл? Лови!'],
    hurtLines: ['Это не баг, а фича!', 'Упал автотест!', 'Критичный дефект!'],
    victoryLines: ['Тесты зелёные!', 'Багов нет!', 'Приёмка пройдена!'],
  },
  {
    id: 'teamlead',
    roleTitle: 'Тимлид',
    shortTag: 'TL',
    spritePath: '/games/donbass-worms/sprites/char_teamlead.png',
    accentColor: '#6366f1',
    callsigns: ['Дедлайн', 'Спринт', 'Код-Ревью', 'Архитектор'],
    fireLines: ['На код-ревью!', 'Спринт горит!', 'Приоритет P0!', 'Ставлю задачу!'],
    hurtLines: ['Нужен созвон!', 'Сроки сдвинулись!', 'Где оценка?!'],
    victoryLines: ['Спринт закрыт!', 'Премия отделу!', 'ДСК в топе!'],
  },
];

export const TEAM_PALETTES: readonly TeamPaletteSpec[] = [
  {
    teamIndex: 0,
    defaultName: 'IT-Отдел ДСК',
    primaryColor: '#38bdf8',
    borderColor: '#0284c7',
    badgeBgColor: 'rgba(14, 165, 233, 0.22)',
    badgeTextColor: '#e0f2fe',
  },
  {
    teamIndex: 1,
    defaultName: 'Серверная ДНР',
    primaryColor: '#fb923c',
    borderColor: '#ea580c',
    badgeBgColor: 'rgba(249, 115, 22, 0.22)',
    badgeTextColor: '#ffedd5',
  },
  {
    teamIndex: 2,
    defaultName: 'Код-Бригада',
    primaryColor: '#4ade80',
    borderColor: '#16a34a',
    badgeBgColor: 'rgba(34, 197, 94, 0.22)',
    badgeTextColor: '#dcfce7',
  },
  {
    teamIndex: 3,
    defaultName: 'Релиз-Группа',
    primaryColor: '#c084fc',
    borderColor: '#9333ea',
    badgeBgColor: 'rgba(168, 85, 247, 0.22)',
    badgeTextColor: '#f3e8ff',
  },
];

export function getItCharacterClassSpec(classId: ItCharacterClassId): ItCharacterClassSpec {
  return IT_CHARACTER_CLASSES.find((entry) => entry.id === classId) ?? IT_CHARACTER_CLASSES[0];
}

export function getTeamPalette(teamIndex: number): TeamPaletteSpec {
  return TEAM_PALETTES[Math.abs(teamIndex) % TEAM_PALETTES.length];
}
