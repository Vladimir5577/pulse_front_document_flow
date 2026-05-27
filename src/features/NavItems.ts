import type { ComponentType } from 'react';

import {
  ArrowRightFromSquare,
  Briefcase,
  ChartColumn,
  Gear,
  LayoutColumns,
  ArrowRightArrowLeft,
  Person,
  Shield,
} from '@gravity-ui/icons';

export type NavItem = {
  readonly href: string;
  readonly label: string;
  readonly icon?: ComponentType<{ className?: string }>;
  readonly badge?: string;
  readonly disabled?: boolean;
};

/** Группа в боковом меню (HeroUI `Sidebar.Group` + `Sidebar.GroupLabel`). */
export type NavGroup = {
  readonly label?: string;
  readonly items: readonly NavItem[];
};

/** Организации, пользователи, роли. */
export const NAV_DIRECTORY_GROUP: NavGroup = {
  label: 'Справочники',
  items: [
    { href: '/organizations', icon: Briefcase, label: 'Организации' },
    { href: '/users', icon: Person, label: 'Пользователи' },
    { href: '/roles', icon: Shield, label: 'Роли' },
  ],
} as const;

export const NAV_ANALYTICS_GROUP: NavGroup = {
  label: 'Аналитика',
  items: [
    { href: '/analytics', icon: ChartColumn, label: 'Аналитика финансов' },
    { href: '/analytics/leftovers', label: 'Остатки на счетах' },
    { href: '/analytics/credit', label: 'Кредиторка' },
    { href: '/analytics/debit', label: 'Дебиторка' },
    { href: '/analytics/taxload', label: 'Налоговая нагрузка', disabled: true },
    { href: '/analytics-employees', icon: ChartColumn, label: 'Аналитика кадров' },
    { href: '/analytics-appeals', icon: ChartColumn, label: 'Аналитика обращений' },
  ],
} as const;

export const NAV_OTHER_ITEMS: readonly NavItem[] = [
  { href: '/account', icon: Gear, label: 'Настройки' },
] as const;

/** Управление досками и колонками (отдельные режимы Kanban). */
export const NAV_MANAGEMENT_GROUP: NavGroup = {
  label: 'Управление',
  items: [
    {
      href: '/kanban-columns',
      icon: LayoutColumns,
      label: 'Порядок колонок Kanban',
    },
    {
      href: '/kanban-dnd-kit',
      icon: ArrowRightArrowLeft,
      label: 'Kanban (dnd-kit)',
    },
  ],
} as const;

/** Секции бокового меню (кроме footer). */
export const NAV_GROUPS: readonly NavGroup[] = [
  NAV_DIRECTORY_GROUP,
  NAV_ANALYTICS_GROUP,
  NAV_MANAGEMENT_GROUP,
  { items: NAV_OTHER_ITEMS },
] as const;

/** Плоский список для обратной совместимости. */
export const NAV_ITEMS: readonly NavItem[] = [
  ...NAV_DIRECTORY_GROUP.items,
  ...NAV_ANALYTICS_GROUP.items,
  ...NAV_MANAGEMENT_GROUP.items,
  ...NAV_OTHER_ITEMS,
] as const;

export const FOOTER_ITEMS: readonly NavItem[] = [
  { href: '/logout', icon: ArrowRightFromSquare, label: 'Выход' },
] as const;
