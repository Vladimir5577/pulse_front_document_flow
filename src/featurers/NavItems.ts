import type { ComponentType } from 'react';

import {
  ArrowRightFromSquare,
  Briefcase,
  ChartColumn,
  Gear,
  ListCheck,
} from '@gravity-ui/icons';

export type NavItem = {
  readonly href: string;
  readonly label: string;
  readonly icon?: ComponentType<{className?: string}>;
  readonly badge?: string;
  readonly disabled?: boolean;
};

export const NAV_ITEMS: readonly NavItem[] = [
  // { href: '/projects-kanban', icon: ListCheck, label: 'Проекты' },
  // { href: '/projects-kanban-heroui', icon: ListCheck, label: 'Проекты HeroUI' },
  { href: '/organizations', icon: Briefcase, label: 'Организации' },
  { href: '/analytics', icon: ChartColumn, label: 'Аналитика финансов' },
  { href: '/analytics/leftovers', label: 'Остатки на счетах' },
  { href: '/analytics/credit', label: 'Кредиторка' },
  { href: '/analytics/debit', label: 'Дебиторка' },
  { href: '/analytics/taxload', label: 'Налоговая нагрузка', disabled: true },
  { href: '/analytics-employees', icon: ChartColumn, label: 'Аналитика кадров' },
  { href: '/analytics-appeals', icon: ChartColumn, label: 'Аналитика обращений' },
  { href: '/account', icon: Gear, label: 'Настройки' },
] as const;

export const FOOTER_ITEMS: readonly NavItem[] = [
  { href: '/logout', icon: ArrowRightFromSquare, label: 'Выход' },
] as const;
