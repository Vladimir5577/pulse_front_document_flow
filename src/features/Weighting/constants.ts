export interface WeighingNavItem {
  href: string;
  label: string;
  description?: string;
  /** Пути, на которых пункт считается активным. */
  match?: readonly string[];
}

/** Верхний уровень направления «Весовая». */
export const WEIGHING_PRIMARY_SECTIONS: readonly WeighingNavItem[] = [
  {
    href: '/weighing/overview',
    label: 'Обзор',
    description: 'Сводка смены и быстрые действия',
  },
  {
    href: '/weighing/operator',
    label: 'Пульт',
    description: 'Рабочее место оператора',
  },
  {
    href: '/weighing/journal',
    label: 'Журнал',
    description: 'Рейсы, пропуска и аудит',
    match: ['/weighing/journal', '/weighing/passes', '/weighing/audit'],
  },
  {
    href: '/weighing/reports',
    label: 'Отчёты',
    description: 'Бланки и документы',
  },
  {
    href: '/weighing/dictionaries',
    label: 'Справочники',
    description: 'Нормативно-справочная информация',
    match: ['/weighing/dictionaries'],
  },
  {
    href: '/weighing/settings',
    label: 'Настройки',
    description: 'Пост, оборудование и доступы',
    match: [
      '/weighing/settings',
      '/weighing/stations',
      '/weighing/cameras',
      '/weighing/licenses',
      '/weighing/users',
      '/weighing/permissions',
    ],
  },
] as const;

/** Вкладки журналов: рейсы, пропуска, аудит. */
export const WEIGHING_JOURNAL_TABS: readonly WeighingNavItem[] = [
  { href: '/weighing/journal', label: 'Рейсы' },
  { href: '/weighing/passes', label: 'Пропуска' },
  { href: '/weighing/audit', label: 'Аудит' },
] as const;

/** Вкладки настроек: поля, пост, оборудование и доступы. */
export const WEIGHING_SETTINGS_TABS: readonly WeighingNavItem[] = [
  { href: '/weighing/settings', label: 'Поля и профили' },
  { href: '/weighing/stations', label: 'Станции' },
  { href: '/weighing/cameras', label: 'Камеры' },
  { href: '/weighing/licenses', label: 'Лицензии' },
  { href: '/weighing/users', label: 'Пользователи' },
  { href: '/weighing/permissions', label: 'Права' },
] as const;
