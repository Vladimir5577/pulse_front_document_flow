export const TKO_FILL_ALLOWED_ROLES = ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN'] as const;

export const TKO_FILL_TABS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '/tko-fill', label: 'Заполнение' },
  { href: '/tko-fill/machinery', label: 'Справочник техники на полигонах' },
];

export const MACHINERY_AFTER_METRIC_KEY = 'terminal_volume';

export const TIMED_EVENT_METRIC_KEYS = new Set<string>([
  'smoke',
  'fire_without_mchs',
  'fire_with_mchs',
  'irrigation',
]);

export const ALL_FILTER_KEY = 'all';

export const MACHINERY_ACTIVITY_TABS = [
  { value: ALL_FILTER_KEY, label: 'Все' },
  { value: 'active', label: 'Активные' },
  { value: 'inactive', label: 'Неактивные' },
] as const;
