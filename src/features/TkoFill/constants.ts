export const TKO_FILL_ALLOWED_ROLES = ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN'] as const;

export type TkoFillTabKey = 'fill' | 'machinery';

export const TKO_FILL_TABS: ReadonlyArray<{
  key: TkoFillTabKey;
  label: string;
  fullLabel: string;
}> = [
  { key: 'fill', label: 'Заполнение', fullLabel: 'Заполнение ТКО' },
  { key: 'machinery', label: 'Справочник техники', fullLabel: 'Справочник техники на полигонах' },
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
