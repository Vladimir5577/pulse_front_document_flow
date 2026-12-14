import type { TkoFillTabKey, TkoViewLevel } from '@/types/features/tkoFill';

export const TKO_FILL_ALLOWED_ROLES = ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN'] as const;

export const TKO_FILL_TAB_KEYS = {
  FILL: 'fill',
  VIEW: 'view',
  SUMMARY: 'summary',
} as const;

export const TKO_FILL_TABS: ReadonlyArray<{ value: TkoFillTabKey; label: string }> = [
  { value: TKO_FILL_TAB_KEYS.FILL, label: 'Заполнение' },
  { value: TKO_FILL_TAB_KEYS.VIEW, label: 'Просмотр' },
  { value: TKO_FILL_TAB_KEYS.SUMMARY, label: 'Сводка за неделю' },
];

export const TKO_VIEW_LEVELS: ReadonlyArray<{ value: TkoViewLevel; label: string }> = [
  { value: 'month', label: 'Помесячно' },
  { value: 'week', label: 'Понедельно' },
  { value: 'day', label: 'Детально' },
];

export const MACHINERY_WORK_METRIC_KEY = 'machinery_work';

export const TIMED_EVENT_METRIC_KEYS = new Set<string>([
  'smoke',
  'fire_without_mchs',
  'fire_with_mchs',
  'irrigation',
]);
